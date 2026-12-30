import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { repos } from '../../../lib/repository'
import { uid, type ContentTree, type TreeNode, type TreeRef } from '../../../lib/db'
import { Pill, useToast } from '../../../components/ui'
import { IconFocus, IconPlus, IconRedo, IconTrash, IconUndo } from '../../../components/icons'
import { ancestors, kidsOf, layoutTree, matesOf, rootsOf, subtree } from './layout'
import { faceOf, kindOf, sheetsOf, type Sheet } from './tipos'
import { Painel } from './Painel'

interface View { x: number; y: number; k: number }
const clampK = (k: number) => Math.min(2, Math.max(0.2, k))
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
type Gesture =
  | { type: 'pan'; sx: number; sy: number; vx: number; vy: number; tap: string | null; moved: boolean }
  | { type: 'pinch'; d: number; k: number; cx: number; cy: number; vx: number; vy: number }
  | { type: 'node'; id: string; sx: number; sy: number; moved: boolean }

/** Editor de uma árvore: o app posiciona tudo sozinho; a autora só diz o que nasce de quê. */
export function Arvore({ tree, ownerId, onOpenRef }: { tree: ContentTree; ownerId: string; onOpenRef: (r: TreeRef) => void }) {
  const toast = useToast()
  const { bookId } = tree
  const def = kindOf(tree.kind)
  const chars = useLiveQuery(() => repos.characters.listByBook(bookId), [bookId])
  const places = useLiveQuery(() => repos.places.listByBook(bookId), [bookId])
  const rules = useLiveQuery(() => repos.rules.listByBook(bookId), [bookId])
  const sheets = useMemo(() => sheetsOf(chars ?? [], places ?? [], rules ?? []), [chars, places, rules])
  const sheetMap = useMemo(() => new Map<string, Sheet>(sheets.map((s) => [s.ref.id, s])), [sheets])

  const [nodes, setNodes] = useState(tree.nodes)
  const [name, setName] = useState(tree.name)
  const [sel, setSel] = useState<string | null>(null)
  const [hover, setHover] = useState<string | null>(null)
  const [drag, setDrag] = useState<{ id: string; dx: number; dy: number; over: string | null } | null>(null)
  const [view, setView] = useState<View>({ x: 0, y: 24, k: 1 })
  const [q, setQ] = useState('')
  const [hit, setHit] = useState(0)
  const [undo, setUndo] = useState<TreeNode[][]>([])
  const [redo, setRedo] = useState<TreeNode[][]>([])
  const [confirmDel, setConfirmDel] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const { dir, view: mode } = tree
  const isList = mode === 'lista'
  const layout = useMemo(() => layoutTree(nodes, dir, mode), [nodes, dir, mode])
  const faces = useMemo(() => new Map(nodes.map((n) => [n.id, faceOf(n, sheetMap)])), [nodes, sheetMap])

  /* ---------- salvar: espera a digitação parar, mas nunca perde nada ao sair da tela ---------- */
  const pending = useRef<{ nodes?: TreeNode[]; name?: string } | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const flush = useCallback(() => {
    window.clearTimeout(timer.current)
    if (pending.current) { const p = pending.current; pending.current = null; void repos.trees.update(tree.id, p, { silent: true }) }
  }, [tree.id])
  const save = (p: { nodes?: TreeNode[]; name?: string }) => {
    pending.current = { ...pending.current, ...p }
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(flush, 350)
  }
  useEffect(() => {
    window.addEventListener('pagehide', flush)
    return () => { window.removeEventListener('pagehide', flush); flush() }
  }, [flush])

  const typing = useRef('')
  /** `group`: edições seguidas do mesmo campo viram um só passo do desfazer. */
  const commit = (next: TreeNode[], group = '') => {
    if (!group || typing.current !== group) { setUndo((u) => [...u.slice(-59), nodes]); setRedo([]) }
    typing.current = group
    setNodes(next); save({ nodes: next })
  }
  const restore = (next: TreeNode[]) => { typing.current = ''; setNodes(next); save({ nodes: next }); if (sel && !next.some((n) => n.id === sel)) setSel(null) }
  const doUndo = () => { const p = undo.at(-1); if (p) { setUndo(undo.slice(0, -1)); setRedo([...redo, nodes]); restore(p) } }
  const doRedo = () => { const p = redo.at(-1); if (p) { setRedo(redo.slice(0, -1)); setUndo([...undo, nodes]); restore(p) } }

  /* ---------- câmera ---------- */
  const fit = useCallback((minK = 0.2) => {
    const r = box.current?.getBoundingClientRect()
    if (!r || !layout.items.length) return
    const top = r.width < 600 ? 110 : 70, pad = r.width < 600 ? 14 : 28
    const k = Math.max(minK, clampK(Math.min(0.95, (r.width - pad * 2) / layout.w, (r.height - top - pad) / layout.h)))
    const rootId = rootsOf(nodes)[0]?.id, root = layout.items.find((i) => i.node.id === rootId) ?? layout.items[0]
    const fitsW = layout.w * k <= r.width - pad * 2, fitsH = layout.h * k <= r.height - top - pad
    setView({
      k,
      x: fitsW ? (r.width - layout.w * k) / 2 : dir === 'v' ? r.width / 2 - (root.x + root.w / 2) * k : pad,
      y: fitsH ? top + (r.height - top - pad - layout.h * k) / 2 : dir === 'h' ? r.height / 2 - (root.y + root.h / 2) * k : top,
    })
  }, [layout, dir, nodes])
  // enquadra ao abrir e ao trocar de forma; letras nunca ficam pequenas demais nessa hora
  const shape = useRef('')
  useLayoutEffect(() => {
    const s = `${dir}:${mode}`
    if (shape.current !== s && !isList) { shape.current = s; prev.current = null; fit((box.current?.clientWidth ?? 0) < 600 ? 0.42 : 0.55) }
  }, [dir, mode, isList, fit])

  // quando a árvore se rearruma, o item em foco fica parado na tela
  const prev = useRef<typeof layout | null>(null)
  useLayoutEffect(() => {
    const old = prev.current
    prev.current = layout
    if (!old || old === layout || isList) return
    const find = (l: typeof layout, id?: string | null) => l.items.find((i) => i.node.id === id)
    const selNode = nodes.find((n) => n.id === sel)
    const id = [sel, selNode?.parentId, selNode?.mateOf, rootsOf(nodes)[0]?.id].find((i) => find(old, i) && find(layout, i))
    const a = find(old, id), b = find(layout, id)
    if (a && b && (a.x !== b.x || a.y !== b.y)) setView((v) => ({ ...v, x: v.x + (a.x - b.x) * v.k, y: v.y + (a.y - b.y) * v.k }))
  }, [layout, isList, nodes, sel])

  const reveal = useCallback((id: string) => {
    const it = layout.items.find((i) => i.node.id === id), r = box.current?.getBoundingClientRect()
    if (!it || !r) return
    const wide = r.width > 760
    const R = r.width - (wide ? 340 : 16), B = wide ? r.height - 20 : r.height * 0.42
    setView((v) => {
      const x0 = v.x + it.x * v.k, y0 = v.y + it.y * v.k, x1 = x0 + it.w * v.k, y1 = y0 + it.h * v.k
      const dx = x1 > R ? R - x1 : x0 < 16 ? 16 - x0 : 0, T = wide ? 66 : 112, dy = y1 > B ? B - y1 : y0 < T ? T - y0 : 0
      return dx || dy ? { ...v, x: v.x + dx, y: v.y + dy } : v
    })
  }, [layout])
  useEffect(() => { if (sel && !isList) reveal(sel) }, [sel, isList, reveal])

  const local = (e: { clientX: number; clientY: number }) => { const r = box.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top } }
  const zoomBy = (f: number, p?: { x: number; y: number }) => setView((v) => {
    const r = box.current!.getBoundingClientRect(), c = p ?? { x: r.width / 2, y: r.height / 2 }, k = clampK(v.k * f)
    return { k, x: c.x - ((c.x - v.x) / v.k) * k, y: c.y - ((c.y - v.y) / v.k) * k }
  })
  useEffect(() => {
    const el = box.current
    if (!el || isList) return
    const onWheel = (e: WheelEvent) => {
      if ((e.target as HTMLElement).closest('.av-ui')) return
      e.preventDefault(); zoomBy(Math.exp(-e.deltaY * 0.0015), local(e))
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [isList])

  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef<Gesture | null>(null)
  const onDown = (e: React.PointerEvent) => {
    const t = e.target as HTMLElement
    if (isList || t.closest('.av-ui, button, input') || e.button > 0) return
    ;(document.activeElement as HTMLElement | null)?.blur?.()
    box.current!.setPointerCapture(e.pointerId)
    const p = local(e), id = t.closest<HTMLElement>('[data-node]')?.dataset.node ?? null
    pointers.current.set(e.pointerId, p)
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      setDrag(null)
      gesture.current = { type: 'pinch', d: Math.hypot(a.x - b.x, a.y - b.y) || 1, k: view.k, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, vx: view.x, vy: view.y }
    } else if (id && e.pointerType === 'mouse' && !nodes.find((n) => n.id === id)?.mateOf) gesture.current = { type: 'node', id, sx: p.x, sy: p.y, moved: false }
    else gesture.current = { type: 'pan', sx: p.x, sy: p.y, vx: view.x, vy: view.y, tap: id, moved: false }
  }
  const onMove = (e: React.PointerEvent) => {
    const g = gesture.current
    if (!g || !pointers.current.has(e.pointerId)) return
    const p = local(e)
    pointers.current.set(e.pointerId, p)
    if (g.type === 'pinch') {
      if (pointers.current.size < 2) return
      const [a, b] = [...pointers.current.values()], k = clampK(g.k * (Math.hypot(a.x - b.x, a.y - b.y) / g.d))
      setView({ k, x: (a.x + b.x) / 2 - ((g.cx - g.vx) / g.k) * k, y: (a.y + b.y) / 2 - ((g.cy - g.vy) / g.k) * k })
      return
    }
    const dx = p.x - g.sx, dy = p.y - g.sy
    if (!g.moved && Math.hypot(dx, dy) < 6) return
    g.moved = true
    if (g.type === 'pan') { setView((v) => ({ ...v, x: g.vx + dx, y: g.vy + dy })); return }
    const wx = (p.x - view.x) / view.k, wy = (p.y - view.y) / view.k, own = subtree(nodes, g.id)
    const over = layout.items.find((i) => !own.has(i.node.id) && wx > i.x && wx < i.x + i.w && wy > i.y && wy < i.y + i.h)
    setDrag({ id: g.id, dx: dx / view.k, dy: dy / view.k, over: over?.node.id ?? null })
  }
  const onUp = (e: React.PointerEvent) => {
    const g = gesture.current
    pointers.current.delete(e.pointerId)
    if (pointers.current.size === 0 || g?.type !== 'pinch') gesture.current = null
    if (!g || g.type === 'pinch') return
    if (e.type === 'pointercancel') { setDrag(null); return }
    if (!g.moved) { setSel(g.type === 'node' ? g.id : g.tap); return }
    if (g.type === 'node') { if (drag?.over) moveUnder(g.id, drag.over); setDrag(null) }
  }

  /* ---------- editar ---------- */
  const byId = (id: string | null | undefined) => nodes.find((n) => n.id === id)
  const patch = (id: string, p: Partial<TreeNode>, group = '') => commit(nodes.map((n) => (n.id === id ? { ...n, ...p } : n)), group && `${id}:${group}`)
  /** De quem o novo item desce: num par, desce da pessoa principal com esse par. */
  const descent = (id: string): Pick<TreeNode, 'parentId' | 'coParent'> => {
    const n = byId(id)
    if (n?.mateOf) return { parentId: n.mateOf, coParent: id }
    const ms = matesOf(nodes, id)
    return { parentId: id, coParent: ms.length === 1 ? ms[0].id : null }
  }
  const insert = (n: Omit<TreeNode, 'id' | 'title'>, after?: string, open?: string | null) => {
    const node: TreeNode = { id: uid(), title: '', ...n }
    const base = open ? nodes.map((x) => (x.id === open ? { ...x, collapsed: false } : x)) : nodes
    const i = after ? base.findIndex((x) => x.id === after) + 1 : base.length
    commit([...base.slice(0, i), node, ...base.slice(i)])
    setSel(node.id)
  }
  const addChild = (id: string) => { const d = descent(id); insert({ ...d, color: byId(d.parentId)?.color }, undefined, d.parentId) }
  const addSibling = (id: string) => { const n = byId(id); if (n && !n.mateOf) insert({ parentId: n.parentId, coParent: n.coParent, color: n.color }, id) }
  const addMate = (id: string) => insert({ parentId: null, mateOf: byId(id)?.mateOf ?? id })
  const addRoot = () => insert({ parentId: null })
  const moveUnder = (id: string, target: string | null) => {
    if (target && subtree(nodes, id).has(target)) return
    const d = target ? descent(target) : { parentId: null, coParent: null }
    const n = { ...byId(id)!, ...d }
    commit([...nodes.filter((x) => x.id !== id).map((x) => (x.id === d.parentId ? { ...x, collapsed: false } : x)), n])
    setSel(id)
  }
  const shift = (id: string, by: -1 | 1) => {
    const n = byId(id)!
    const sibs = n.mateOf ? matesOf(nodes, n.mateOf) : n.parentId && byId(n.parentId) ? kidsOf(nodes, n.parentId) : rootsOf(nodes)
    const other = sibs[sibs.findIndex((s) => s.id === id) + by]
    if (other) commit(nodes.map((x) => (x.id === id ? other : x.id === other.id ? n : x)))
  }
  const remove = (id: string) => {
    const gone = subtree(nodes, id), up = byId(id)?.parentId ?? byId(id)?.mateOf ?? null
    commit(nodes.filter((n) => !gone.has(n.id)).map((n) => ({ ...n, coParent: n.coParent && gone.has(n.coParent) ? null : n.coParent, also: n.also?.filter((a) => !gone.has(a)) })))
    setSel(null); setHover(null)
    toast(gone.size > 1 ? `Saíram ${gone.size} itens, com tudo que nascia deste. O desfazer traz de volta.` : up ? 'Item excluído. O desfazer traz de volta.' : 'Item excluído.')
  }

  /* ---------- busca ---------- */
  const found = useMemo(() => {
    const t = fold(q.trim())
    return t ? nodes.filter((n) => { const f = faces.get(n.id)!; return fold(`${f.title} ${n.tag ?? ''} ${f.text}`).includes(t) }).map((n) => n.id) : []
  }, [q, nodes, faces])
  const foundSet = useMemo(() => new Set(found), [found])
  const go = (i: number) => {
    if (!found.length) return
    const id = found[((i % found.length) + found.length) % found.length], up = ancestors(nodes, id)
    if (nodes.some((n) => up.has(n.id) && n.collapsed)) { const next = nodes.map((n) => (up.has(n.id) && n.collapsed ? { ...n, collapsed: false } : n)); setNodes(next); save({ nodes: next }) }
    setHit(i + 1); setSel(id)
  }

  const onKeys = useRef<(e: KeyboardEvent) => void>(() => {})
  useEffect(() => {
    onKeys.current = (e) => {
      const t = e.target as HTMLElement
      if (t.closest('input, textarea, select, [contenteditable]')) { if (e.key === 'Escape') t.blur(); return }
      const mod = e.ctrlKey || e.metaKey, key = e.key.toLowerCase()
      if (mod && key === 'z') { e.preventDefault(); if (e.shiftKey) doRedo(); else doUndo() }
      else if (mod && key === 'y') { e.preventDefault(); doRedo() }
      else if (mod || t.closest('button, a')) return
      else if (e.key === 'Escape') setSel(null)
      else if (sel && e.key === 'Tab') { e.preventDefault(); addChild(sel) }
      else if (sel && e.key === 'Enter') { e.preventDefault(); addSibling(sel) }
      else if (sel && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); remove(sel) }
    }
  })
  useEffect(() => { const k = (e: KeyboardEvent) => onKeys.current(e); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [])

  // passar o mouse (ou tocar) acende o caminho até a raiz e tudo que nasce dali
  const focus = drag ? null : hover ?? sel
  const lit = useMemo(() => (focus && nodes.some((n) => n.id === focus) ? new Set([...ancestors(nodes, focus), ...subtree(nodes, focus)]) : null), [focus, nodes])

  const setTree = (p: Partial<Pick<ContentTree, 'dir' | 'view'>>) => void repos.trees.update(tree.id, p, { silent: true })
  const selNode = byId(sel)
  const fullscreen = () => { const el = box.current?.parentElement; if (!document.fullscreenElement) void el?.requestFullscreen?.(); else void document.exitFullscreen() }

  return (
    <div className="av-wrap">
      <div className="av-head">
        <input className="av-name display" value={name} aria-label="Nome da árvore" placeholder="Nome da árvore" onChange={(e) => { setName(e.target.value); save({ name: e.target.value }) }} />
        <div className="seg" role="radiogroup" aria-label="Como mostrar">
          {([['cartoes', 'Cartões'], ['blocos', 'Blocos'], ['lista', 'Lista']] as const).map(([v, l]) => <button key={v} role="radio" aria-checked={mode === v} className={mode === v ? 'on' : ''} onClick={() => setTree({ view: v })}>{l}</button>)}
        </div>
        {!isList && <button className="chip" onClick={() => setTree({ dir: dir === 'v' ? 'h' : 'v' })}>{dir === 'v' ? 'Deitar a árvore' : 'Pôr de pé'}</button>}
        <button className="chip danger" onClick={() => { if (!confirmDel) { setConfirmDel(true); return } pending.current = null; void repos.trees.remove(tree.id) }} onBlur={() => setConfirmDel(false)}><IconTrash width={13} /> {confirmDel ? 'Excluir mesmo?' : 'Excluir árvore'}</button>
      </div>

      <div className={`av-stage ${isList ? 'list' : ''} ${drag ? 'dragging' : ''}`} ref={box} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        <div className="av-bar av-ui">
          <form className="av-search" onSubmit={(e) => { e.preventDefault(); go(hit) }}>
            <input type="search" value={q} onChange={(e) => { setQ(e.target.value); setHit(0) }} placeholder="Buscar…" aria-label="Buscar na árvore" />
            {q.trim() && <button type="submit" disabled={!found.length}>{found.length ? `${hit ? ((hit - 1) % found.length) + 1 : 0} de ${found.length} ›` : 'nada'}</button>}
          </form>
          <button className="chip" onClick={addRoot} title="Começar outro ramo do zero"><IconPlus width={14} /> Raiz</button>
          <button className="chip icon" onClick={doUndo} disabled={!undo.length} aria-label="Desfazer"><IconUndo width={14} /></button>
          <button className="chip icon" onClick={doRedo} disabled={!redo.length} aria-label="Refazer"><IconRedo width={14} /></button>
          {!isList && <>
            <button className="chip icon" onClick={() => zoomBy(1 / 1.2)} aria-label="Diminuir zoom">−</button>
            <button className="chip av-zoom" onClick={() => fit()} title="Ver a árvore inteira">{Math.round(view.k * 100)}%</button>
            <button className="chip icon" onClick={() => zoomBy(1.2)} aria-label="Aumentar zoom">+</button>
            <button className="chip icon" onClick={fullscreen} aria-label="Tela cheia"><IconFocus width={14} /></button>
          </>}
        </div>

        {isList ? (
          <ul className="av-list">{rootsOf(nodes).map((n) => <Linha key={n.id} n={n} nodes={nodes} faces={faces} sel={sel} found={foundSet} onSel={setSel} onToggle={(id) => patch(id, { collapsed: !byId(id)?.collapsed })} />)}</ul>
        ) : (
          <div className="av-world" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }}>
            <svg className="av-edges" width="1" height="1" aria-hidden="true">
              {layout.edges.map((e) => <path key={e.key} d={e.d} className={`${e.kind} ${lit ? (lit.has(e.from) && lit.has(e.to) ? 'lit' : 'dim') : ''}`} />)}
            </svg>
            {layout.items.map(({ node: n, x, y, w, h, kids }) => {
              const f = faces.get(n.id)!, moving = drag?.id === n.id
              const cls = ['av-node', mode, f.image && mode === 'cartoes' ? 'pic' : '', sel === n.id ? 'sel' : '', lit && !lit.has(n.id) ? 'dim' : '', foundSet.has(n.id) ? 'found' : '', drag?.over === n.id ? 'over' : '', moving ? 'moving' : ''].filter(Boolean).join(' ')
              return (
                <div key={n.id} data-node={n.id} className={cls} style={{ left: x + (moving ? drag.dx : 0), top: y + (moving ? drag.dy : 0), width: w, height: h, '--c': f.color } as React.CSSProperties}
                  onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(n.id)} onPointerLeave={() => setHover(null)}>
                  <div className="av-face">
                    {f.image && <img src={f.image} alt="" draggable={false} />}
                    <div className="av-cap">
                      <b>{f.title}</b>
                      {n.tag && <small>{n.tag}</small>}
                      {mode === 'cartoes' && f.text && <p>{f.text}</p>}
                    </div>
                  </div>
                  {mode === 'blocos' && f.text && <p className="av-tip">{f.text}</p>}
                  {kids > 0 && !moving && <button className={`av-fold ${dir}`} onClick={() => patch(n.id, { collapsed: !n.collapsed })} aria-label={n.collapsed ? `Abrir ramos de ${f.title}` : `Recolher ramos de ${f.title}`}>{n.collapsed ? subtree(nodes, n.id).size - 1 - matesOf(nodes, n.id).length : '−'}</button>}
                </div>
              )
            })}
          </div>
        )}

        {nodes.length === 0 && <div className="av-empty av-ui"><p className="display">A árvore está vazia</p><Pill size="small" variant="primary" onClick={addRoot}>Plantar a primeira raiz</Pill></div>}
        {!selNode && nodes.length > 0 && !isList && <p className="av-foot">Toque num item para editar e criar ramos. Com o mouse, arraste um item sobre outro para mudá-lo de lugar.</p>}

        {selNode && (
          <Painel
            key={selNode.id} node={selNode} nodes={nodes} faces={faces} def={def} sheets={sheets}
            onPatch={(p, g) => patch(selNode.id, p, g)} onClose={() => setSel(null)} onOpenRef={(r) => { flush(); onOpenRef(r) }}
            onChild={() => addChild(selNode.id)} onSibling={() => addSibling(selNode.id)} onMate={() => addMate(selNode.id)}
            onMove={(t) => moveUnder(selNode.id, t)} onShift={(d) => shift(selNode.id, d)} onRemove={() => remove(selNode.id)}
            onCreateSheet={async (type) => {
              const title = selNode.title.trim()
              const rec = type === 'char'
                ? await repos.characters.create(ownerId, { bookId, name: title, role: '', color: selNode.color ?? '#9b1c24', portrait: selNode.image ?? null, bio: selNode.text, order: Date.now() })
                : await repos.places.create(ownerId, { bookId, name: title, kind: '', description: selNode.text ?? '', image: selNode.image ?? null })
              // texto e imagem passam a morar na ficha
              patch(selNode.id, { ref: { type, id: rec.id }, text: '', image: null })
              toast('Ficha criada e ligada a este item.')
            }}
          />
        )}
      </div>
    </div>
  )
}

type Faces = Map<string, ReturnType<typeof faceOf>>
function Linha({ n, nodes, faces, sel, found, onSel, onToggle }: { n: TreeNode; nodes: TreeNode[]; faces: Faces; sel: string | null; found: Set<string>; onSel: (id: string) => void; onToggle: (id: string) => void }) {
  const kids = kidsOf(nodes, n.id), f = faces.get(n.id)!
  const label = (x: TreeNode) => <button className={`av-li ${sel === x.id ? 'sel' : ''} ${found.has(x.id) ? 'found' : ''}`} onClick={() => onSel(x.id)}><b>{faces.get(x.id)!.title}</b>{x.tag && <small>{x.tag}</small>}</button>
  return (
    <li>
      <div className="av-li-row">
        {kids.length > 0 ? <button className="av-li-fold" onClick={() => onToggle(n.id)} aria-expanded={!n.collapsed} aria-label={`Ramos de ${f.title}`}>{n.collapsed ? '+' : '−'}</button> : <i />}
        {label(n)}
        {matesOf(nodes, n.id).map((m) => <span key={m.id} className="av-li-mate">e {label(m)}</span>)}
      </div>
      {f.text && <p>{f.text}</p>}
      {kids.length > 0 && !n.collapsed && <ul>{kids.map((k) => <Linha key={k.id} n={k} nodes={nodes} faces={faces} sel={sel} found={found} onSel={onSel} onToggle={onToggle} />)}</ul>}
    </li>
  )
}
