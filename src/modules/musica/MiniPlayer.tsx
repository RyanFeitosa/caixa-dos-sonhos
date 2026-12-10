import { AnimatePresence, motion } from 'framer-motion'
import { useState } from 'react'
import { IconMusic, IconNext, IconPause, IconPlay, IconPrev, IconX } from '../../components/icons'
import { fmtTime, spotifyEmbed, usePlayer } from './player'

/** Player flutuante e minimalista: acompanha a autora em todas as abas. */
export function MiniPlayer({ onOpen }: { onOpen: () => void }) {
  const p = usePlayer()
  const [open, setOpen] = useState(false)
  if (!p.tracks.length) return null
  const embed = p.current?.kind === 'spotify' && p.current.url ? spotifyEmbed(p.current.url) : null
  return (
    <div className="mini-player-wrap">
      <AnimatePresence>
        {open && (
          <motion.div className="mini-player glass glass-strong" initial={{ opacity: 0, y: 14, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10, scale: 0.96 }}>
            <div className="spread">
              <div style={{ minWidth: 0 }}>
                <small className="faint">{p.followScene ? 'Seguindo a cena' : 'Atmosfera'}</small>
                <b className="ellipsis">{p.current?.name ?? 'Escolha uma faixa'}</b>
              </div>
              <button className="pill small icon ghost" onClick={() => setOpen(false)} aria-label="Recolher player"><IconX /></button>
            </div>
            {embed ? (
              <iframe title="Spotify" src={embed} width="100%" height="80" style={{ border: 0, borderRadius: 12 }} allow="autoplay; encrypted-media" loading="lazy" />
            ) : (
              <>
                <input type="range" min={0} max={p.duration || 1} step={0.5} value={p.progress} onChange={(e) => p.seek(Number(e.target.value))} aria-label="Posição" />
                <div className="spread faint" style={{ fontSize: 12 }}><span>{fmtTime(p.progress)}</span><span>{fmtTime(p.duration)}</span></div>
              </>
            )}
            <div className="row" style={{ justifyContent: 'center' }}>
              <button className="pill small icon ghost" onClick={p.prev} aria-label="Anterior"><IconPrev width={16} /></button>
              <button className="pill icon primary" onClick={p.toggle} aria-label={p.playing ? 'Pausar' : 'Tocar'}>{p.playing ? <IconPause width={18} /> : <IconPlay width={18} />}</button>
              <button className="pill small icon ghost" onClick={p.next} aria-label="Próxima"><IconNext width={16} /></button>
            </div>
            <div className="row"><small className="faint">Vol.</small><input type="range" min={0} max={1} step={0.05} value={p.volume} onChange={(e) => p.setVolume(Number(e.target.value))} style={{ flex: 1 }} aria-label="Volume" /></div>
            <button className="pill small ghost" onClick={onOpen}>Abrir a Sala de Música</button>
          </motion.div>
        )}
      </AnimatePresence>
      <motion.button className={`mini-orb ${p.playing ? 'on' : ''}`} onClick={() => setOpen((o) => !o)} whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.94 }} aria-label="Player de música">
        <IconMusic />
      </motion.button>
    </div>
  )
}
