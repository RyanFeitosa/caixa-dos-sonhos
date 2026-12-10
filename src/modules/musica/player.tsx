import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Track } from '../../lib/db'
import { useSession } from '../../auth/session'

interface PlayerValue {
  tracks: Track[]
  current: Track | null
  playing: boolean
  progress: number
  duration: number
  volume: number
  followScene: boolean
  setFollowScene: (v: boolean) => void
  setVolume: (v: number) => void
  play: (id?: string) => void
  pause: () => void
  toggle: () => void
  next: () => void
  prev: () => void
  seek: (t: number) => void
}

const Ctx = createContext<PlayerValue | null>(null)

/** Converte um link do Spotify (faixa, álbum ou playlist) para o player incorporado. */
export function spotifyEmbed(url: string): string | null {
  const m = url.match(/open\.spotify\.com\/(?:intl-[a-z]+\/)?(track|album|playlist|episode|show)\/([A-Za-z0-9]+)/)
  return m ? `https://open.spotify.com/embed/${m[1]}/${m[2]}?utm_source=generator&theme=0` : null
}

export function PlayerProvider({ children }: { children: ReactNode }) {
  const { profile, activeChapterId } = useSession()
  const tracks = useLiveQuery(
    async () => (profile ? (await db.tracks.where('ownerId').equals(profile.id).toArray()).filter((t) => !t.deletedAt).sort((a, b) => a.createdAt - b.createdAt) : []),
    [profile?.id],
  ) ?? []
  const audio = useRef<HTMLAudioElement | null>(null)
  const urlRef = useRef<string | null>(null)
  const [currentId, setCurrentId] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const [progress, setProgress] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolumeState] = useState(0.7)
  const [followScene, setFollowScene] = useState(true)

  const current = tracks.find((t) => t.id === currentId) ?? null

  useEffect(() => {
    const a = new Audio()
    a.preload = 'metadata'
    a.ontimeupdate = () => setProgress(a.currentTime)
    a.onloadedmetadata = () => setDuration(a.duration || 0)
    a.onplay = () => setPlaying(true)
    a.onpause = () => setPlaying(false)
    audio.current = a
    return () => { a.pause(); if (urlRef.current) URL.revokeObjectURL(urlRef.current) }
  }, [])

  const load = useCallback((t: Track) => {
    const a = audio.current
    if (!a) return false
    if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    urlRef.current = null
    if (t.kind === 'arquivo' && t.blob) {
      urlRef.current = URL.createObjectURL(t.blob)
      a.src = urlRef.current
      return true
    }
    a.removeAttribute('src')
    a.load()
    return false
  }, [])

  const play = useCallback((id?: string) => {
    const a = audio.current
    if (!a) return
    const t = id ? tracks.find((x) => x.id === id) : current ?? tracks[0]
    if (!t) return
    if (t.id !== currentId) {
      setCurrentId(t.id)
      setProgress(0)
      if (!load(t)) { setPlaying(false); return }
    }
    if (t.kind === 'arquivo') a.play().catch(() => setPlaying(false))
  }, [tracks, current, currentId, load])

  const pause = useCallback(() => audio.current?.pause(), [])
  const toggle = useCallback(() => (playing ? pause() : play()), [playing, pause, play])
  const step = useCallback((d: number) => {
    if (!tracks.length) return
    const i = Math.max(0, tracks.findIndex((t) => t.id === currentId))
    play(tracks[(i + d + tracks.length) % tracks.length].id)
  }, [tracks, currentId, play])

  useEffect(() => {
    const a = audio.current
    if (!a) return
    a.onended = () => step(1)
  }, [step])

  useEffect(() => { if (audio.current) audio.current.volume = volume }, [volume])

  // Trilha sincronizada com a cena: ao abrir um capítulo com faixa associada, ela assume.
  useEffect(() => {
    if (!followScene || !activeChapterId) return
    const t = tracks.find((x) => x.chapterId === activeChapterId)
    if (t && t.id !== currentId) {
      const wasPlaying = playing
      setCurrentId(t.id)
      setProgress(0)
      const ok = load(t)
      if (ok && wasPlaying) audio.current?.play().catch(() => setPlaying(false))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeChapterId, followScene, tracks])

  const value = useMemo<PlayerValue>(() => ({
    tracks, current, playing, progress, duration, volume, followScene, setFollowScene,
    setVolume: setVolumeState, play, pause, toggle, next: () => step(1), prev: () => step(-1),
    seek: (t: number) => { if (audio.current) audio.current.currentTime = t },
  }), [tracks, current, playing, progress, duration, volume, followScene, play, pause, toggle, step])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function usePlayer() {
  const v = useContext(Ctx)
  if (!v) throw new Error('usePlayer fora do PlayerProvider')
  return v
}

export const fmtTime = (s: number) => {
  if (!isFinite(s)) return '0:00'
  const m = Math.floor(s / 60)
  return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`
}
