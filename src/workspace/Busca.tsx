import { motion } from 'framer-motion'
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useWorkspace } from '../auth/session'
import { IconBoard, IconPin, IconQuill, IconScroll, IconSearch, IconUser } from '../components/icons'
import { strip } from '../lib/guardian'
import { buildEnts, openFicha, searchEnts } from '../lib/mundo'
import { repos } from '../lib/repository'
import { MODULES } from './modules'

interface Achado { id: string; grupo: string; nome: string; sub?: string; icone: ReactNode; abrir: () => void }

/** Primeiro trecho do capítulo onde a busca aparece. */
function trecho(html: string, q: string) {
  const t = html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ')
  const i = strip(t).indexOf(q)
  if (i < 0) return null
  return `${i > 28 ? '…' : ''}${t.slice(Math.max(0, i - 28), i + q.length + 52).trim()}…`
}

/** Busca no app todo: telas, livros, capítulos (título e texto), fichas e cenas. */
export function Busca({ onClose, go }: { onClose: () => void; go: (id: string) => void }) {
  const { book, books, setBookId, setActiveChapterId } = useWorkspace()
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(0)
  const lista = useRef<HTMLDivElement>(null)
  const bookId = book?.id ?? ''
  const dados = useLiveQuery(async () => {
    const [ch, ca, pl, en, sc] = await Promise.all([
      repos.chapters.listByBook(bookId), repos.characters.listByBook(bookId), repos.places.listByBook(bookId), repos.entries.listByBook(bookId), repos.scenes.listByBook(bookId),
    ])
    return { ch: ch.sort((a, b) => a.order - b.order), ents: buildEnts(ca, pl, en), sc }
  }, [bookId])

  const achados = useMemo<Achado[]>(() => {
    const s = strip(q.trim())
    const telas = MODULES.filter((m) => !m.reserved && (!s || strip(`${m.label} ${m.title}`).includes(s)))
      .map((m): Achado => ({ id: m.id, grupo: 'Telas', nome: m.title, sub: m.sub, icone: <m.Icon width={18} />, abrir: () => go(m.id) }))
    if (!s) return telas
    const livros = books.filter((b) => strip(b.title).includes(s))
      .map((b): Achado => ({ id: b.id, grupo: 'Livros', nome: b.title, sub: b.author, icone: <span className="busca-livro" style={{ background: b.coverColor }} />, abrir: () => { setBookId(b.id); go('biblioteca') } }))
    const caps = (dados?.ch ?? []).flatMap((c): Achado[] => {
      const t = s.length > 1 ? trecho(c.content, s) : null
      if (!strip(c.title).includes(s) && !t) return []
      return [{ id: c.id, grupo: 'Capítulos', nome: c.title, sub: t ?? undefined, icone: <IconQuill width={18} />, abrir: () => { setActiveChapterId(c.id); go('manuscrito') } }]
    }).slice(0, 6)
    const fichas = searchEnts(dados?.ents ?? [], q).slice(0, 7)
      .map((e): Achado => ({ id: e.id, grupo: 'Fichas', nome: e.name, sub: e.sub, icone: e.type === 'personagem' ? <IconUser width={18} /> : e.type === 'local' ? <IconPin width={18} /> : <IconScroll width={18} />, abrir: () => { openFicha(e.type, e.id); go('universo') } }))
    const cenas = (dados?.sc ?? []).filter((c) => strip(`${c.title} ${c.summary}`).includes(s)).slice(0, 4)
      .map((c): Achado => ({ id: c.id, grupo: 'Cenas', nome: c.title, sub: c.summary, icone: <IconBoard width={18} />, abrir: () => go('roteiro') }))
    return [...fichas, ...caps, ...cenas, ...livros, ...telas]
  }, [q, dados, books, go, setBookId, setActiveChapterId])

  useEffect(() => { lista.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }) }, [sel, achados])
  const abrir = (a?: Achado) => { if (a) { onClose(); a.abrir() } }
  const teclas = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); onClose() }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setSel((i) => Math.min(achados.length - 1, i + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((i) => Math.max(0, i - 1)) }
    else if (e.key === 'Enter') { e.preventDefault(); abrir(achados[sel]) }
  }
  return createPortal(
    <motion.div className="overlay busca-fundo" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} onPointerDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <motion.div className="busca glass glass-strong" role="dialog" aria-label="Buscar" initial={{ y: -12, scale: 0.98 }} animate={{ y: 0, scale: 1 }} exit={{ y: -8, scale: 0.98 }} transition={{ duration: 0.18 }} onKeyDown={teclas}>
        <label className="busca-campo"><IconSearch width={20} /><input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setSel(0) }} placeholder="Personagem, capítulo, trecho, tela…" aria-label="Buscar no livro e no app" role="combobox" aria-expanded="true" aria-controls="busca-lista" aria-activedescendant={achados[sel] ? `busca-${sel}` : undefined} /></label>
        <div className="busca-lista" id="busca-lista" role="listbox" ref={lista}>
          {achados.length === 0 && <p className="muted">Nada com “{q}” em {book?.title}. Tente parte do nome ou uma palavra do texto.</p>}
          {achados.map((a, i) => (
            <div key={a.grupo + a.id}>
              {a.grupo !== achados[i - 1]?.grupo && <h3>{a.grupo}</h3>}
              <button type="button" id={`busca-${i}`} role="option" aria-selected={i === sel} tabIndex={-1} onPointerMove={() => i !== sel && setSel(i)} onClick={() => abrir(a)}>
                <i>{a.icone}</i><span><b>{a.nome}</b>{a.sub && <small>{a.sub}</small>}</span>
              </button>
            </div>
          ))}
        </div>
      </motion.div>
    </motion.div>,
    document.body,
  )
}
