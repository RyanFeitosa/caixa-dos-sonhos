import type { CSSProperties } from 'react'
import type { Book } from '../lib/db'

/** Capa do livro em 2D: a arte enviada pela autora ou uma capa de couro com douração gerada. */
export function Cover({ book, className = '', style }: { book: Book; className?: string; style?: CSSProperties }) {
  if (book.coverImage) {
    return <span className={`cover2d has-img ${className}`} style={style}><img src={book.coverImage} alt={`Capa de ${book.title}`} draggable={false} /></span>
  }
  return (
    <span className={`cover2d ${className}`} style={{ ...style, ['--cc' as string]: book.coverColor, ['--ca' as string]: book.accentColor }}>
      <span className="cover2d-frame" />
      <span className="cover2d-orn">❦</span>
      <b className="cover2d-title">{book.title}</b>
      {book.subtitle && <i className="cover2d-sub">{book.subtitle}</i>}
      <small className="cover2d-author">{book.author}</small>
    </span>
  )
}
