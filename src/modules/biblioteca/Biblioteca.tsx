import { motion } from 'framer-motion'
import { useLiveQuery } from 'dexie-react-hooks'
import { lazy, Suspense, useState } from 'react'
import { useWorkspace } from '../../auth/session'
import { db, type Book } from '../../lib/db'
import { repos } from '../../lib/repository'
import { Field, ModuleHead, Pill, Sheet, useToast } from '../../components/ui'
import { IconPlus } from '../../components/icons'

const Book3D = lazy(() => import('./Book3D'))
const WORDS_PER_PAGE = 260

export default function Biblioteca() {
  const { ownerId, book, books, setBookId, profile } = useWorkspace()
  const toast = useToast()
  const [edit, setEdit] = useState<Book | null>(null)
  const wordsBy = useLiveQuery(async () => {
    const all = (await db.chapters.where('ownerId').equals(ownerId).toArray()).filter((c) => !c.deletedAt)
    const m: Record<string, number> = {}
    for (const c of all) m[c.bookId] = (m[c.bookId] ?? 0) + c.wordCount
    return m
  }, [ownerId]) ?? {}

  if (!book) return null
  const words = wordsBy[book.id] ?? 0
  const pct = Math.min(100, (words / Math.max(1, book.wordGoal)) * 100)

  const newBook = async () => {
    const b = await repos.books.create(ownerId, { title: 'Novo livro', author: profile.name, coverColor: '#24324a', accentColor: '#d6b062', wordGoal: 80000, dailyGoal: 500, synopsis: '' })
    await repos.chapters.create(ownerId, { bookId: b.id, title: 'Capítulo 1', order: 1, content: '', wordCount: 0 })
    setBookId(b.id)
    setEdit(b)
  }

  const save = async () => {
    if (!edit) return
    const { id, title, subtitle, author, genre, synopsis, coverColor, accentColor, wordGoal, dailyGoal } = edit
    await repos.books.update(id, { title: title.trim() || 'Sem título', subtitle, author, genre, synopsis, coverColor, accentColor, wordGoal: Number(wordGoal) || 1, dailyGoal: Number(dailyGoal) || 1 })
    setEdit(null)
    toast('Livro atualizado.')
  }

  const remove = async () => {
    if (!edit) return
    if (books.length <= 1) return toast('Você precisa manter pelo menos um livro.')
    await repos.books.remove(edit.id)
    setBookId(books.find((b) => b.id !== edit.id)!.id)
    setEdit(null)
  }

  return (
    <>
      <ModuleHead title="Biblioteca" sub="Suas obras, para girar nas mãos.">
        <Pill onClick={() => setEdit(book)}>Editar capa e dados</Pill>
        <Pill variant="primary" onClick={newBook}><IconPlus width={16} /> Novo livro</Pill>
      </ModuleHead>

      <div className="lib">
        <div className="lib-stage glass">
          <Suspense fallback={<div className="empty" style={{ border: 0, height: '100%' }}><h3>Abrindo o livro…</h3></div>}>
            <Book3D book={book} pages={Math.max(80, Math.ceil(words / WORDS_PER_PAGE))} />
          </Suspense>
          <div className="lib-caption">
            <h2 className="display">{book.title}</h2>
            {book.subtitle && <p className="serif muted" style={{ margin: 0, fontSize: 19 }}>{book.subtitle}</p>}
            <div className="bar big" aria-label={`Progresso ${Math.round(pct)}%`}><motion.i initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 1.2 }} /></div>
            <small className="muted">{words.toLocaleString('pt-BR')} de {book.wordGoal.toLocaleString('pt-BR')} palavras · {Math.round(pct)}% · arraste para girar</small>
          </div>
        </div>

        <div className="shelf">
          {books.map((b, i) => {
            const w = wordsBy[b.id] ?? 0
            const p = Math.min(100, (w / Math.max(1, b.wordGoal)) * 100)
            return (
              <motion.button key={b.id} className={`shelf-book glass ${b.id === book.id ? 'on' : ''}`} onClick={() => setBookId(b.id)}
                initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }} whileHover={{ y: -4 }}>
                <span className="spine" style={{ background: `linear-gradient(135deg, ${b.coverColor}, #0006)`, color: b.accentColor }}>{b.title.slice(0, 1)}</span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <b className="ellipsis serif" style={{ fontSize: 18 }}>{b.title}</b>
                  <small className="faint">{b.genre || 'Livro'} · {w.toLocaleString('pt-BR')} palavras</small>
                  <span className="bar"><i style={{ width: `${p}%` }} /></span>
                </span>
              </motion.button>
            )
          })}
        </div>
      </div>

      <Sheet open={!!edit} onClose={() => setEdit(null)} title="Dados do livro">
        {edit && (
          <>
            <Field label="Título"><input className="input" value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} /></Field>
            <Field label="Subtítulo"><input className="input" value={edit.subtitle ?? ''} onChange={(e) => setEdit({ ...edit, subtitle: e.target.value })} /></Field>
            <div className="grid-2">
              <Field label="Autora / autor"><input className="input" value={edit.author} onChange={(e) => setEdit({ ...edit, author: e.target.value })} /></Field>
              <Field label="Gênero"><input className="input" value={edit.genre ?? ''} onChange={(e) => setEdit({ ...edit, genre: e.target.value })} placeholder="Fantasia, romance…" /></Field>
            </div>
            <Field label="Sinopse (aparece na contracapa)"><textarea className="textarea" rows={5} value={edit.synopsis ?? ''} onChange={(e) => setEdit({ ...edit, synopsis: e.target.value })} /></Field>
            <div className="row">
              <label className="row"><input type="color" value={edit.coverColor} onChange={(e) => setEdit({ ...edit, coverColor: e.target.value })} /> <span className="muted">Capa</span></label>
              <label className="row"><input type="color" value={edit.accentColor} onChange={(e) => setEdit({ ...edit, accentColor: e.target.value })} /> <span className="muted">Douração</span></label>
              {['#5a1a1f', '#24324a', '#2f3b2a', '#3b2a4a', '#1c1a18', '#7a5a2a'].map((c) => (
                <button key={c} className="swatch-btn" style={{ background: c }} onClick={() => setEdit({ ...edit, coverColor: c })} aria-label={`Cor ${c}`} />
              ))}
            </div>
            <div className="grid-2">
              <Field label="Meta do livro (palavras)"><input className="input" type="number" min={1} value={edit.wordGoal} onChange={(e) => setEdit({ ...edit, wordGoal: Number(e.target.value) })} /></Field>
              <Field label="Meta diária (palavras)"><input className="input" type="number" min={1} value={edit.dailyGoal} onChange={(e) => setEdit({ ...edit, dailyGoal: Number(e.target.value) })} /></Field>
            </div>
            <div className="spread">
              <Pill variant="primary" onClick={save}>Salvar</Pill>
              <Pill variant="danger" size="small" onClick={remove}>Excluir livro</Pill>
            </div>
          </>
        )}
      </Sheet>
    </>
  )
}
