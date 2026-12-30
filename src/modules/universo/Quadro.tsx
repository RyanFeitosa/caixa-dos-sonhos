import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { repos } from '../../lib/repository'
import { uid, type Board, type BoardCard, type Character, type LegendKind, type Relation } from '../../lib/db'
import { Pill, readImage, useToast } from '../../components/ui'
import { IconImage, IconLink, IconPlus, IconRedo, IconText, IconTrash, IconUndo, IconUser, IconFocus } from '../../components/icons'

type P = { bookId: string; ownerId: string; bookTitle: string; onOpenChar: (id: string) => void }

export const DEFAULT_LEGEND: LegendKind[] = [
  { name: 'Amor', color: '#e0566a' }, { name: 'Inimizade', color: '#b3242f' }, { name: 'Lealdade', color: '#5fb48a' },
  { name: 'Família', color: '#d6b062' }, { name: 'Rivalidade romântica', color: '#e08a3c' }, { name: 'Mentoria', color: '#7fa2e0' },
  { name: 'Segredo', color: '#a184d6', dashed: true },
]
const OLD_COLORS: Record<string, string> = { Aliança: '#5fb48a', Rivalidade: '#e08a3c', Ligação: '#b8a58a' }
const SWATCHES = ['#d6b062', '#e0566a', '#5fb48a', '#7fa2e0', '#a184d6', '#e08a3c', '#b8a58a', '#f1e7d4']
const CARD_W: Record<BoardCard['type'], number> = { char: 200, img: 230, text: 230 }

interface View { x: number; y: number; k: number }

/** Quadro livre de relações: cards de personagem, imagem e texto num céu infinito, ligados por fios coloridos. */
export function Quadro({ bookId, ownerId, bookTitle, onOpenChar }: P) {
  const toast = useToast()
  const boards = useLiveQuery(() => repos.boards.listByBook(bookId), [bookId])
  const chars = useLiveQuery(() => repos.characters.listByBook(bookId), [bookId])
  const rels = useLiveQuery(() => repos.relations.listByBook(bookId), [bookId])
  const board = boards?.[0]
  const creating = useRef(false)

  const [cards, setCards] = useState<BoardCard[]>([])
  const [legend, setLegend] = useState<LegendKind[]>(DEFAULT_LEGEND)
  const semVista = useRef<boolean | null>(null)
  if (semVista.current === null) { try { semVista.current = !localStorage.getItem(`cds:quadro-view:${bookId}`) } catch { semVista.current = true } }
  const [view, setView] = useState<View>(() => { try { return JSON.parse(localStorage.getItem(`cds:quadro-view:${bookId}`) || '') as View } catch { return { x: 40, y: 30, k: 0.8 } } })
  const [sel, setSel] = useState<{ kind: 'card' | 'link'; id: string } | null>(null)
  const [linkMode, setLinkMode] = useState<{ from: string | null } | null>(null)
  const [kind, setKind] = useState('Lealdade')
  const [addOpen, setAddOpen] = useState(false)
  const [legendOpen, setLegendOpen] = useState(() => window.innerWidth > 760)
  const [undo, setUndo] = useState<BoardCard[][]>([])
  const [redo, setRedo] = useState<BoardCard[][]>([])
  const [sizes, setSizes] = useState<Record<string, { w: number; h: number }>>({})
  const box = useRef<HTMLDivElement>(null)
  const world = useRef<HTMLDivElement>(null)
  const saveT = useRef<number | undefined>(undefined)
  const loaded = useRef<string | null>(null)

  // cria o quadro na primeira visita, trazendo as personagens e as cores antigas
  useEffect(() => {
    if (!boards || !chars || !rels || board || creating.current) return
    creating.current = true
    const cs: BoardCard[] = chars.map((c, i) => ({ id: c.id, type: 'char', charId: c.id, x: Math.round((c.gx ?? 0.2 + ((i * 0.27) % 0.6)) * 1500), y: Math.round((c.gy ?? 0.3 + ((i * 0.19) % 0.4)) * 900) }))
    const lg = [...DEFAULT_LEGEND]
    for (const r of rels) if (!lg.some((l) => l.name === r.kind)) lg.push({ name: r.kind, color: OLD_COLORS[r.kind] ?? '#b8a58a' })
    void repos.boards.create(ownerId, { bookId, cards: cs, legend: lg }).finally(() => { creating.current = false })
  }, [boards, chars, rels, board, bookId, ownerId])

  useEffect(() => {
    if (board && loaded.current !== board.id) { loaded.current = board.id; setCards(board.cards); setLegend(board.legend?.length ? board.legend : DEFAULT_LEGEND) }
  }, [board])

  useEffect(() => { try { localStorage.setItem(`cds:quadro-view:${bookId}`, JSON.stringify(view)) } catch { /* */ } }, [view, bookId])

  const save = useCallback((next: { cards?: BoardCard[]; legend?: LegendKind[] }) => {
    if (!board) return
    window.clearTimeout(saveT.current)
    saveT.current = window.setTimeout(() => { void repos.boards.update(board.id, next.legend ? { legend: next.legend, ...(next.cards ? { cards: next.cards } : {}) } : { cards: next.cards! }, { silent: true }) }, 350)
  }, [board])

  const commit = (next: BoardCard[], history = true) => {
    if (history) { setUndo((u) => [...u.slice(-39), cards]); setRedo([]) }
    setCards(next); save({ cards: next })
  }
  const setLeg = (next: LegendKind[]) => { setLegend(next); save({ legend: next, cards }) }

  const charMap = useMemo(() => new Map((chars ?? []).map((c) => [c.id, c])), [chars])
  const visible = cards.filter((c) => c.type !== 'char' || charMap.has(c.charId!))
  const ids = new Set(visible.map((c) => c.id))
  const links = (rels ?? []).filter((r) => ids.has(r.fromId) && ids.has(r.toId))

  // mede os cards para as linhas saírem do centro certo
  useLayoutEffect(() => {
    const el = world.current; if (!el) return
    const next: Record<string, { w: number; h: number }> = {}
    el.querySelectorAll<HTMLElement>('[data-card]').forEach((n) => { next[n.dataset.card!] = { w: n.offsetWidth, h: n.offsetHeight } })
    setSizes((s) => (JSON.stringify(s) === JSON.stringify(next) ? s : next))
  })

  /* ---------- pan, zoom e arraste ---------- */
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef<{ type: 'pan'; sx: number; sy: number; vx: number; vy: number } | { type: 'card'; id: string; sx: number; sy: number; ox: number; oy: number; moved: boolean; before: BoardCard[] } | { type: 'pinch'; d: number; k: number; cx: number; cy: number; vx: number; vy: number } | null>(null)

  const zoomAt = (k: number, cx: number, cy: number, base = view) => {
    const nk = Math.min(2.2, Math.max(0.25, k))
    setView({ k: nk, x: cx - ((cx - base.x) / base.k) * nk, y: cy - ((cy - base.y) / base.k) * nk })
  }
  const local = (e: { clientX: number; clientY: number }) => { const r = box.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top } }

  useEffect(() => {
    const el = box.current; if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const p = local(e)
      setView((v) => {
        const nk = Math.min(2.2, Math.max(0.25, v.k * Math.exp(-e.deltaY * 0.0015)))
        return { k: nk, x: p.x - ((p.x - v.x) / v.k) * nk, y: p.y - ((p.y - v.y) / v.k) * nk }
      })
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [boards])

  const onBgDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('[data-card], .qd-ui, .qd-link-hit')) return
    box.current!.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, local(e))
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      gesture.current = { type: 'pinch', d: Math.hypot(a.x - b.x, a.y - b.y), k: view.k, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, vx: view.x, vy: view.y }
    } else {
      const p = local(e)
      gesture.current = { type: 'pan', sx: p.x, sy: p.y, vx: view.x, vy: view.y }
      setSel(null); setAddOpen(false)
    }
  }
  const onCardDown = (c: BoardCard) => (e: React.PointerEvent) => {
    const t = e.target as HTMLElement
    if (t.closest('input, textarea, button, select, .qd-card-tools')) return
    e.stopPropagation()
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    gesture.current = { type: 'card', id: c.id, sx: e.clientX, sy: e.clientY, ox: c.x, oy: c.y, moved: false, before: cards }
  }
  const onMove = (e: React.PointerEvent) => {
    const g = gesture.current; if (!g) return
    if (g.type === 'card') {
      const dx = (e.clientX - g.sx) / view.k, dy = (e.clientY - g.sy) / view.k
      if (!g.moved && Math.hypot(dx, dy) < 3) return
      g.moved = true
      setCards((cs) => cs.map((c) => (c.id === g.id ? { ...c, x: Math.round(g.ox + dx), y: Math.round(g.oy + dy) } : c)))
      return
    }
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, local(e))
    if (g.type === 'pan') { const p = local(e); setView((v) => ({ ...v, x: g.vx + p.x - g.sx, y: g.vy + p.y - g.sy })) }
    else if (g.type === 'pinch' && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      const nk = Math.min(2.2, Math.max(0.25, g.k * (Math.hypot(a.x - b.x, a.y - b.y) / g.d)))
      setView({ k: nk, x: g.cx - ((g.cx - g.vx) / g.k) * nk, y: g.cy - ((g.cy - g.vy) / g.k) * nk })
    }
  }
  const onUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId)
    const g = gesture.current
    gesture.current = null
    if (!g || g.type !== 'card') return
    if (g.moved) { setUndo((u) => [...u.slice(-39), g.before]); setRedo([]); setCards((cs) => { save({ cards: cs }); return cs }); return }
    // clique num card
    if (linkMode) {
      if (!linkMode.from) { setLinkMode({ from: g.id }); return }
      if (linkMode.from === g.id) { setLinkMode({ from: null }); return }
      void repos.relations.create(ownerId, { bookId, fromId: linkMode.from, toId: g.id, kind, note: '' }).then((r) => setSel({ kind: 'link', id: r.id }))
      setLinkMode(null)
      return
    }
    setSel({ kind: 'card', id: g.id })
  }

  /* ---------- ações ---------- */
  const center = () => {
    const r = box.current!.getBoundingClientRect()
    return { x: Math.round((r.width / 2 - view.x) / view.k - 110 + Math.random() * 60), y: Math.round((r.height / 2 - view.y) / view.k - 80 + Math.random() * 60) }
  }
  const addChar = async (c?: Character) => {
    let ch = c
    if (!ch) ch = await repos.characters.create(ownerId, { bookId, name: 'Nova personagem', role: '', color: '#9b1c24' })
    commit([...cards.filter((x) => x.id !== ch!.id), { id: ch.id, type: 'char', charId: ch.id, ...center() }])
    setSel({ kind: 'card', id: ch.id }); setAddOpen(false)
  }
  const addText = () => { const id = uid(); commit([...cards, { id, type: 'text', title: 'Nota', text: '', ...center() }]); setSel({ kind: 'card', id }) }
  const addImage = async (f?: File) => {
    if (!f) return
    const id = uid()
    commit([...cards, { id, type: 'img', image: await readImage(f, 900), text: '', ...center() }]); setSel({ kind: 'card', id })
  }
  const patchCard = (id: string, p: Partial<BoardCard>, history = false) => commit(cards.map((c) => (c.id === id ? { ...c, ...p } : c)), history)
  const removeCard = async (id: string) => {
    commit(cards.filter((c) => c.id !== id))
    for (const r of links.filter((l) => l.fromId === id || l.toId === id)) await repos.relations.remove(r.id)
    setSel(null)
  }
  const duplicate = (c: BoardCard) => {
    if (c.type === 'char') return toast('Cada personagem aparece uma vez no quadro.')
    const id = uid(); commit([...cards, { ...c, id, x: c.x + 30, y: c.y + 30 }]); setSel({ kind: 'card', id })
  }
  const arrange = () => {
    const cs = visible.filter((c) => c.type === 'char')
    if (!cs.length) return
    const deg = new Map<string, number>()
    for (const l of links) { deg.set(l.fromId, (deg.get(l.fromId) ?? 0) + 1); deg.set(l.toId, (deg.get(l.toId) ?? 0) + 1) }
    const order = [...cs].sort((a, b) => (deg.get(b.id) ?? 0) - (deg.get(a.id) ?? 0))
    const R = Math.max(380, order.length * 70)
    const hub = order.length > 4
    const pos = new Map<string, { x: number; y: number }>()
    order.forEach((c, i) => {
      if (hub && i === 0) { pos.set(c.id, { x: 0, y: 0 }); return }
      const n = hub ? order.length - 1 : order.length, j = hub ? i - 1 : i
      const ang = Math.PI + (j / n) * Math.PI * 2
      pos.set(c.id, { x: Math.round(Math.cos(ang) * R), y: Math.round(Math.sin(ang) * R * 0.62) })
    })
    let ox = -R
    const rest = cards.map((c) => {
      const p = pos.get(c.id)
      if (p) return { ...c, x: p.x - 100, y: p.y - 110 }
      if (c.type !== 'char') { const r = { ...c, x: ox, y: Math.round(R * 0.62) + 200 }; ox += 270; return r }
      return c
    })
    commit(rest)
    fit(rest)
  }
  const fit = (cs = visible) => {
    if (!cs.length || !box.current) return
    const r = box.current.getBoundingClientRect()
    const xs = cs.map((c) => c.x), ys = cs.map((c) => c.y)
    const x0 = Math.min(...xs) - 40, y0 = Math.min(...ys) - 40, x1 = Math.max(...xs) + 280, y1 = Math.max(...ys) + 300
    const L = 16, T = 64, Rm = legendOpen && r.width > 760 ? 266 : 16, B = 36
    const aw = r.width - L - Rm, ah = r.height - T - B
    const k = Math.min(1.2, Math.max(0.25, Math.min(aw / (x1 - x0), ah / (y1 - y0))))
    setView({ k, x: L + (aw - (x1 - x0) * k) / 2 - x0 * k, y: T + (ah - (y1 - y0) * k) / 2 - y0 * k })
  }
  // primeira visita a este quadro no aparelho: abre mostrando tudo
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (semVista.current && visible.length) { semVista.current = false; fit() } }, [visible.length])
  const doUndo = () => { const prev = undo[undo.length - 1]; if (!prev) return; setUndo((u) => u.slice(0, -1)); setRedo((r) => [...r, cards]); setCards(prev); save({ cards: prev }) }
  const doRedo = () => { const nx = redo[redo.length - 1]; if (!nx) return; setRedo((r) => r.slice(0, -1)); setUndo((u) => [...u, cards]); setCards(nx); save({ cards: nx }) }
  const fullscreen = () => { const el = box.current?.parentElement; if (!document.fullscreenElement) void el?.requestFullscreen?.(); else void document.exitFullscreen() }

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select')) return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) doRedo(); else doUndo() }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); doRedo() }
      else if (e.key === 'Escape') { setLinkMode(null); setSel(null) }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && sel) {
        if (sel.kind === 'card') void removeCard(sel.id); else { void repos.relations.remove(sel.id); setSel(null) }
      }
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  })

  if (!boards || !chars || !rels || !board) return <p className="muted">Abrindo o quadro…</p>

  const colorOf = (k: string) => legend.find((l) => l.name === k)?.color ?? '#b8a58a'
  const dashOf = (k: string) => legend.find((l) => l.name === k)?.dashed
  const cen = (id: string) => { const c = visible.find((x) => x.id === id)!; const s = sizes[id] ?? { w: CARD_W[c.type], h: 160 }; return { x: c.x + s.w / 2, y: c.y + s.h / 2 } }
  const offBoard = chars.filter((c) => !cards.some((x) => x.id === c.id))
  const selCard = sel?.kind === 'card' ? visible.find((c) => c.id === sel.id) : undefined
  const selLink = sel?.kind === 'link' ? links.find((l) => l.id === sel.id) : undefined
  const nameOf = (id: string) => { const c = visible.find((x) => x.id === id); return c?.type === 'char' ? charMap.get(c.charId!)?.name ?? '?' : c?.title || (c?.type === 'img' ? 'Imagem' : 'Nota') }

  return (
    <div className="qd-wrap">
      <div className={`qd ${linkMode ? 'linking' : ''}`} ref={box} onPointerDown={onBgDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        <div className="qd-world" ref={world} style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }}>
          <svg className="qd-links" width="1" height="1">
            {links.map((l) => {
              const a = cen(l.fromId), b = cen(l.toId)
              const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1
              const bend = Math.min(90, len * 0.18)
              const cx = mx - (dy / len) * bend, cy = my + (dx / len) * bend
              const lx = (a.x + 2 * cx + b.x) / 4, ly = (a.y + 2 * cy + b.y) / 4
              const col = colorOf(l.kind), on = sel?.id === l.id
              const d = `M${a.x},${a.y} Q${cx},${cy} ${b.x},${b.y}`
              return (
                <g key={l.id}>
                  <path d={d} stroke={col} strokeWidth={on ? 5 : 3} fill="none" strokeDasharray={dashOf(l.kind) ? '10 8' : undefined} strokeLinecap="round" opacity={0.9} />
                  <path d={d} className="qd-link-hit" stroke="transparent" strokeWidth={18} fill="none" onPointerDown={(e) => { e.stopPropagation(); setSel({ kind: 'link', id: l.id }) }} />
                  <g transform={`translate(${lx} ${ly})`} className="qd-link-hit" onPointerDown={(e) => { e.stopPropagation(); setSel({ kind: 'link', id: l.id }) }}>
                    <rect x={-((l.note || l.kind).length * 3.9) - 12} y={-13} width={(l.note || l.kind).length * 7.8 + 24} height={26} rx={13} fill="var(--bg)" stroke={col} strokeWidth={on ? 2 : 1} />
                    <text textAnchor="middle" y={4.5} fill={col} className="qd-link-label">{l.note || l.kind}</text>
                  </g>
                </g>
              )
            })}
          </svg>
          {visible.map((c) => {
            const ch = c.type === 'char' ? charMap.get(c.charId!) : undefined
            const isSel = sel?.id === c.id, isFrom = linkMode?.from === c.id
            const accent = c.color ?? ch?.color ?? 'var(--gold)'
            return (
              <div key={c.id} data-card={c.id} className={`qd-card qd-t-${c.type} ${isSel ? 'sel' : ''} ${isFrom ? 'from' : ''}`} style={{ left: c.x, top: c.y, width: CARD_W[c.type], borderColor: isSel || isFrom ? undefined : accent }} onPointerDown={onCardDown(c)}>
                {ch && (
                  <>
                    <div className="qd-portrait" style={{ background: ch.portrait ? undefined : `linear-gradient(135deg, ${ch.color ?? '#9b1c24'}, #0008)` }}>
                      {ch.portrait ? <img src={ch.portrait} alt="" draggable={false} /> : <span className="display">{ch.name.slice(0, 1)}</span>}
                    </div>
                    <div className="qd-body">
                      <b className="display">{ch.name}</b>
                      {ch.role && <small>{ch.role}</small>}
                      {(ch.bio || ch.personality) && <p>{ch.bio || ch.personality}</p>}
                      <span className="qd-chip" style={{ borderColor: accent }}>{ch.group || 'Personagem'}</span>
                    </div>
                  </>
                )}
                {c.type === 'img' && (
                  <>
                    <div className="qd-img"><img src={c.image} alt={c.text || ''} draggable={false} /></div>
                    <input className="qd-caption" value={c.text ?? ''} placeholder="Legenda" onChange={(e) => patchCard(c.id, { text: e.target.value })} />
                  </>
                )}
                {c.type === 'text' && (
                  <div className="qd-body">
                    <input className="qd-title display" value={c.title ?? ''} placeholder="Título" onChange={(e) => patchCard(c.id, { title: e.target.value })} />
                    <textarea className="qd-text" rows={4} value={c.text ?? ''} placeholder="Lore, lembrete, citação…" onChange={(e) => patchCard(c.id, { text: e.target.value })} />
                  </div>
                )}
                {isSel && (
                  <div className="qd-card-tools qd-ui">
                    {c.type !== 'char' && SWATCHES.map((s) => <button key={s} className="qd-sw" style={{ background: s }} onClick={() => patchCard(c.id, { color: s }, true)} aria-label={`Cor ${s}`} />)}
                    {ch && <button className="chip" onClick={() => onOpenChar(ch.id)}>Abrir ficha</button>}
                    <button className="chip" onClick={() => setLinkMode({ from: c.id })}><IconLink width={13} /> Ligar</button>
                    {c.type !== 'char' && <button className="chip" onClick={() => duplicate(c)}>Duplicar</button>}
                    <button className="chip danger" onClick={() => removeCard(c.id)}><IconTrash width={13} /> {c.type === 'char' ? 'Tirar do quadro' : 'Excluir'}</button>
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {/* barra de ferramentas */}
        <div className="qd-bar qd-ui">
          <b className="display qd-book">{bookTitle}</b>
          <div className="qd-add">
            <button className="chip" onClick={() => setAddOpen((o) => !o)}><IconUser width={14} /> Card</button>
            {addOpen && (
              <div className="qd-menu glass-strong">
                {offBoard.map((c) => <button key={c.id} onClick={() => addChar(c)}><i style={{ background: c.color }} />{c.name}</button>)}
                {offBoard.length === 0 && <p className="faint">Todas as personagens já estão no quadro.</p>}
                <button onClick={() => addChar()}><IconPlus width={14} /> Nova personagem</button>
              </div>
            )}
          </div>
          <button className={`chip ${linkMode ? 'on' : ''}`} onClick={() => setLinkMode(linkMode ? null : { from: null })}><IconLink width={14} /> Ligação</button>
          <label className="chip"><IconImage width={14} /> Imagem<input type="file" accept="image/*" hidden onChange={(e) => { void addImage(e.target.files?.[0]); e.target.value = '' }} /></label>
          <button className="chip" onClick={addText}><IconText width={14} /> Texto</button>
          <button className="chip" onClick={arrange}>Arranjar</button>
          <span className="qd-sep" />
          <button className="chip icon" onClick={doUndo} disabled={!undo.length} aria-label="Desfazer"><IconUndo width={14} /></button>
          <button className="chip icon" onClick={doRedo} disabled={!redo.length} aria-label="Refazer"><IconRedo width={14} /></button>
          <button className="chip icon" onClick={() => { const r = box.current!.getBoundingClientRect(); zoomAt(view.k / 1.2, r.width / 2, r.height / 2) }} aria-label="Diminuir zoom">−</button>
          <button className="chip qd-zoom" onClick={() => fit()} title="Enquadrar tudo">{Math.round(view.k * 100)}%</button>
          <button className="chip icon" onClick={() => { const r = box.current!.getBoundingClientRect(); zoomAt(view.k * 1.2, r.width / 2, r.height / 2) }} aria-label="Aumentar zoom">+</button>
          <button className="chip icon" onClick={fullscreen} aria-label="Tela cheia"><IconFocus width={14} /></button>
        </div>

        {linkMode && <p className="qd-hint qd-ui">{linkMode.from ? `Agora toque em quem se liga a ${nameOf(linkMode.from)}` : 'Toque no primeiro card da ligação'} · cor: <b style={{ color: colorOf(kind) }}>{kind}</b> <button className="chip" onClick={() => setLinkMode(null)}>Cancelar</button></p>}

        {/* legenda */}
        <div className={`qd-legend qd-ui glass-strong ${legendOpen ? '' : 'closed'}`}>
          <button className="qd-legend-head" onClick={() => setLegendOpen((o) => !o)}>Legenda das conexões <span>{legendOpen ? '−' : '+'}</span></button>
          {legendOpen && (
            <>
              {legend.map((l, i) => (
                <div key={i} className={`qd-leg ${kind === l.name ? 'on' : ''}`}>
                  <label className="qd-leg-color" style={{ background: l.color }} title="Trocar a cor"><input type="color" value={l.color} onChange={(e) => setLeg(legend.map((x, j) => (j === i ? { ...x, color: e.target.value } : x)))} /></label>
                  <input className="qd-leg-name" value={l.name} onChange={(e) => {
                    const old = l.name, nv = e.target.value
                    setLeg(legend.map((x, j) => (j === i ? { ...x, name: nv } : x)))
                    if (kind === old) setKind(nv)
                    for (const r of rels.filter((r) => r.kind === old)) void repos.relations.update(r.id, { kind: nv }, { silent: true })
                  }} onFocus={() => setKind(l.name)} />
                  <button className="qd-leg-use" onClick={() => { setKind(l.name); setLinkMode({ from: null }) }} title="Ligar com esta cor"><IconLink width={13} /></button>
                  {!rels.some((r) => r.kind === l.name) && <button className="qd-leg-use" onClick={() => setLeg(legend.filter((_, j) => j !== i))} aria-label={`Remover ${l.name}`}>×</button>}
                </div>
              ))}
              <button className="chip" onClick={() => setLeg([...legend, { name: 'Nova cor', color: SWATCHES[legend.length % SWATCHES.length] }])}><IconPlus width={13} /> Adicionar cor</button>
            </>
          )}
        </div>

        {selLink && (
          <div className="qd-linkpanel qd-ui glass-strong">
            <p className="eyebrow">{nameOf(selLink.fromId)} e {nameOf(selLink.toId)}</p>
            <div className="row">{legend.map((l) => <button key={l.name} className={`chip ${selLink.kind === l.name ? 'on' : ''}`} style={{ borderColor: l.color }} onClick={() => repos.relations.update(selLink.id, { kind: l.name }, { silent: true })}><i className="dot" style={{ background: l.color }} /> {l.name}</button>)}</div>
            <LinkLabel rel={selLink} />
            <div className="row">
              <button className="chip" onClick={() => repos.relations.update(selLink.id, { fromId: selLink.toId, toId: selLink.fromId }, { silent: true })}>Inverter</button>
              <button className="chip danger" onClick={() => { void repos.relations.remove(selLink.id); setSel(null) }}><IconTrash width={13} /> Excluir ligação</button>
            </div>
          </div>
        )}

        {visible.length === 0 && <div className="qd-empty qd-ui"><p className="display">O quadro está vazio</p><Pill size="small" onClick={() => setAddOpen(true)}>Pôr a primeira personagem</Pill></div>}
        {!selCard && !selLink && !linkMode && <p className="qd-foot faint qd-ui">Arraste o fundo para andar · role para aproximar · toque num card para editar</p>}
      </div>
    </div>
  )
}

function LinkLabel({ rel }: { rel: Relation }) {
  const [v, setV] = useState(rel.note ?? '')
  useEffect(() => setV(rel.note ?? ''), [rel.id, rel.note])
  return <input className="input" value={v} placeholder="Rótulo (ex.: prometidos, juramento de sangue)" onChange={(e) => { setV(e.target.value); void repos.relations.update(rel.id, { note: e.target.value }, { silent: true }) }} />
}

/** Para a ficha: as ligações de uma personagem, agrupadas por tipo. */
export function linksOf(charId: string, rels: Relation[], chars: Character[]) {
  const byId = new Map(chars.map((c) => [c.id, c]))
  return rels.filter((r) => r.fromId === charId || r.toId === charId).map((r) => ({ rel: r, other: byId.get(r.fromId === charId ? r.toId : r.fromId) })).filter((x) => x.other)
}

export type { Board }
