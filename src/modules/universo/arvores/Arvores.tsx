import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { repos } from '../../../lib/repository'
import { uid, type ContentTree, type TreeKind, type TreeRef } from '../../../lib/db'
import { IconPlus } from '../../../components/icons'
import { Arvore } from './Arvore'
import { KINDS, kindOf } from './tipos'

/** Universo › Árvores: escolhe ou cria uma árvore de conteúdo e abre o editor. */
export default function Arvores({ bookId, ownerId, onOpenRef, only }: { bookId: string; ownerId: string; onOpenRef: (r: TreeRef) => void; /** Mostra e cria só este tipo (ex.: a aba Família do Enredo). */ only?: TreeKind }) {
  const key = `cds:arvore:${only ? `${only}:` : ''}${bookId}`
  const trees = useLiveQuery(async () => (await repos.trees.listByBook(bookId)).filter((t) => !only || t.kind === only).sort((a, b) => a.createdAt - b.createdAt), [bookId, only])
  const [cur, setCur] = useState<string | null>(() => localStorage.getItem(key))
  const [making, setMaking] = useState(false)
  if (!trees) return <p className="muted">Abrindo as árvores…</p>

  const open = (id: string) => { setCur(id); setMaking(false); try { localStorage.setItem(key, id) } catch { /* */ } }
  const create = async (kind: TreeKind) => {
    const k = kindOf(kind), used = trees.filter((t) => t.kind === kind).length
    const t = await repos.trees.create(ownerId, {
      bookId, kind, name: used ? `${k.name} ${used + 1}` : k.name, dir: kind === 'tecnologica' ? 'h' : 'v', view: 'cartoes',
      nodes: [{ id: uid(), parentId: null, title: k.root }],
    } satisfies Omit<ContentTree, 'id' | 'ownerId' | 'createdAt' | 'updatedAt' | 'deletedAt'>)
    open(t.id)
  }
  const tree = trees.find((t) => t.id === cur) ?? trees[0]

  return (
    <div className="av">
      {trees.length > 0 && (
        <div className="av-tabs" role="tablist" aria-label="Árvores deste livro">
          {trees.map((t) => <button key={t.id} role="tab" aria-selected={!making && t.id === tree?.id} className={`chip ${!making && t.id === tree?.id ? 'on' : ''}`} onClick={() => open(t.id)}>{t.name || 'Sem nome'}</button>)}
          <button className={`chip ${making ? 'on' : ''}`} onClick={() => (only ? void create(only) : setMaking((m) => !m))}><IconPlus width={14} /> Nova árvore</button>
        </div>
      )}
      {making || !tree ? (
        <section className="av-new">
          <h2 className="display">{only ? 'Nenhuma família ainda' : 'Que árvore vai crescer?'}</h2>
          <p className="muted">Mostre como as coisas do seu mundo nascem umas das outras. Cada item pode ser ligado a uma ficha do Universo.</p>
          <div className="av-kinds">
            {KINDS.filter((k) => !only || k.id === only).map((k) => (
              <button key={k.id} className="av-kind glass" onClick={() => create(k.id)}>
                <Sketch kind={k.id} />
                <b className="display">{k.label}</b>
                <small>{k.hint}</small>
              </button>
            ))}
          </div>
        </section>
      ) : <Arvore key={tree.id} tree={tree} ownerId={ownerId} onOpenRef={onOpenRef} />}
    </div>
  )
}

/** Miniatura que mostra a forma de cada tipo. */
function Sketch({ kind }: { kind: TreeKind }) {
  const box = (x: number, y: number, on = false) => <rect key={`${x}-${y}`} x={x} y={y} width="24" height="14" rx="3" className={on ? 'on' : ''} />
  return (
    <svg viewBox="0 0 140 80" className="av-sketch" aria-hidden="true">
      {kind === 'tecnologica' && <><path d="M34 40H50M50 17V63M50 17H60M50 63H60M84 17H106M84 63H95V24H106" /><path d="M84 63H106" />{[box(10, 33, true), box(60, 10), box(60, 56), box(106, 10), box(106, 56)]}</>}
      {kind === 'magica' && <><path d="M70 21V33M22 33H118M22 33V44M70 33V44M118 33V44" /><circle cx="70" cy="13" r="8" className="on" />{[22, 70, 118].map((x) => <circle key={x} cx={x} cy="52" r="8" />)}</>}
      {kind === 'genealogica' && <><path d="M56 17H84M70 17V38M34 38H106M34 38V54M106 38V54" />{[box(32, 10, true), box(84, 10, true), box(22, 54), box(94, 54)]}</>}
      {kind === 'livre' && <><path d="M70 18V27M34 27H106M34 27V34M106 27V34M34 48V60M106 48V60" />{[box(58, 4, true), box(22, 34), box(94, 34), box(22, 60), box(94, 60)]}</>}
    </svg>
  )
}
