import { useEffect, useMemo, useRef, useState } from 'react'
import type { Chapter } from '../../lib/db'
import { plainFromHtml } from '../../lib/guardian'
import { IconChevron, IconX } from '../../components/icons'
import { Lupa } from './BarraTexto'
import { buildIndex, paint, rangeOf } from './textmap'

/** Tira acentos letra por letra: o resultado tem o mesmo tamanho, então as posições continuam valendo. */
const fold = (s: string) => Array.from({ length: s.length }, (_, i) => s[i].normalize('NFD')[0].toLowerCase()).join('')
export function findAll(text: string, q: string): number[] {
  const t = fold(text), k = fold(q), out: number[] = []
  if (!k.trim()) return out
  for (let i = t.indexOf(k); i >= 0; i = t.indexOf(k, i + k.length)) out.push(i)
  return out
}

/** Busca no capítulo aberto, com atalho para os outros capítulos onde o trecho aparece. */
export function Procurar({ el, version, chapters, currentId, onChapter, onClose }: {
  el: HTMLElement | null
  /** Muda quando o texto muda, para refazer a busca. */
  version: number
  chapters: Chapter[]
  currentId: string
  onChapter: (id: string) => void
  onClose: () => void
}) {
  const [q, setQ] = useState('')
  const [at, setAt] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => { input.current?.focus() }, [])
  useEffect(() => () => { paint('cds-busca', []); paint('cds-busca-atual', []) }, [])

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const hits = useMemo(() => (el && q.trim() ? findAll(buildIndex(el).text, q) : []), [el, q, version, currentId])
  const others = useMemo(() => (q.trim().length < 2 ? [] : chapters.filter((c) => c.id !== currentId).map((c) => ({ c, n: findAll(plainFromHtml(c.content), q).length })).filter((x) => x.n)), [chapters, currentId, q])
  const cur = hits.length ? Math.min(at, hits.length - 1) : 0
  useEffect(() => { setAt(0) }, [q, currentId])
  useEffect(() => {
    if (!el) return
    const idx = buildIndex(el)
    const rs = hits.map((h) => rangeOf(idx, h, h + q.length)).filter(Boolean) as Range[]
    paint('cds-busca', rs)
    paint('cds-busca-atual', rs[cur] ? [rs[cur]] : [])
  }, [el, hits, cur, q])
  // só rola a página quando a pessoa anda pela busca, não enquanto o texto muda
  useEffect(() => {
    if (!el || !hits.length) return
    const idx = buildIndex(el)
    const r = rangeOf(idx, hits[cur], hits[cur] + q.length)
    r?.startContainer.parentElement?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [cur, q, currentId]) // eslint-disable-line react-hooks/exhaustive-deps

  const go = (d: number) => { if (hits.length) setAt((cur + d + hits.length) % hits.length) }
  return (
    <div className="busca" role="search">
      <div className="busca-linha">
        <Lupa />
        <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Procurar no livro" aria-label="Procurar no livro"
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); go(e.shiftKey ? -1 : 1) } else if (e.key === 'Escape') { e.stopPropagation(); onClose() } }} />
        <small aria-live="polite">{q.trim() ? (hits.length ? `${cur + 1} de ${hits.length}` : 'nada aqui') : ''}</small>
        <button className="bt" onClick={() => go(-1)} disabled={!hits.length} aria-label="Resultado anterior"><IconChevron width={15} style={{ transform: 'rotate(180deg)' }} /></button>
        <button className="bt" onClick={() => go(1)} disabled={!hits.length} aria-label="Próximo resultado"><IconChevron width={15} /></button>
        <button className="bt" onClick={onClose} aria-label="Fechar a busca"><IconX width={15} /></button>
      </div>
      {others.length > 0 && <div className="busca-outros"><small className="faint">Também em</small>{others.map(({ c, n }) => <button key={c.id} className="chip" onClick={() => onChapter(c.id)}>{c.title} <b>{n}</b></button>)}</div>}
    </div>
  )
}
