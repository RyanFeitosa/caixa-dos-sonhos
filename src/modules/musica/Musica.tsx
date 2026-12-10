import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type FormEvent } from 'react'
import { useWorkspace } from '../../auth/session'
import { repos } from '../../lib/repository'
import { Empty, ModuleHead, Pill, useToast } from '../../components/ui'
import { IconLink, IconPause, IconPlay, IconTrash, IconUpload } from '../../components/icons'
import { fmtTime, spotifyEmbed, usePlayer } from './player'

export default function Musica() {
  const { ownerId, book } = useWorkspace()
  const p = usePlayer()
  const toast = useToast()
  const [link, setLink] = useState('')
  const chapters = useLiveQuery(async () => (book ? (await repos.chapters.listByBook(book.id)).sort((a, b) => a.order - b.order) : []), [book?.id]) ?? []

  const addFiles = async (files: FileList | null) => {
    if (!files) return
    for (const f of [...files]) {
      if (!f.type.startsWith('audio/')) continue
      await repos.tracks.create(ownerId, { name: f.name.replace(/\.[^.]+$/, ''), kind: 'arquivo', blob: f, chapterId: null })
    }
    toast('Faixas guardadas neste aparelho. Tocam mesmo sem internet.')
  }

  const addLink = async (e: FormEvent) => {
    e.preventDefault()
    if (!spotifyEmbed(link)) return toast('Cole um link do Spotify (música, álbum ou playlist).')
    const kind = link.match(/spotify\.com\/(?:intl-[a-z]+\/)?(\w+)/)?.[1] ?? 'playlist'
    await repos.tracks.create(ownerId, { name: `Spotify · ${kind}`, kind: 'spotify', url: link.trim(), chapterId: null })
    setLink('')
  }

  const embed = p.current?.kind === 'spotify' && p.current.url ? spotifyEmbed(p.current.url) : null

  return (
    <>
      <ModuleHead title="Atmosfera" sub="A trilha sonora de cada cena. O player flutua com você pelas outras abas." />
      <div className="music">
        <section className="panel glass now">
          <div className="disc-wrap"><div className={`disc ${p.playing ? 'spin' : ''}`}><i /></div></div>
          <h2 className="display">{p.current?.name ?? 'Silêncio'}</h2>
          <p className="muted serif" style={{ margin: 0, fontSize: 18 }}>
            {p.current?.chapterId ? `Tema de “${chapters.find((c) => c.id === p.current!.chapterId)?.title ?? 'capítulo'}”` : 'Escolha uma faixa da sua coleção'}
          </p>
          {embed && <iframe title="Spotify" src={embed} width="100%" height="152" style={{ border: 0, borderRadius: 14 }} allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy" />}
          {!embed && p.current && (
            <div style={{ width: '100%' }}>
              <input type="range" min={0} max={p.duration || 1} step={0.5} value={p.progress} onChange={(e) => p.seek(Number(e.target.value))} aria-label="Posição" />
              <div className="spread faint" style={{ fontSize: 12 }}><span>{fmtTime(p.progress)}</span><span>{fmtTime(p.duration)}</span></div>
            </div>
          )}
          <label className="row" style={{ cursor: 'pointer' }}>
            <input type="checkbox" checked={p.followScene} onChange={(e) => p.setFollowScene(e.target.checked)} />
            <span>Seguir a cena: trocar de faixa quando eu mudar de capítulo</span>
          </label>
        </section>

        <section className="panel glass">
          <div className="spread">
            <h3>Coleção</h3>
            <label className="pill small"><IconUpload width={16} /> Arquivos de áudio<input type="file" accept="audio/*" multiple hidden onChange={(e) => { void addFiles(e.target.files); e.target.value = '' }} /></label>
          </div>
          <form className="row" onSubmit={addLink} style={{ margin: '12px 0' }}>
            <input className="input" style={{ flex: 1 }} value={link} onChange={(e) => setLink(e.target.value)} placeholder="Cole um link de playlist do Spotify" />
            <Pill size="small" type="submit"><IconLink width={16} /> Adicionar</Pill>
          </form>
          {p.tracks.length === 0 ? <Empty title="Nenhuma faixa ainda">Envie músicas do seu aparelho ou cole uma playlist do Spotify.</Empty> : (
            <ul className="plain tracks">
              {p.tracks.map((t) => (
                <li key={t.id} className={t.id === p.current?.id ? 'on' : ''}>
                  <button className="pill small icon" onClick={() => (t.id === p.current?.id ? p.toggle() : p.play(t.id))} aria-label="Tocar">
                    {t.id === p.current?.id && p.playing ? <IconPause width={14} /> : <IconPlay width={14} />}
                  </button>
                  <input className="track-name" defaultValue={t.name} onBlur={(e) => e.target.value !== t.name && repos.tracks.update(t.id, { name: e.target.value })} aria-label="Nome da faixa" />
                  <select className="select" value={t.chapterId ?? ''} onChange={(e) => repos.tracks.update(t.id, { chapterId: e.target.value || null })} aria-label="Cena associada">
                    <option value="">Sem cena</option>
                    {chapters.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                  </select>
                  <button className="pill small icon ghost" onClick={() => repos.tracks.remove(t.id)} aria-label="Remover"><IconTrash width={14} /></button>
                </li>
              ))}
            </ul>
          )}
          <p className="faint" style={{ fontSize: 13 }}>Arquivos ficam salvos dentro do app, neste aparelho. Playlists do Spotify precisam de internet e tocam pelo player oficial.</p>
        </section>
      </div>
    </>
  )
}
