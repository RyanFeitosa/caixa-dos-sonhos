import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { repos } from '../../lib/repository'
import { Empty, Pill } from '../../components/ui'
import { IconTrash } from '../../components/icons'

const KINDS = ['Amor', 'Família', 'Aliança', 'Rivalidade', 'Mentoria', 'Inimizade', 'Segredo', 'Ligação']
const KIND_COLOR: Record<string, string> = {
  Amor: '#c4343e', Família: '#d6b062', Aliança: '#6aa58a', Rivalidade: '#d0743c', Mentoria: '#8aa0d6', Inimizade: '#7a1820', Segredo: '#9b7ac4', Ligação: '#b8a58a',
}

/** Diagrama nodal interativo: arraste as personagens; toque em duas para ligá-las. */
export function RelationsGraph({ bookId, ownerId }: { bookId: string; ownerId: string }) {
  const chars = useLiveQuery(() => repos.characters.listByBook(bookId), [bookId])
  const rels = useLiveQuery(() => repos.relations.listByBook(bookId), [bookId])
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 800, h: 520 })
  const [pos, setPos] = useState<Record<string, { x: number; y: number }>>({})
  const [drag, setDrag] = useState<{ id: string; moved: boolean } | null>(null)
  const [pick, setPick] = useState<string | null>(null)
  const [pending, setPending] = useState<{ a: string; b: string } | null>(null)
  const [kind, setKind] = useState('Aliança')

  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    if (!chars) return
    setPos((p) => {
      const n = { ...p }
      chars.forEach((c, i) => { if (!n[c.id]) n[c.id] = { x: c.gx ?? 0.2 + ((i * 0.27) % 0.6), y: c.gy ?? 0.3 + ((i * 0.19) % 0.4) } })
      return n
    })
  }, [chars])

  if (!chars || !rels) return null
  if (chars.length < 2) return <Empty title="Crie pelo menos duas personagens">O diagrama mostra como elas se ligam.</Empty>

  const P = (id: string) => ({ x: (pos[id]?.x ?? 0.5) * size.w, y: (pos[id]?.y ?? 0.5) * size.h })

  const onDown = (id: string) => (e: React.PointerEvent) => {
    ;(e.target as Element).setPointerCapture(e.pointerId)
    setDrag({ id, moved: false })
  }
  const onMove = (e: React.PointerEvent) => {
    if (!drag || !box.current) return
    const r = box.current.getBoundingClientRect()
    const x = Math.min(0.96, Math.max(0.04, (e.clientX - r.left) / r.width))
    const y = Math.min(0.94, Math.max(0.06, (e.clientY - r.top) / r.height))
    setPos((p) => ({ ...p, [drag.id]: { x, y } }))
    if (!drag.moved) setDrag({ ...drag, moved: true })
  }
  const onUp = async () => {
    if (!drag) return
    const { id, moved } = drag
    setDrag(null)
    if (moved) return repos.characters.update(id, { gx: pos[id].x, gy: pos[id].y }, { silent: true })
    // clique: seleciona / liga
    if (!pick) setPick(id)
    else if (pick === id) setPick(null)
    else { setPending({ a: pick, b: id }); setPick(null) }
  }

  const create = async () => {
    if (!pending) return
    await repos.relations.create(ownerId, { bookId, fromId: pending.a, toId: pending.b, kind, note: '' })
    setPending(null)
  }
  const name = (id: string) => chars.find((c) => c.id === id)?.name ?? '?'

  return (
    <div className="rel">
      <div className="rel-canvas glass" ref={box} onPointerMove={onMove} onPointerUp={onUp}>
        <svg width={size.w} height={size.h}>
          {rels.filter((r) => pos[r.fromId] && pos[r.toId]).map((r) => {
            const a = P(r.fromId), b = P(r.toId)
            const c = KIND_COLOR[r.kind] ?? '#b8a58a'
            const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 - 18
            return (
              <g key={r.id}>
                <path d={`M${a.x},${a.y} Q${mx},${my - 20} ${b.x},${b.y}`} stroke={c} strokeWidth={2} fill="none" strokeDasharray={r.kind === 'Segredo' ? '5 5' : undefined} opacity={0.85} />
                <text x={mx} y={my - 6} textAnchor="middle" className="rel-label" fill={c}>{r.kind}</text>
              </g>
            )
          })}
        </svg>
        {chars.map((c) => {
          const p = P(c.id)
          return (
            <button key={c.id} className={`node ${pick === c.id ? 'picked' : ''}`} style={{ left: p.x, top: p.y, borderColor: c.color }}
              onPointerDown={onDown(c.id)} aria-label={c.name}>
              <span className="node-dot" style={{ background: c.portrait ? `center/cover url(${c.portrait})` : c.color }}>{c.portrait ? '' : c.name.slice(0, 1)}</span>
              <span className="node-name">{c.name}</span>
            </button>
          )
        })}
        <p className="rel-hint faint">{pick ? `Agora toque em quem se liga a ${name(pick)}` : 'Arraste para organizar · toque em duas personagens para ligá-las'}</p>
      </div>

      <aside className="rel-side">
        {pending && (
          <div className="panel glass" style={{ display: 'grid', gap: 10 }}>
            <h3>{name(pending.a)} e {name(pending.b)}</h3>
            <div className="row">{KINDS.map((k) => <button key={k} className={`chip ${kind === k ? 'on' : ''}`} onClick={() => setKind(k)} style={{ borderColor: KIND_COLOR[k] }}>{k}</button>)}</div>
            <div className="row"><Pill variant="primary" size="small" onClick={create}>Ligar</Pill><Pill variant="ghost" size="small" onClick={() => setPending(null)}>Cancelar</Pill></div>
          </div>
        )}
        <div className="panel glass">
          <h3>Relações</h3>
          {rels.length === 0 && <p className="muted" style={{ margin: 0 }}>Nenhuma ligação ainda.</p>}
          <ul className="plain">
            {rels.map((r) => (
              <li key={r.id} className="spread">
                <span><i className="dot" style={{ background: KIND_COLOR[r.kind] }} /> {name(r.fromId)} · <b>{r.kind}</b> · {name(r.toId)}</span>
                <button className="pill small icon ghost" onClick={() => repos.relations.remove(r.id)} aria-label="Remover relação"><IconTrash width={14} /></button>
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  )
}
