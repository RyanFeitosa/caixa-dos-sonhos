import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { repos } from '../../../lib/repository'
import { uid, type WbEnd, type WbItem, type WbShape, type Whiteboard } from '../../../lib/db'
import { readImage, useToast } from '../../../components/ui'
import { IconArrowRight, IconCursor, IconFocus, IconImage, IconPlus, IconQuill, IconRedo, IconText, IconTrash, IconUndo, IconUser } from '../../../components/icons'
import { bounds, boxOf, center, lineGeo, linePath, near, smooth, strokeOf, touches, type Box, type Pt } from './geometria'
import { Item, Linha, cor, type RefInfo } from './itens'

type Tool = 'mover' | 'nota' | 'texto' | 'forma' | 'linha' | 'lapis' | 'borracha'
interface View { x: number; y: number; k: number }
type Corner = 'nw' | 'ne' | 'sw' | 'se'
type Gesture =
  | { t: 'pan'; sx: number; sy: number; v: View; tap: boolean }
  | { t: 'pinch'; d: number; c: Pt; v: View }
  | { t: 'move'; id: string; start: Pt; before: WbItem[]; ids: Set<string>; moved: boolean }
  | { t: 'resize'; id: string; corner: Corner; start: Pt; before: WbItem[]; moved: boolean }
  | { t: 'place'; start: Pt }
  | { t: 'marquee'; start: Pt; base: string[] }
  | { t: 'pen'; pts: Pt[] }
  | { t: 'erase'; before: WbItem[] }
  | { t: 'line'; a: WbEnd; from: Pt; sprout?: Pt; second: boolean }
  | { t: 'end'; id: string; which: 'a' | 'b'; before: WbItem[] }

const PAPEIS = ['#f6d98a', '#f5b5bd', '#bfe0b0', '#aed2f3', '#cfbcf2', '#f7c08e', '#f4ecdc']
const TINTAS = ['tinta', '#c9973a', '#d9465a', '#3f9e70', '#4c82d6', '#8f68d0', '#dd7d2b']
const FORMAS: { id: WbShape; label: string; d: string }[] = [
  { id: 'retangulo', label: 'Retângulo', d: 'M3 5h18v14H3z' },
  { id: 'arredondado', label: 'Arredondado', d: 'M8 5h8a5 5 0 0 1 5 5v4a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5v-4a5 5 0 0 1 5-5z' },
  { id: 'elipse', label: 'Elipse', d: 'M12 5c5 0 9 3.1 9 7s-4 7-9 7-9-3.1-9-7 4-7 9-7z' },
  { id: 'triangulo', label: 'Triângulo', d: 'M12 4l9 16H3z' },
  { id: 'losango', label: 'Losango', d: 'M12 3l9 9-9 9-9-9z' },
]
const TOKEN = 'caixa-dos-sonhos:itens-do-quadro'
/** Itens copiados: vale entre quadros, enquanto o app está aberto. */
let clip: WbItem[] = []

const Ico = ({ d }: { d: string }) => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
const D_NOTA = 'M4 4h16v10l-6 6H4zM20 14h-6v6'
const D_BORRACHA = 'M8.5 19 3.6 14a2 2 0 0 1 0-2.800l7.600-7.600a2 2 0 0 1 2.800 0l5.400 5.400a2 2 0 0 1 0 2.800L12 19zM8 8l8.500 8.500M6 19h14'
const zoomed = (v: View, k: number, c: Pt): View => { const nk = Math.min(3, Math.max(0.15, k)); return { k: nk, x: c.x - ((c.x - v.x) / v.k) * nk, y: c.y - ((c.y - v.y) / v.k) * nk } }
const conectavel = (i?: WbItem) => !!i && i.type !== 'linha' && i.type !== 'traco'

export function Tela({ board, refs, refMap, onOpenRef, head }: { board: Whiteboard; refs: RefInfo[]; refMap: Map<string, RefInfo>; onOpenRef: (r: NonNullable<WbItem['ref']>) => void; head: ReactNode }) {
  const toast = useToast()
  const VIEW = `cds:branco-view:${board.id}`
  const [items, setItems] = useState<WbItem[]>(board.items)
  const cur = useRef(items)
  const [semVista] = useState(() => { try { return !localStorage.getItem(VIEW) } catch { return true } })
  const [view, setView] = useState<View>(() => { try { return JSON.parse(localStorage.getItem(VIEW) || '') as View } catch { return { x: 60, y: 90, k: 1 } } })
  const [tool, setTool] = useState<Tool>('mover')
  const [shape, setShape] = useState<WbShape>('retangulo')
  const [sel, setSel] = useState<string[]>([])
  const [editing, setEditing] = useState<string | null>(null)
  const [pop, setPop] = useState<'forma' | 'ficha' | null>(null)
  const [busca, setBusca] = useState('')
  const [ghost, setGhost] = useState<{ kind: 'box' | 'marquee'; box: Box } | { kind: 'pen'; pts: Pt[] } | { kind: 'line'; item: WbItem } | null>(null)
  const [alvo, setAlvo] = useState<string | null>(null)
  const [pend, setPend] = useState<WbEnd | null>(null)
  const [hist, setHist] = useState<{ u: WbItem[][]; r: WbItem[][] }>({ u: [], r: [] })
  const box = useRef<HTMLDivElement>(null)
  const wrap = useRef<HTMLDivElement>(null)
  const pointers = useRef(new Map<number, Pt>())
  const g = useRef<Gesture | null>(null)
  const lastTap = useRef({ id: '', t: 0, x: 0, y: 0 })
  const space = useRef(false)
  const edit = useRef<{ id: string; before: WbItem[] } | null>(null)
  const last = useRef({ nota: PAPEIS[0], tinta: 'tinta' })

  /* ---------- gravação ---------- */
  const dirty = useRef(false)
  const timer = useRef(0)
  const flush = useCallback(() => {
    window.clearTimeout(timer.current)
    if (!dirty.current) return
    dirty.current = false
    void repos.whiteboards.update(board.id, { items: cur.current }, { silent: true })
  }, [board.id])
  const put = useCallback((next: WbItem[], save = true) => {
    cur.current = next
    setItems(next)
    if (!save) return
    dirty.current = true
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(flush, 400)
  }, [flush])
  const remember = useCallback((before: WbItem[]) => setHist((h) => ({ u: [...h.u.slice(-59), before], r: [] })), [])
  const commit = useCallback((next: WbItem[], before = cur.current) => { remember(before); put(next) }, [put, remember])

  useEffect(() => {
    const hide = () => { if (document.visibilityState === 'hidden') flush() }
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', hide)
    return () => { window.removeEventListener('pagehide', flush); document.removeEventListener('visibilitychange', hide); flush() }
  }, [flush])
  useEffect(() => { try { localStorage.setItem(VIEW, JSON.stringify(view)) } catch { /* */ } }, [view, VIEW])

  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items])

  /* ---------- texto ---------- */
  const finishEdit = useCallback(() => {
    const e = edit.current
    if (!e) return
    edit.current = null
    setEditing(null)
    const now = cur.current.find((i) => i.id === e.id), old = e.before.find((i) => i.id === e.id)
    if (now?.type === 'texto' && !now.text?.trim()) {
      put(cur.current.filter((i) => i.id !== e.id && i.a?.id !== e.id && i.b?.id !== e.id)); setSel([])
      if (old?.text) remember(e.before)
      else setHist((h) => ({ ...h, u: h.u.slice(0, -1) })) // texto vazio nunca chegou a existir
    } else if (now && (now.text ?? '') !== (old?.text ?? '')) remember(e.before)
  }, [put, remember])
  const startEdit = (id: string) => {
    finishEdit()
    const it = cur.current.find((i) => i.id === id)
    if (!it || it.type === 'imagem' || it.type === 'traco' || it.type === 'ficha') return
    edit.current = { id, before: cur.current }
    setSel([id]); setEditing(id)
    // com o quadro muito afastado não dá para ler o que se escreve: aproxima do item
    if (view.k < 0.55) {
      const r = box.current!.getBoundingClientRect(), b = bounds(it, new Map(cur.current.map((i) => [i.id, i]))), c = center(b), k = 0.95
      setView({ k, x: r.width / 2 - c.x * k, y: r.height * 0.36 - c.y * k })
    }
  }
  const cb = useMemo(() => ({
    onText: (id: string, text: string) => put(cur.current.map((i) => (i.id === id ? { ...i, text } : i))),
    onFit: (id: string, h: number) => put(cur.current.map((i) => (i.id === id ? { ...i, h } : i))),
    onDone: finishEdit,
  }), [put, finishEdit])

  /* ---------- coordenadas ---------- */
  const local = (e: { clientX: number; clientY: number }): Pt => { const r = box.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top } }
  const world = (e: { clientX: number; clientY: number }): Pt => { const p = local(e); return { x: (p.x - view.x) / view.k, y: (p.y - view.y) / view.k } }
  const middle = (): Pt => { const r = box.current!.getBoundingClientRect(); return { x: (r.width / 2 - view.x) / view.k, y: (r.height / 2 - view.y) / view.k } }
  /** Item sob o cursor. Forma sem preenchimento só ganha se não houver nada dentro dela ali. */
  const hit = (e: { clientX: number; clientY: number }, only?: (i?: WbItem) => boolean): string | null => {
    let hollow: string | null = null
    for (const el of document.elementsFromPoint(e.clientX, e.clientY)) {
      const n = el.closest<HTMLElement>('[data-id]')
      const id = n?.getAttribute('data-id')
      if (!n || !id || !box.current?.contains(n) || (only && !only(byId.get(id)))) continue
      if (n.hasAttribute('data-vazada')) hollow ??= id
      else return id
    }
    return hollow
  }

  /* ---------- criar ---------- */
  const add = (it: Omit<WbItem, 'id'>) => {
    const n: WbItem = { ...it, id: uid() }
    // forma desenhada em volta de outros itens entra por trás deles
    const wraps = n.type === 'forma' && cur.current.some((i) => { const b = bounds(i, byId); return b.x >= n.x && b.y >= n.y && b.x + b.w <= n.x + n.w && b.y + b.h <= n.y + n.h })
    commit(wraps ? [n, ...cur.current] : [...cur.current, n])
    setSel([n.id])
    return n
  }
  const nota = (c: Pt): Omit<WbItem, 'id'> => ({ type: 'nota', x: Math.round(c.x - 90), y: Math.round(c.y - 80), w: 180, h: 160, text: '', color: last.current.nota, size: 17 })
  const novaLinha = (a: WbEnd, b: WbEnd): WbItem => ({ id: uid(), type: 'linha', x: 0, y: 0, w: 0, h: 0, a, b, arrow: 'fim', color: last.current.tinta })
  /** Cria uma nota já ligada ao item de origem (mapa mental). */
  const sprout = (from: string, at: Pt) => {
    const n: WbItem = { ...nota(at), id: uid() }
    const src = byId.get(from)
    if (src?.type === 'nota') n.color = src.color
    commit([...cur.current, n, novaLinha({ id: from, x: 0, y: 0 }, { id: n.id, x: at.x, y: at.y })])
    startEdit(n.id)
  }
  const addFicha = (r: RefInfo) => {
    const c = middle(), h = r.image ? 230 : 96
    const n = cur.current.filter((i) => i.type === 'ficha').length % 6
    add({ type: 'ficha', x: Math.round(c.x - 95 + n * 26), y: Math.round(c.y - h / 2 + n * 26), w: 190, h, ref: { table: r.table, id: r.id } })
    setPop(null); setTool('mover')
  }
  const addImage = async (f?: File | null) => {
    if (!f) return
    try {
      const src = await readImage(f, 1000)
      const im = new Image(); im.src = src; await im.decode()
      const w = Math.min(280, im.width), h = Math.round((w * im.height) / im.width), c = middle()
      add({ type: 'imagem', x: Math.round(c.x - w / 2), y: Math.round(c.y - h / 2), w, h, image: src })
      setTool('mover')
    } catch { toast('Não deu para abrir essa imagem.') }
  }

  /* ---------- gestos ---------- */
  const pinch = () => {
    const [a, b] = [...pointers.current.values()]
    return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, c: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }
  }
  const clear = () => { setGhost(null); setAlvo(null) }

  const onDown = (e: React.PointerEvent) => {
    const t = e.target as HTMLElement
    if (t.closest('.qb-ui, textarea, input') || e.button === 2) return
    finishEdit()
    ;(document.activeElement as HTMLElement | null)?.blur?.()
    setPop(null)
    box.current!.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, local(e))
    const p = world(e), l = local(e)
    if (pointers.current.size === 2) {
      const old = g.current
      if (old && 'before' in old) put(old.before)
      clear(); setPend(null)
      g.current = { t: 'pinch', ...pinch(), v: view }
      return
    }
    if (pointers.current.size > 2) return
    const pan = (tap: boolean) => { g.current = { t: 'pan', sx: l.x, sy: l.y, v: view, tap } }
    if (e.button === 1 || space.current) { e.preventDefault(); return pan(false) }

    const handle = t.closest<HTMLElement>('[data-alca]')?.dataset.alca
    const one = sel.length === 1 ? byId.get(sel[0]) : undefined
    if (handle && one) {
      const [kind, arg] = handle.split(':')
      if (kind === 'canto') g.current = { t: 'resize', id: one.id, corner: arg as Corner, start: p, before: cur.current, moved: false }
      else if (kind === 'ponta') g.current = { t: 'end', id: one.id, which: arg as 'a' | 'b', before: cur.current }
      else { const [dx, dy] = arg.split(',').map(Number), c = center(one); g.current = { t: 'line', a: { id: one.id, x: c.x, y: c.y }, from: p, second: false, sprout: { x: c.x + dx * (one.w / 2 + 190), y: c.y + dy * (one.h / 2 + 170) } } }
      return
    }

    if (tool === 'nota' || tool === 'texto' || tool === 'forma') { g.current = { t: 'place', start: p }; return }
    if (tool === 'lapis') { g.current = { t: 'pen', pts: [p] }; setGhost({ kind: 'pen', pts: [p] }); return }
    if (tool === 'borracha') { g.current = { t: 'erase', before: cur.current }; erase(p); return }
    if (tool === 'linha') {
      const id = hit(e, conectavel)
      g.current = pend ? { t: 'line', a: pend, from: p, second: true } : { t: 'line', a: id ? { id, x: p.x, y: p.y } : { x: p.x, y: p.y }, from: p, second: false }
      return
    }

    const id = hit(e)
    if (!id) {
      if (e.shiftKey) g.current = { t: 'marquee', start: p, base: sel }
      else pan(true)
      return
    }
    let ids = sel
    if (e.shiftKey) { ids = sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]; setSel(ids) }
    else if (!sel.includes(id)) { ids = [id]; setSel(ids) }
    g.current = { t: 'move', id, start: p, before: cur.current, ids: new Set(ids), moved: false }
  }

  const erase = (p: Pt) => {
    const m = new Map(cur.current.map((i) => [i.id, i]))
    const next = cur.current.filter((i) => !near(i, p, 12 / view.k, m))
    if (next.length !== cur.current.length) put(next)
  }

  const onMove = (e: React.PointerEvent) => {
    const s = g.current
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, local(e))
    if (!s) { if (tool === 'linha') setAlvo(hit(e, conectavel)); return }
    const p = world(e), l = local(e)
    switch (s.t) {
      case 'pan':
        if (Math.hypot(l.x - s.sx, l.y - s.sy) > 4) s.tap = false
        setView({ ...s.v, x: s.v.x + l.x - s.sx, y: s.v.y + l.y - s.sy })
        break
      case 'pinch': {
        if (pointers.current.size < 2) return
        const n = pinch(), z = zoomed(s.v, s.v.k * (n.d / s.d), s.c)
        setView({ ...z, x: z.x + n.c.x - s.c.x, y: z.y + n.c.y - s.c.y })
        break
      }
      case 'move': {
        const dx = p.x - s.start.x, dy = p.y - s.start.y
        if (!s.moved && Math.hypot(dx, dy) * view.k < 4) return
        s.moved = true
        const free = (q?: WbEnd) => (q && !q.id ? { x: q.x + dx, y: q.y + dy } : q)
        put(s.before.map((i) => (!s.ids.has(i.id) ? i : i.type === 'linha' ? { ...i, a: free(i.a), b: free(i.b) } : { ...i, x: Math.round(i.x + dx), y: Math.round(i.y + dy) })), false)
        break
      }
      case 'resize': {
        s.moved = true
        put(s.before.map((i) => {
          if (i.id !== s.id) return i
          const west = s.corner.endsWith('w'), north = s.corner.startsWith('n')
          const min = i.type === 'traco' ? 8 : 48
          let w = Math.max(min, i.w + (west ? s.start.x - p.x : p.x - s.start.x))
          let h = i.type === 'texto' ? i.h : Math.max(i.type === 'traco' ? 8 : 40, i.h + (north ? s.start.y - p.y : p.y - s.start.y))
          if (i.type === 'imagem' || e.shiftKey) { const k = Math.max(w / i.w, h / i.h); w = i.w * k; h = i.h * k }
          return { ...i, w: Math.round(w), h: Math.round(h), x: Math.round(west ? i.x + i.w - w : i.x), y: Math.round(north && i.type !== 'texto' ? i.y + i.h - h : i.y) }
        }), false)
        break
      }
      case 'place': setGhost({ kind: 'box', box: boxOf(s.start, p) }); break
      case 'marquee': {
        const b = boxOf(s.start, p)
        setGhost({ kind: 'marquee', box: b })
        setSel([...new Set([...s.base, ...cur.current.filter((i) => touches(bounds(i, byId), b)).map((i) => i.id)])])
        break
      }
      case 'pen': {
        const q = s.pts[s.pts.length - 1]
        if (Math.hypot(p.x - q.x, p.y - q.y) * view.k < 3) return
        s.pts.push(p); setGhost({ kind: 'pen', pts: [...s.pts] })
        break
      }
      case 'erase': erase(p); break
      case 'line': {
        const id = hit(e, (i) => conectavel(i) && i!.id !== s.a.id)
        setAlvo(id)
        setGhost({ kind: 'line', item: { ...novaLinha(s.a, id ? { id, ...p } : p), id: 'fantasma' } })
        break
      }
      case 'end': {
        const ln = s.before.find((i) => i.id === s.id)!, other = s.which === 'a' ? ln.b : ln.a
        const id = hit(e, (i) => conectavel(i) && i!.id !== other?.id)
        setAlvo(id)
        put(s.before.map((i) => (i.id === s.id ? { ...i, [s.which]: id ? { id, ...p } : p } : i)), false)
      }
    }
  }

  const onUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId)
    const s = g.current
    if (!s) return
    if (s.t === 'pinch') { if (!pointers.current.size) g.current = null; return }
    g.current = null
    clear()
    const p = world(e), l = local(e)
    const twice = (id: string) => {
      const o = lastTap.current, now = performance.now()
      const ok = o.id === id && now - o.t < 380 && Math.hypot(o.x - l.x, o.y - l.y) < 24
      lastTap.current = ok ? { id: '', t: 0, x: 0, y: 0 } : { id, t: now, x: l.x, y: l.y }
      return ok
    }
    switch (s.t) {
      case 'pan':
        if (!s.tap) return
        setSel([])
        if (e.type !== 'pointercancel' && twice('fundo')) startEdit(add(nota(p)).id)
        break
      case 'move':
        if (s.moved) { remember(s.before); put(cur.current); return }
        if (e.type === 'pointercancel' || e.shiftKey) return
        if (!twice(s.id)) { setSel([s.id]); return }
        { const it = byId.get(s.id); if (it?.type === 'ficha' && it.ref && refMap.has(`${it.ref.table}:${it.ref.id}`)) { flush(); onOpenRef(it.ref) } else startEdit(s.id) }
        break
      case 'resize': if (s.moved) { remember(s.before); put(cur.current) } break
      case 'end': if (cur.current !== s.before) { remember(s.before); put(cur.current) } break
      case 'erase': if (cur.current !== s.before) remember(s.before); break
      case 'pen': add({ type: 'traco', ...strokeOf(s.pts), color: last.current.tinta, size: 3 }); setSel([]); break
      case 'place': {
        const b = boxOf(s.start, p), big = b.w * view.k > 14 && b.h * view.k > 14
        if (tool === 'texto') startEdit(add({ type: 'texto', x: Math.round(b.x), y: Math.round(big ? b.y : b.y - 16), w: big ? Math.max(80, Math.round(b.w)) : 260, h: 32, text: '', color: last.current.tinta, size: 22 }).id)
        else if (tool === 'nota') startEdit(add({ ...nota(p), ...(big ? { x: Math.round(b.x), y: Math.round(b.y), w: Math.max(90, Math.round(b.w)), h: Math.max(60, Math.round(b.h)) } : {}) }).id)
        else add({ type: 'forma', shape, color: last.current.tinta, size: 17, text: '', ...(big ? { x: Math.round(b.x), y: Math.round(b.y), w: Math.max(48, Math.round(b.w)), h: Math.max(40, Math.round(b.h)) } : { x: Math.round(p.x - 100), y: Math.round(p.y - 70), w: 200, h: 140 }) })
        setTool('mover')
        break
      }
      case 'line': {
        const drag = Math.hypot(p.x - s.from.x, p.y - s.from.y) * view.k > 10
        if (s.sprout && !drag) { sprout(s.a.id!, s.sprout); return }
        // toque simples: marca o início e espera o segundo toque
        if (!drag && !s.second) { setPend(s.a); return }
        const id = hit(e, (i) => conectavel(i) && i!.id !== s.a.id)
        setPend(null)
        if (s.sprout && !id) { sprout(s.a.id!, p); return }
        const ln = novaLinha(s.a, id ? { id, ...p } : p)
        commit([...cur.current, ln]); setSel([ln.id]); setTool('mover')
      }
    }
  }

  useEffect(() => {
    const el = box.current!
    const wheel = (e: WheelEvent) => {
      if ((e.target as HTMLElement).closest('.qb-menu')) return
      e.preventDefault()
      const r = el.getBoundingClientRect(), c = { x: e.clientX - r.left, y: e.clientY - r.top }
      setView((v) => zoomed(v, v.k * Math.exp(-e.deltaY * 0.0015), c))
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [])

  /* ---------- ações ---------- */
  const chosen = items.filter((i) => sel.includes(i.id))
  const patch = (p: Partial<WbItem>) => commit(cur.current.map((i) => (sel.includes(i.id) ? { ...i, ...p } : i)))
  const removeSel = () => {
    if (!sel.length) return
    finishEdit()
    const s = new Set(sel)
    commit(cur.current.filter((i) => !s.has(i.id) && !(i.a?.id && s.has(i.a.id)) && !(i.b?.id && s.has(i.b.id))))
    setSel([])
  }
  /** Copia itens com ids novos. Linhas presas a algo que ficou de fora viram pontas soltas. */
  const insert = (list: WbItem[], d: number) => {
    const ids = new Map(list.map((i) => [i.id, uid()]))
    const end = (q?: WbEnd) => q && (q.id && ids.has(q.id) ? { ...q, id: ids.get(q.id) } : { x: q.x + d, y: q.y + d })
    const copy = list.map((i) => ({ ...i, id: ids.get(i.id)!, x: i.x + d, y: i.y + d, a: end(i.a), b: end(i.b) }))
    commit([...cur.current, ...copy]); setSel(copy.map((i) => i.id))
  }
  const detached = () => chosen.map((i) => { if (i.type !== 'linha') return i; const n = lineGeo(i, byId); return { ...i, a: { ...i.a!, x: n.x1, y: n.y1 }, b: { ...i.b!, x: n.x2, y: n.y2 } } })
  const order = (front: boolean) => { const inn = cur.current.filter((i) => sel.includes(i.id)), out = cur.current.filter((i) => !sel.includes(i.id)); commit(front ? [...out, ...inn] : [...inn, ...out]) }
  const step = (dir: 'u' | 'r') => {
    finishEdit()
    const to = hist[dir].at(-1)
    if (!to) return
    const now = cur.current
    setHist((h) => (dir === 'u' ? { u: h.u.slice(0, -1), r: [...h.r, now] } : { u: [...h.u, now], r: h.r.slice(0, -1) }))
    put(to); setSel([])
  }
  const fit = () => {
    if (!items.length || !box.current) return
    const bs = items.map((i) => bounds(i, byId)), r = box.current.getBoundingClientRect()
    const x0 = Math.min(...bs.map((b) => b.x)), y0 = Math.min(...bs.map((b) => b.y)), x1 = Math.max(...bs.map((b) => b.x + b.w)), y1 = Math.max(...bs.map((b) => b.y + b.h))
    const aw = r.width - 60, ah = r.height - 180
    const k = Math.min(1.25, Math.max(0.15, Math.min(aw / (x1 - x0 || 1), ah / (y1 - y0 || 1))))
    setView({ k, x: 30 + (aw - (x1 - x0) * k) / 2 - x0 * k, y: 70 + (ah - (y1 - y0) * k) / 2 - y0 * k })
  }
  // primeira visita a este quadro no aparelho: abre mostrando tudo
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (semVista) fit() }, [])
  const zoomBy = (f: number) => { const r = box.current!.getBoundingClientRect(); setView((v) => zoomed(v, v.k * f, { x: r.width / 2, y: r.height / 2 })) }
  const choose = (t: Tool) => { finishEdit(); setTool(t); setPop(null); setPend(null); setAlvo(null); if (t !== 'mover') setSel([]) }

  useEffect(() => {
    const typing = (e: Event) => !!(e.target as HTMLElement | null)?.closest?.('input, textarea, select, [contenteditable]') || box.current?.offsetParent === null || getComputedStyle(box.current!).visibility === 'hidden'
    const down = (e: KeyboardEvent) => {
      if (typing(e)) return
      const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase()
      const go = (f: () => void) => { e.preventDefault(); f() }
      if (mod) {
        if (k === 'z') go(() => step(e.shiftKey ? 'r' : 'u'))
        else if (k === 'y') go(() => step('r'))
        else if (k === 'd' && sel.length) go(() => insert(detached(), 24))
        else if (k === 'a') go(() => setSel(cur.current.map((i) => i.id)))
        return
      }
      if (e.altKey) return
      const onButton = !!(e.target as HTMLElement).closest('button, a')
      if (k === ' ' && !onButton) go(() => { space.current = true; box.current?.classList.add('mao') })
      else if (k === 'delete' || k === 'backspace') { if (sel.length) go(removeSel) }
      else if (k === 'escape') { setSel([]); setPop(null); setPend(null); setTool('mover') }
      else if (k === 'enter' && sel.length === 1 && !onButton) go(() => startEdit(sel[0]))
      else if (k.startsWith('arrow') && sel.length) go(() => {
        const n = e.shiftKey ? 20 : 4, dx = k === 'arrowleft' ? -n : k === 'arrowright' ? n : 0, dy = k === 'arrowup' ? -n : k === 'arrowdown' ? n : 0
        commit(cur.current.map((i) => (sel.includes(i.id) && i.type !== 'linha' ? { ...i, x: i.x + dx, y: i.y + dy } : i)))
      })
      else { const t = ({ v: 'mover', n: 'nota', t: 'texto', f: 'forma', l: 'linha', p: 'lapis', e: 'borracha' } as Record<string, Tool>)[k]; if (t) go(() => choose(t)) }
    }
    const up = (e: KeyboardEvent) => { if (e.key === ' ') { space.current = false; box.current?.classList.remove('mao') } }
    const copy = (e: ClipboardEvent) => { if (typing(e) || !sel.length) return; e.preventDefault(); clip = detached(); e.clipboardData?.setData('text/plain', TOKEN); if (e.type === 'cut') removeSel() }
    const paste = (e: ClipboardEvent) => {
      if (typing(e)) return
      const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith('image/')), txt = e.clipboardData?.getData('text/plain').trim()
      if (f) void addImage(f)
      else if (txt === TOKEN) { if (clip.length) insert(clip, 30) }
      else if (txt) add({ ...nota(middle()), text: txt.slice(0, 4000) })
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', down); window.addEventListener('keyup', up)
    document.addEventListener('copy', copy); document.addEventListener('cut', copy); document.addEventListener('paste', paste)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); document.removeEventListener('copy', copy); document.removeEventListener('cut', copy); document.removeEventListener('paste', paste) }
  })

  /* ---------- desenho ---------- */
  const one = chosen.length === 1 ? chosen[0] : undefined
  const every = (...t: WbItem['type'][]) => chosen.length > 0 && chosen.every((i) => t.includes(i.type))
  const cores = every('nota') ? PAPEIS : every('texto', 'forma', 'traco', 'linha') ? TINTAS : null
  const paint = (c: string) => { if (cores === PAPEIS) last.current.nota = c; else last.current.tinta = c; patch({ color: c }) }
  const u = 1 / view.k
  const g1 = one?.type === 'linha' ? lineGeo(one, byId) : null
  const found = refs.filter((r) => `${r.title} ${r.kind}`.toLocaleLowerCase('pt').includes(busca.trim().toLocaleLowerCase('pt')))
  const TB = (t: Tool, label: string, icon: ReactNode, key: string) => <button className={`qb-b ${tool === t ? 'on' : ''}`} aria-pressed={tool === t} aria-label={label} title={`${label} (${key})`} onClick={() => choose(t)}>{icon}</button>
  const passo = 26 * view.k * (view.k < 0.5 ? 3 : 1)
  const dica = tool === 'linha' ? (pend ? 'Agora toque onde a linha termina.' : 'Arraste de um item até outro, ou toque nos dois.')
    : tool === 'borracha' ? 'Passe por cima dos traços e linhas para apagar.'
    : tool === 'nota' || tool === 'texto' || tool === 'forma' ? 'Toque no quadro para colocar, ou arraste para escolher o tamanho.' : null

  return (
    <div className="qb-wrap" ref={wrap}>
      <div
        className={`qb qb-tool-${tool}`} ref={box}
        style={{ backgroundPosition: `${view.x}px ${view.y}px`, backgroundSize: `${passo}px ${passo}px` }}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
        onMouseDown={(e) => { if (!(e.target as HTMLElement).closest('.qb-ui, textarea, input')) e.preventDefault() }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); void addImage([...e.dataTransfer.files].find((f) => f.type.startsWith('image/'))) }}
      >
        <div className="qb-mundo" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }}>
          {items.map((i) => i.type === 'linha'
            ? <Linha key={i.id} it={i} sel={sel.includes(i.id)} editing={editing === i.id} cb={cb} {...lineGeo(i, byId)} />
            : <Item key={i.id} it={i} sel={sel.includes(i.id)} alvo={alvo === i.id || pend?.id === i.id} editing={editing === i.id} info={i.ref && refMap.get(`${i.ref.table}:${i.ref.id}`)} cb={cb} />)}

          {ghost && ghost.kind !== 'line' && ghost.kind !== 'pen' && <div className={`qb-fantasma ${ghost.kind}`} style={{ left: ghost.box.x, top: ghost.box.y, width: ghost.box.w, height: ghost.box.h, borderWidth: 1.5 * u }} />}
          {ghost && (ghost.kind === 'line' || ghost.kind === 'pen') && (
            <svg className="qb-solto" width="1" height="1">
              <path d={ghost.kind === 'pen' ? smooth(ghost.pts) : linePath(lineGeo(ghost.item, byId))} fill="none" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" stroke={ghost.kind === 'pen' ? cor(last.current.tinta) : 'var(--gold)'} strokeDasharray={ghost.kind === 'pen' ? undefined : '8 7'} />
            </svg>
          )}

          {one && g1 && !editing && ([['a', g1.x1, g1.y1], ['b', g1.x2, g1.y2]] as const).map(([w, x, y]) => <i key={w} data-alca={`ponta:${w}`} className="qb-alca" style={{ left: x, top: y, transform: `translate(-50%, -50%) scale(${u})` }} />)}
          {one && !g1 && (
            <div className="qb-moldura" style={{ left: one.x, top: one.y, width: one.w, height: one.h, borderWidth: 1.5 * u }}>
              {(['nw', 'ne', 'sw', 'se'] as const).map((c) => <i key={c} data-alca={`canto:${c}`} className={`qb-alca c-${c}`} style={{ left: c.endsWith('w') ? 0 : '100%', top: c.startsWith('n') ? 0 : '100%', transform: `translate(-50%, -50%) scale(${u})` }} />)}
              {conectavel(one) && !editing && ([['0,-1', '50%', `${-26 * u}px`], ['1,0', `calc(100% + ${26 * u}px)`, '50%'], ['0,1', '50%', `calc(100% + ${26 * u}px)`], ['-1,0', `${-26 * u}px`, '50%']]).map(([d, x, y]) => (
                <i key={d} data-alca={`broto:${d}`} className="qb-broto" title="Arraste para ligar a outro item, ou clique para criar uma nota ligada" style={{ left: x, top: y, transform: `translate(-50%, -50%) scale(${u})` }}>+</i>
              ))}
            </div>
          )}
        </div>

        {items.length === 0 && tool === 'mover' && <div className="qb-vazio"><p className="display">Sua tela em branco</p><p>Dois toques no quadro criam uma nota adesiva.<br />Use a barra de baixo para formas, setas, texto, fichas e imagens.</p></div>}

        <div className="qb-topo qb-ui">
          {head}
          <div className="qb-grupo">
            <button className="qb-b" disabled={!hist.u.length} onClick={() => step('u')} aria-label="Desfazer" title="Desfazer (Ctrl+Z)"><IconUndo width={18} /></button>
            <button className="qb-b" disabled={!hist.r.length} onClick={() => step('r')} aria-label="Refazer" title="Refazer (Ctrl+Y)"><IconRedo width={18} /></button>
            <span className="qb-sep" />
            <button className="qb-b qb-some" onClick={() => zoomBy(1 / 1.25)} aria-label="Afastar">−</button>
            <button className="qb-b qb-zoom" onClick={fit} title="Ver tudo">{Math.round(view.k * 100)}%</button>
            <button className="qb-b qb-some" onClick={() => zoomBy(1.25)} aria-label="Aproximar">+</button>
            <button className="qb-b" onClick={() => (document.fullscreenElement ? void document.exitFullscreen() : void wrap.current?.requestFullscreen?.())} aria-label="Tela cheia" title="Tela cheia"><IconFocus width={18} /></button>
          </div>
        </div>

        <div className="qb-base qb-ui">
          {chosen.length > 0 && (
            <div className="qb-grupo qb-contexto">
              {chosen.length > 1 && <small>{chosen.length} itens</small>}
              {cores?.map((c) => <button key={c} className={`qb-cor ${chosen.every((i) => (i.color ?? 'tinta') === c) ? 'on' : ''}`} style={{ background: cor(c) }} aria-label={c === 'tinta' ? 'Cor da tinta' : `Cor ${c}`} onClick={() => paint(c)} />)}
              {cores && <span className="qb-sep" />}
              {every('nota', 'texto', 'forma') && ([['A−', 1 / 1.2, 'Diminuir letra'], ['A+', 1.2, 'Aumentar letra']] as const).map(([t, f, label]) => (
                <button key={t} className="qb-b" aria-label={label} title={label} onClick={() => commit(cur.current.map((i) => (sel.includes(i.id) ? { ...i, size: Math.round(Math.min(96, Math.max(11, (i.size ?? 17) * f))) } : i)))}>{t}</button>
              ))}
              {every('forma') && <button className={`qb-b txt ${chosen.every((i) => i.filled) ? 'on' : ''}`} onClick={() => patch({ filled: !chosen.every((i) => i.filled) })}>Preencher</button>}
              {every('linha') && <>
                <button className="qb-b" aria-label="Pontas da linha" title="Pontas: uma seta, duas setas ou nenhuma" onClick={() => patch({ arrow: ({ fim: 'ambos', ambos: 'nenhuma', nenhuma: 'fim' } as const)[chosen[0].arrow ?? 'fim'] })}>{({ fim: '→', ambos: '↔', nenhuma: '—' })[chosen[0].arrow ?? 'fim']}</button>
                <button className={`qb-b txt ${chosen.every((i) => i.curved) ? 'on' : ''}`} onClick={() => patch({ curved: !chosen.every((i) => i.curved) })}>Curva</button>
              </>}
              {every('linha', 'forma') && <button className={`qb-b txt ${chosen.every((i) => i.dashed) ? 'on' : ''}`} onClick={() => patch({ dashed: !chosen.every((i) => i.dashed) })}>Tracejado</button>}
              {one && ['nota', 'texto', 'forma', 'linha'].includes(one.type) && <button className="qb-b txt" onClick={() => startEdit(one.id)}>{one.type === 'linha' ? 'Rótulo' : 'Escrever'}</button>}
              {one?.ref && refMap.has(`${one.ref.table}:${one.ref.id}`) && <button className="qb-b txt" onClick={() => { flush(); onOpenRef(one.ref!) }}>Abrir ficha</button>}
              <button className="qb-b" aria-label="Trazer para a frente" title="Trazer para a frente" onClick={() => order(true)}><Ico d="M8 8h12v12H8zM4 16V4h12" /></button>
              <button className="qb-b" aria-label="Mandar para trás" title="Mandar para trás" onClick={() => order(false)}><Ico d="M4 4h12v12H4zM20 8v12H8" /></button>
              <button className="qb-b txt" onClick={() => insert(detached(), 24)} title="Duplicar (Ctrl+D)">Duplicar</button>
              <button className="qb-b perigo" onClick={removeSel} aria-label="Excluir" title="Excluir (Delete)"><IconTrash width={18} /></button>
            </div>
          )}
          {dica && <p className="qb-dica" role="status">{dica}</p>}
          {pop === 'forma' && <div className="qb-grupo">{FORMAS.map((f) => <button key={f.id} className={`qb-b ${shape === f.id && tool === 'forma' ? 'on' : ''}`} title={f.label} aria-label={f.label} onClick={() => { setShape(f.id); choose('forma') }}><Ico d={f.d} /></button>)}</div>}
          {pop === 'ficha' && (
            <div className="qb-menu qb-fichas">
              <input className="input" autoFocus value={busca} placeholder="Buscar no Universo" aria-label="Buscar ficha" onChange={(e) => setBusca(e.target.value)} />
              <div>
                {found.map((r) => <button key={r.key} onClick={() => addFicha(r)}><i style={{ background: r.image ? `center/cover url("${r.image}")` : r.color }} /><span>{r.title}</span><small>{r.kind}</small></button>)}
                {!found.length && <p className="faint">{refs.length ? 'Nenhuma ficha com esse nome.' : 'O Universo deste livro ainda não tem fichas.'}</p>}
              </div>
            </div>
          )}
          <div className="qb-grupo qb-ferramentas" role="toolbar" aria-label="Ferramentas do quadro">
            {TB('mover', 'Selecionar e mover', <IconCursor width={19} />, 'V')}
            {TB('nota', 'Nota adesiva', <Ico d={D_NOTA} />, 'N')}
            {TB('texto', 'Texto', <IconText width={19} />, 'T')}
            <button className={`qb-b ${tool === 'forma' ? 'on' : ''}`} aria-label="Formas" title="Formas (F)" aria-expanded={pop === 'forma'} onClick={() => { finishEdit(); setSel([]); setPop(pop === 'forma' ? null : 'forma') }}><Ico d={FORMAS.find((f) => f.id === shape)!.d} /></button>
            {TB('linha', 'Linha ou seta', <IconArrowRight width={19} />, 'L')}
            {TB('lapis', 'Lápis', <IconQuill width={19} />, 'P')}
            {TB('borracha', 'Borracha', <Ico d={D_BORRACHA} />, 'E')}
            <span className="qb-sep" />
            <button className={`qb-b txt ouro ${pop === 'ficha' ? 'on' : ''}`} aria-expanded={pop === 'ficha'} onClick={() => { choose('mover'); setSel([]); setBusca(''); setPop(pop === 'ficha' ? null : 'ficha') }}><IconUser width={17} /><IconPlus width={12} /> Ficha</button>
            <label className="qb-b" title="Imagem"><IconImage width={19} /><input type="file" accept="image/*" aria-label="Imagem" onChange={(e) => { void addImage(e.target.files?.[0]); e.target.value = '' }} /></label>
          </div>
        </div>
      </div>
    </div>
  )
}
