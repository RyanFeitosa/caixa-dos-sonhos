import type { CSSProperties } from 'react'
import type { Book } from '../../lib/db'
import { Cover } from '../../components/Cover'

export const PALAVRAS_POR_PAGINA = 260
const hash = (s: string) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h) }

/** Altura e grossura do livro na tábua: cresce com as páginas, com uma variação própria de cada livro. */
export function medidas(b: Book, palavras: number) {
  const paginas = palavras / PALAVRAS_POR_PAGINA
  const h = 168 + (hash(b.id) % 6) * 5
  return { h, d: Math.round(Math.min(50, 27 + paginas * 0.06 + (hash(b.id + 'd') % 4))), w: Math.round(h * 0.66) }
}

/** Livro em volume feito só com CSS 3D (lombada, capa e corte): leve o bastante para uma prateleira cheia. */
export function LivroCss({ book, h, d, w, className = '' }: { book: Book; h: number; d: number; w: number; className?: string }) {
  return (
    <span className={`lv ${className}`} style={{ ['--h' as string]: `${h}px`, ['--d' as string]: `${d}px`, ['--w' as string]: `${w}px`, ['--fs' as string]: `${Math.max(7.5, Math.min(12.5, d * 0.5, (h - 66) / (book.title.length * 0.74)))}px`, ['--cc' as string]: book.coverColor, ['--ca' as string]: book.accentColor } as CSSProperties}>
      <span className="lv-corpo">
        <span className="lv-lombada"><i>✦</i><b>{book.title}</b><i>✦</i></span>
        <span className="lv-capa"><Cover book={book} /></span>
        <span className="lv-topo" />
      </span>
    </span>
  )
}
