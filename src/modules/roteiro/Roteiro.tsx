import { motion } from 'framer-motion'
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { useWorkspace } from '../../auth/session'
import { repos } from '../../lib/repository'
import type { Scene } from '../../lib/db'
import { Field, ModuleHead, Pill, Sheet, Tabs } from '../../components/ui'
import { IconPlus } from '../../components/icons'

const COLUMNS = [
  { id: 'ideias', label: 'Ideias' },
  { id: 'planejadas', label: 'Planejadas' },
  { id: 'escrevendo', label: 'Escrevendo' },
  { id: 'revisao', label: 'Em revisão' },
  { id: 'prontas', label: 'Prontas' },
]
const PAPER = ['#efe0bd', '#f3d3c4', '#d9e3c8', '#d6dcec', '#ead4ec', '#f6efd9']

export default function Roteiro() {
  const { book, ownerId, setActiveChapterId } = useWorkspace()
  const [view, setView] = useState<'quadro' | 'mural'>('quadro')
  const [edit, setEdit] = useState<Scene | null>(null)
  const scenes = useLiveQuery(async () => (book ? (await repos.scenes.listByBook(book.id)).sort((a, b) => a.order - b.order) : []), [book?.id])
  const chapters = useLiveQuery(async () => (book ? (await repos.chapters.listByBook(book.id)).sort((a, b) => a.order - b.order) : []), [book?.id]) ?? []
  if (!book || !scenes) return null

  const add = async (column = 'ideias') => {
    const n = scenes.filter((s) => s.column === column).length
    const s = await repos.scenes.create(ownerId, {
      bookId: book.id, title: 'Nova cena', summary: '', column, order: n,
      x: 40 + ((scenes.length * 60) % 600), y: 40 + ((scenes.length * 45) % 300), color: PAPER[scenes.length % PAPER.length], chapterId: null,
    })
    setEdit(s)
  }

  /** Solta um cartão: descobre a coluna e a posição sob o dedo/cursor. */
  const dropKanban = async (s: Scene, pt: { x: number; y: number }) => {
    const col = document.elementsFromPoint(pt.x, pt.y)
      .filter((e) => !e.closest(`[data-card="${s.id}"]`)) // ignora o próprio cartão arrastado
      .map((e) => e.closest('[data-col]') as HTMLElement | null)
      .find(Boolean)
    if (!col) return
    const target = col.dataset.col!
    const others = [...col.querySelectorAll<HTMLElement>('[data-card]')].filter((e) => e.dataset.card !== s.id)
    let idx = others.findIndex((e) => { const r = e.getBoundingClientRect(); return pt.y < r.top + r.height / 2 })
    if (idx < 0) idx = others.length
    const ids = others.map((e) => e.dataset.card!)
    ids.splice(idx, 0, s.id)
    await Promise.all(ids.map((id, i) => repos.scenes.update(id, id === s.id ? { column: target, order: i } : { order: i }, { silent: id !== s.id || target === s.column })))
  }

  const save = async () => {
    if (!edit) return
    const { id, title, summary, color, chapterId, column } = edit
    await repos.scenes.update(id, { title: title.trim() || 'Cena', summary, color, chapterId, column })
    setEdit(null)
  }

  return (
    <>
      <ModuleHead title="Roteiro" sub="Organize cenas e capítulos. Arraste os cartões.">
        <Tabs id="rot" value={view} onChange={setView} items={[{ id: 'quadro', label: 'Quadro' }, { id: 'mural', label: 'Mural de cortiça' }]} />
        <Pill variant="primary" onClick={() => add()}><IconPlus width={16} /> Cena</Pill>
      </ModuleHead>

      {view === 'quadro' ? (
        <div className="kanban">
          {COLUMNS.map((c) => {
            const items = scenes.filter((s) => s.column === c.id)
            return (
              <section key={c.id} className="kcol glass" data-col={c.id}>
                <header className="spread"><b className="display" style={{ fontSize: 14 }}>{c.label}</b><small className="faint">{items.length}</small></header>
                <div className="kcards">
                  {items.map((s) => (
                    <motion.div key={`${s.id}-${s.column}-${s.order}`} data-card={s.id} className="scene-card" style={{ background: s.color }}
                      drag dragSnapToOrigin dragElastic={0.6} whileDrag={{ scale: 1.05, rotate: -2, zIndex: 20, boxShadow: '0 20px 40px rgba(0,0,0,.35)' }}
                      onDragEnd={(_, info) => void dropKanban(s, { x: info.point.x - window.scrollX, y: info.point.y - window.scrollY })}
                      onTap={() => setEdit(s)} layout>
                      <b>{s.title}</b>
                      {s.summary && <p>{s.summary}</p>}
                      {s.chapterId && <small>↳ {chapters.find((ch) => ch.id === s.chapterId)?.title}</small>}
                    </motion.div>
                  ))}
                </div>
                <button className="kadd" onClick={() => add(c.id)}>+ cena</button>
              </section>
            )
          })}
        </div>
      ) : (
        <div className="cork">
          {scenes.map((s) => (
            <motion.div key={`${s.id}-${s.x}-${s.y}`} className="scene-card pinned" style={{ left: s.x, top: s.y, background: s.color }}
              drag dragMomentum={false} whileDrag={{ scale: 1.06, rotate: 2, zIndex: 30 }}
              onDragEnd={(_, info) => void repos.scenes.update(s.id, { x: Math.max(0, s.x + info.offset.x), y: Math.max(0, s.y + info.offset.y) }, { silent: true })}
              onTap={() => setEdit(s)}>
              <i className="tack" />
              <b>{s.title}</b>
              {s.summary && <p>{s.summary}</p>}
            </motion.div>
          ))}
        </div>
      )}

      <Sheet open={!!edit} onClose={() => setEdit(null)} title="Cena">
        {edit && (
          <>
            <Field label="Título"><input className="input" value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} /></Field>
            <Field label="Resumo"><textarea className="textarea" rows={6} value={edit.summary ?? ''} onChange={(e) => setEdit({ ...edit, summary: e.target.value })} placeholder="O que acontece? Quem está? O que muda?" /></Field>
            <div className="grid-2">
              <Field label="Etapa">
                <select className="select" value={edit.column} onChange={(e) => setEdit({ ...edit, column: e.target.value })}>{COLUMNS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select>
              </Field>
              <Field label="Capítulo">
                <select className="select" value={edit.chapterId ?? ''} onChange={(e) => setEdit({ ...edit, chapterId: e.target.value || null })}>
                  <option value="">Nenhum</option>{chapters.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                </select>
              </Field>
            </div>
            <div className="row">{PAPER.map((c) => <button key={c} className={`swatch-btn ${edit.color === c ? 'on' : ''}`} style={{ background: c }} onClick={() => setEdit({ ...edit, color: c })} aria-label="Cor do papel" />)}</div>
            <div className="spread">
              <div className="row">
                <Pill variant="primary" onClick={save}>Salvar</Pill>
                {edit.chapterId && <Pill size="small" variant="ghost" onClick={() => { setActiveChapterId(edit.chapterId!); window.location.hash = 'manuscrito' }}>Escrever esta cena</Pill>}
              </div>
              <Pill variant="danger" size="small" onClick={async () => { await repos.scenes.remove(edit.id); setEdit(null) }}>Excluir</Pill>
            </div>
          </>
        )}
      </Sheet>
    </>
  )
}
