import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Book, LayoutSettings, Profile } from '../../lib/db'
import { IconX } from '../../components/icons'
import { Pill } from '../../components/ui'
import { COVER2_CSS, Face, geometry, spineWidth, type DadosCapa } from './CapaAberta'
import { LivroAberto, folhasDe, type FolhaDoLivro } from './LivroAberto'
import { MM, TRIMS, pageCss, type Page } from './paginate'

/** O livro pronto, em tela cheia: abre pela capa e folheia até a contracapa. */
export function Folhear({ aberto, onClose, ...rest }: { aberto: boolean; onClose: (pagina: number) => void; pages: Page[]; book: Book; s: LayoutSettings; capa: DadosCapa; profile: Profile; pagina: number }) {
  return createPortal(<AnimatePresence>{aberto && <Mesa key="mesa" onClose={onClose} {...rest} />}</AnimatePresence>, document.body)
}

function Mesa({ onClose, pages, book, s, capa, profile, pagina }: { onClose: (pagina: number) => void; pages: Page[]; book: Book; s: LayoutSettings; capa: DadosCapa; profile: Profile; pagina: number }) {
  const [tam, setTam] = useState({ w: window.innerWidth, h: window.innerHeight })
  const uma = tam.w < 700 && tam.h > tam.w
  const trim = TRIMS[s.trim], pw = trim.w * MM, ph = trim.h * MM
  const k = Math.min((tam.w - (uma ? 28 : 90)) / (uma ? pw : pw * 2), (tam.h - 130) / ph, 1.7)
  // posição guardada em páginas, para girar o aparelho sem se perder (0 = capa)
  const [pag, setPag] = useState(pagina > 1 ? pagina : 0)

  const folhas = useMemo<FolhaDoLivro[]>(() => {
    const arte = { book, c: capa, g: geometry(trim.w, trim.h, spineWidth(pages.length, capa.paper), capa.flaps, capa.flapW, capa.bleed), synopsis: book.synopsis ?? '', profile }
    const f = <Face slot="capa" {...arte} />, v = <Face slot="contracapa" {...arte} />
    return uma ? [{ frente: f, verso: 'guarda' }, ...folhasDe(pages, true), { frente: v, verso: null }] : [{ frente: f, verso: 'guarda' }, ...folhasDe(pages), { frente: 'guarda', verso: v }]
  }, [pages, book, capa, profile, trim, uma])
  const N = pages.length
  const doPag = (n: number) => (n <= 0 ? 0 : n > N ? folhas.length - (uma ? 1 : 0) : uma ? n : Math.floor(n / 2) + 1)
  const at = doPag(pag)
  const max = uma ? folhas.length - 1 : folhas.length
  const setAt = useCallback((i: number) => setPag(i <= 0 ? 0 : i >= max ? N + 1 : uma ? i : Math.max(1, (i - 1) * 2)), [max, N, uma])
  const fecha = useCallback(() => onClose(Math.min(N, Math.max(1, pag))), [onClose, pag, N])

  useEffect(() => {
    const r = () => setTam({ w: window.innerWidth, h: window.innerHeight })
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); fecha() }
      if (['ArrowRight', 'PageDown', ' '].includes(e.key) && !(e.key === ' ' && (e.target as HTMLElement).closest('button'))) { e.preventDefault(); setAt(Math.min(max, at + 1)) }
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); setAt(Math.max(0, at - 1)) }
      if (e.key === 'Home') setAt(0)
      if (e.key === 'End') setAt(max)
    }
    window.addEventListener('resize', r); window.addEventListener('keydown', tecla)
    return () => { window.removeEventListener('resize', r); window.removeEventListener('keydown', tecla) }
  }, [at, max, setAt, fecha])

  const onde = at <= 0 ? 'Capa' : at >= max ? 'Contracapa' : uma || pag >= N ? `Página ${Math.min(pag, N)} de ${N}` : pag <= 1 ? `Página 1 de ${N}` : `Páginas ${pag} e ${Math.min(N, pag + 1)} de ${N}`
  const cap = pages[Math.min(N, Math.max(1, pag + (uma ? 0 : 1))) - 1]?.chapterTitle
  return (
    <motion.div className="fo" role="dialog" aria-modal="true" aria-label={`Folhear ${book.title}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
      <style>{COVER2_CSS + pageCss(s, '.bp')}</style>
      <header><span>{at > 0 && at < max && cap ? cap : book.title}</span><button aria-label="Fechar" onClick={fecha} autoFocus><IconX width={20} /></button></header>
      <motion.div className="fo-mesa" initial={{ scale: 0.94, y: 16 }} animate={{ scale: 1, y: 0 }} transition={{ duration: 0.4, ease: [0.2, 0.8, 0.2, 1] }}>
        <LivroAberto folhas={folhas} book={book} s={s} at={at} onAt={setAt} pw={pw} ph={ph} k={k} uma={uma} />
      </motion.div>
      <footer>
        <Pill size="small" disabled={at <= 0} onClick={() => setAt(at - 1)}>Voltar</Pill>
        <span aria-live="polite">{onde}</span>
        {at >= max ? <Pill size="small" variant="gold" onClick={() => setAt(0)}>Voltar à capa</Pill> : <Pill size="small" variant="gold" onClick={() => setAt(at + 1)}>{at === 0 ? 'Abrir o livro' : at === max - 1 ? 'Fechar o livro' : 'Avançar'}</Pill>}
      </footer>
    </motion.div>
  )
}
