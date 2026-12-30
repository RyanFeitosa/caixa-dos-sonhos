import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { repos } from '../../lib/repository'
import { uid, type Character, type MapMark, type MapMarkKind, type Place, type WorldMap } from '../../lib/db'
import { Empty, Pill, readImage, useToast } from '../../components/ui'
import { IconBrush, IconCursor, IconPin, IconPlus, IconText, IconTrash, IconUndo, IconUpload, IconX } from '../../components/icons'
import { H, W, decodeCells } from './terrain'
import { DEFAULT_OPTS, buildGeo, render, type Geo, type MapDraw } from './render'
import { loadSprites } from './sprites'
import { IconGlyph, MARK_COLORS, MARK_ICONS, Pin, anchorOf, marksOf, spotsOf, type Spot } from './marcas'
import '../../styles/mapas.css'

type FullMap = WorldMap & { draw?: MapDraw }
type Tool = 'sel' | MapMarkKind
type Pt = [number, number]

interface Props {
  bookId: string
  ownerId: string
  selected: string | null
  onSelect: (id: string | null) => void
  onOpenChar: (id: string) => void
  onOpenPlace: (id: string) => void
  onPaint: (id: string) => void
}

/** Pergaminho em branco, para marcar um mundo antes de ter o desenho. */
function blankParchment(): string {
  const c = document.createElement('canvas')
  c.width = W; c.height = H
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(W / 2, H / 2, 100, W / 2, H / 2, 900)
  grad.addColorStop(0, '#f4e7c8'); grad.addColorStop(1, '#c9a874')
  g.fillStyle = grad; g.fillRect(0, 0, W, H)
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(90,60,20,${Math.random() * 0.05})`; g.fillRect(Math.random() * W, Math.random() * H, 2, 2) }
  g.strokeStyle = 'rgba(90,60,20,.5)'; g.lineWidth = 3; g.strokeRect(30, 30, W - 60, H - 60)
  return c.toDataURL('image/webp', 0.85)
}

/** Mapa interativo: qualquer mapa do livro (pintado ou enviado) com marcas que abrem balões, fichas e outros mapas. */
export default function Interativo({ bookId, ownerId, selected, onSelect, onOpenChar, onOpenPlace, onPaint }: Props) {
  const maps = useLiveQuery(() => repos.maps.listByBook(bookId), [bookId]) as FullMap[] | undefined
  const places = useLiveQuery(() => repos.places.listByBook(bookId), [bookId])
  const chars = useLiveQuery(() => repos.characters.listByBook(bookId), [bookId])
  /** Caminho percorrido por marcas que levam a outro mapa (para o botão Voltar). */
  const [trail, setTrail] = useState<string[]>([])
  if (!maps || !places || !chars) return null
  const map = maps.find((m) => m.id === selected) ?? maps[0]

  const create = async (image: string, name: string) => { const m = await repos.maps.create(ownerId, { bookId, name, image, pins: [], marks: [] }); setTrail([]); onSelect(m.id) }
  const upload = async (f?: File) => { if (f) await create(await readImage(f, 2600), f.name.replace(/\.[^.]+$/, '')) }
  const back = trail.length ? maps.find((m) => m.id === trail[trail.length - 1]) : undefined

  return (
    <div className="mapas">
      <div className="row">
        {maps.map((m) => <button key={m.id} className={`chip ${m.id === map?.id ? 'on' : ''}`} onClick={() => { setTrail([]); onSelect(m.id) }}>{m.name}</button>)}
        <label className="pill small"><IconUpload width={16} /> Enviar mapa<input type="file" accept="image/*" hidden onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = '' }} /></label>
        <Pill size="small" onClick={() => create(blankParchment(), 'Pergaminho')}>Pergaminho em branco</Pill>
      </div>
      {!map ? (
        <Empty title="Nenhum mapa ainda">Pinte um mapa na Cartografia ou envie a imagem de uma região, cidade, nave ou masmorra. Depois coloque marcadores que abrem as fichas da história.</Empty>
      ) : (
        <Explorer
          key={map.id} map={map} maps={maps} places={places} chars={chars} ownerId={ownerId}
          back={back && { name: back.name, go: () => { setTrail((t) => t.slice(0, -1)); onSelect(back.id) } }}
          onGoMap={(id) => { setTrail((t) => [...t, map.id]); onSelect(id) }}
          onOpenChar={onOpenChar} onOpenPlace={onOpenPlace} onPaint={() => onPaint(map.id)}
          onDelete={() => { void repos.maps.remove(map.id); setTrail([]); onSelect(null) }}
        />
      )}
    </div>
  )
}

const TOOLS: { id: Tool; label: string; hint: string; icon: React.ReactNode }[] = [
  { id: 'sel', label: 'Mover', hint: 'Toque numa marca para editar e arraste para mudar de lugar.', icon: <IconCursor width={17} /> },
  { id: 'ponto', label: 'Marcador', hint: 'Toque no mapa onde o marcador vai ficar.', icon: <IconPin width={17} /> },
  { id: 'texto', label: 'Texto', hint: 'Toque no mapa onde o texto vai ficar. Ligado a outro mapa, ele vira um botão de passagem.', icon: <IconText width={17} /> },
  { id: 'linha', label: 'Linha', hint: 'Toque ponto a ponto para traçar rotas e viagens. Dois toques terminam.', icon: <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M4 19 10 9l5 5 5-10" strokeLinecap="round" strokeLinejoin="round" /></svg> },
  { id: 'area', label: 'Área', hint: 'Toque ponto a ponto em volta do território. Dois toques fecham a área.', icon: <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M5 9 13 4l7 6-3 9-10 1z" strokeLinejoin="round" /></svg> },
  { id: 'circulo', label: 'Círculo', hint: 'Toque no centro e arraste até o tamanho da zona.', icon: <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="12" cy="12" r="8" /></svg> },
]
const KIND_LABEL: Record<MapMarkKind, string> = { ponto: 'Marcador', texto: 'Texto', linha: 'Linha', area: 'Área', circulo: 'Círculo' }

type Drag =
  | { mode: 'pan'; sx: number; sy: number; vx: number; vy: number; moved: boolean; add?: Pt }
  | { mode: 'move'; id: string; last: Pt; before: MapMark[]; sx: number; sy: number; moved: boolean }
  | { mode: 'vertex'; id: string; i: number; before: MapMark[] }
  | { mode: 'circle'; id: string; before: MapMark[]; fresh: boolean }
  | { mode: 'pinch'; d: number; cx: number; cy: number }

function Explorer({ map, maps, places, chars, ownerId, back, onGoMap, onOpenChar, onOpenPlace, onPaint, onDelete }: {
  map: FullMap; maps: FullMap[]; places: Place[]; chars: Character[]; ownerId: string
  back?: { name: string; go: () => void }
  onGoMap: (id: string) => void; onOpenChar: (id: string) => void; onOpenPlace: (id: string) => void; onPaint: () => void; onDelete: () => void
}) {
  const toast = useToast()
  const stage = useRef<HTMLDivElement>(null)
  const [dim, setDim] = useState({ w: W, h: H })
  const [box, setBox] = useState({ w: 0, h: 0 })
  const [view, setView] = useState({ s: 1, x: 0, y: 0 })
  const viewRef = useRef(view); viewRef.current = view
  const [marks, setMarks] = useState<MapMark[]>(() => marksOf(map))
  const marksRef = useRef(marks); marksRef.current = marks
  const undo = useRef<MapMark[][]>([])
  const [, bump] = useState(0)
  const [edit, setEdit] = useState(false)
  const [tool, setTool] = useState<Tool>('sel')
  const [sel, setSel] = useState<string | null>(null)
  const [pinned, setPinned] = useState<string | null>(null)
  const [hover, setHover] = useState<string | null>(null)
  const hoverT = useRef(0)
  const [draft, setDraft] = useState<Pt[]>([])
  const [q, setQ] = useState('')
  const [style, setStyle] = useState({ icon: 'local', color: MARK_COLORS[0] })

  /* ---------- fundo ---------- */
  const [geo, setGeo] = useState<Geo | null>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const cellsKey = map.draw?.cells
  useEffect(() => {
    if (!cellsKey) return
    let on = true
    void Promise.all([loadSprites(), ...['600 20px Cinzel', 'italic 500 20px "Cormorant Garamond"', '500 15px "EB Garamond"'].map((f) => document.fonts.load(f).catch(() => []))])
      .then(() => { if (on) setGeo(buildGeo(decodeCells(cellsKey))) })
      .catch(() => { if (on) toast('Não deu para desenhar este mapa. Recarregue a página.') })
    return () => { on = false }
  }, [cellsKey, toast])
  // o mapa pintado é redesenhado na vista atual: fica nítido em qualquer aproximação
  useEffect(() => {
    const c = canvas.current, d = map.draw
    if (!c || !geo || !d || !box.w) return
    const id = requestAnimationFrame(() => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = Math.round(box.w * dpr), h = Math.round(box.h * dpr)
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h }
      render(c.getContext('2d')!, geo, { ...d, opts: { ...DEFAULT_OPTS, ...d.opts } }, { scale: view.s * dpr, ox: -view.x / view.s, oy: -view.y / view.s }, { name: map.name })
    })
    return () => cancelAnimationFrame(id)
  }, [geo, map.draw, map.name, box, view])

  /* ---------- vista ---------- */
  const fitS = Math.min(box.w / dim.w, box.h / dim.h) || 1
  const fit = useCallback(() => {
    const r = stage.current?.getBoundingClientRect()
    if (!r) return
    const s = Math.min(r.width / dim.w, r.height / dim.h)
    setBox({ w: r.width, h: r.height })
    setView({ s, x: (r.width - dim.w * s) / 2, y: (r.height - dim.h * s) / 2 })
  }, [dim])
  useLayoutEffect(() => {
    fit()
    const ro = new ResizeObserver(fit)
    if (stage.current) ro.observe(stage.current)
    return () => ro.disconnect()
  }, [fit])
  const zoomAt = useCallback((k: number, mx: number, my: number) => setView((v) => {
    const s = Math.min(fitS * 12, Math.max(fitS * 0.7, v.s * k))
    return { s, x: mx - ((mx - v.x) * s) / v.s, y: my - ((my - v.y) * s) / v.s }
  }), [fitS])
  useEffect(() => {
    const el = stage.current
    if (!el) return
    const wheel = (e: WheelEvent) => {
      if ((e.target as HTMLElement).closest('.im-pop')) return
      e.preventDefault()
      const r = el.getBoundingClientRect()
      zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top)
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [zoomAt])
  const sx = (p: Pt) => view.x + p[0] * dim.w * view.s
  const sy = (p: Pt) => view.y + p[1] * dim.h * view.s
  const local = (e: { clientX: number; clientY: number }): Pt => { const r = stage.current!.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }
  const toMap = ([x, y]: Pt): Pt => { const v = viewRef.current; return [(x - v.x) / v.s / dim.w, (y - v.y) / v.s / dim.h] }
  const clamp = ([x, y]: Pt): Pt => [Math.min(1, Math.max(0, x)), Math.min(1, Math.max(0, y))]

  /* ---------- marcas ---------- */
  const saveT = useRef(0)
  const dirty = useRef(false)
  const flush = useCallback(() => {
    window.clearTimeout(saveT.current)
    if (!dirty.current) return
    dirty.current = false
    void repos.maps.update(map.id, { marks: marksRef.current }, { silent: true })
  }, [map.id])
  useEffect(() => {
    window.addEventListener('pagehide', flush)
    return () => { window.removeEventListener('pagehide', flush); flush() }
  }, [flush])
  const apply = (next: MapMark[]) => { marksRef.current = next; setMarks(next); dirty.current = true; window.clearTimeout(saveT.current); saveT.current = window.setTimeout(flush, 500) }
  const remember = (before = marksRef.current) => { undo.current.push(before); if (undo.current.length > 60) undo.current.shift(); bump((n) => n + 1) }
  const patch = (id: string, p: Partial<MapMark>) => apply(marksRef.current.map((m) => (m.id === id ? { ...m, ...p } : m)))
  const change = (id: string, p: Partial<MapMark>) => { remember(); patch(id, p) }
  const add = (m: MapMark) => { remember(); apply([...marksRef.current, m]); setSel(m.id) }
  const remove = (id: string) => { remember(); apply(marksRef.current.filter((m) => m.id !== id)); setSel(null); setPinned(null); setHover(null) }
  const doUndo = () => { const p = undo.current.pop(); if (!p) return; apply(p); setDraft([]); if (!p.some((m) => m.id === sel)) setSel(null); bump((n) => n + 1) }

  const finishDraft = (pts = draft) => {
    const min = tool === 'area' ? 3 : 2
    setDraft([])
    if ((tool !== 'linha' && tool !== 'area') || pts.length < min) return
    add({ id: uid(), kind: tool, pts, color: style.color, title: tool === 'area' ? 'Novo território' : 'Nova rota', dashed: tool === 'linha' })
    setTool('sel')
  }
  const place = (p: Pt) => {
    if (tool === 'ponto') { add({ id: uid(), kind: 'ponto', pts: [p], icon: style.icon, color: style.color, title: 'Novo marcador', label: true }); setTool('sel') }
    if (tool === 'texto') { add({ id: uid(), kind: 'texto', pts: [p], color: '#2f2217', title: 'Novo texto', size: 18 }); setTool('sel') }
    if (tool === 'linha' || tool === 'area') {
      const last = draft[draft.length - 1]
      const near = (a?: Pt) => a && Math.hypot(sx(a) - sx(p), sy(a) - sy(p)) < 9
      if (near(last) || (tool === 'area' && draft.length > 2 && near(draft[0]))) finishDraft()
      else setDraft([...draft, p])
    }
  }

  /* ---------- ponteiro ---------- */
  const drag = useRef<Drag | null>(null)
  const fingers = useRef(new Map<number, Pt>())
  const onDown = (e: React.PointerEvent) => {
    const t = e.target as Element
    if (t.closest('.im-pop, .im-over')) return
    const p = local(e)
    fingers.current.set(e.pointerId, p)
    stage.current!.setPointerCapture(e.pointerId)
    if (fingers.current.size === 2) {
      const [a, b] = [...fingers.current.values()]
      drag.current = { mode: 'pinch', d: Math.hypot(a[0] - b[0], a[1] - b[1]), cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2 }
      return
    }
    const before = marksRef.current
    const h = t.closest('[data-h]')
    if (edit && h && sel) {
      const i = Number(h.getAttribute('data-h'))
      drag.current = i < 0 ? { mode: 'circle', id: sel, before, fresh: false } : { mode: 'vertex', id: sel, i, before }
      return
    }
    const id = t.closest('[data-mark]')?.getAttribute('data-mark') ?? null
    if (edit && tool === 'sel' && id && e.button === 0) {
      setSel(id)
      drag.current = { mode: 'move', id, last: toMap(p), before, sx: p[0], sy: p[1], moved: false }
      return
    }
    if (edit && tool === 'circulo' && e.button === 0) {
      const m: MapMark = { id: uid(), kind: 'circulo', pts: [clamp(toMap(p))], r: 0, color: style.color, title: 'Nova zona' }
      setSel(m.id)
      apply([...before, m])
      drag.current = { mode: 'circle', id: m.id, before, fresh: true }
      return
    }
    drag.current = { mode: 'pan', sx: p[0], sy: p[1], vx: view.x, vy: view.y, moved: false, add: edit && tool !== 'sel' && e.button === 0 ? clamp(toMap(p)) : undefined }
    if (!edit && id) (drag.current as { hit?: string }).hit = id
  }
  const onMove = (e: React.PointerEvent) => {
    const p = local(e)
    if (fingers.current.has(e.pointerId)) fingers.current.set(e.pointerId, p)
    const d = drag.current
    if (!d) return
    if (d.mode === 'pinch') {
      const [a, b] = [...fingers.current.values()]
      if (!a || !b) return
      const nd = Math.hypot(a[0] - b[0], a[1] - b[1]), cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2
      const px = cx - d.cx, py = cy - d.cy
      zoomAt(nd / (d.d || 1), cx, cy)
      setView((v) => ({ ...v, x: v.x + px, y: v.y + py }))
      drag.current = { mode: 'pinch', d: nd, cx, cy }
      return
    }
    if (d.mode === 'pan') {
      d.moved = d.moved || Math.hypot(p[0] - d.sx, p[1] - d.sy) > 5
      if (d.moved) setView((v) => ({ ...v, x: d.vx + p[0] - d.sx, y: d.vy + p[1] - d.sy }))
      return
    }
    const w = toMap(p)
    const m = marksRef.current.find((x) => x.id === d.id)
    if (!m) return
    if (d.mode === 'move') {
      d.moved = d.moved || Math.hypot(p[0] - d.sx, p[1] - d.sy) > 4
      if (!d.moved) return
      const dx = w[0] - d.last[0], dy = w[1] - d.last[1]
      d.last = w
      patch(d.id, { pts: m.pts.map(([x, y]) => clamp([x + dx, y + dy])) })
    } else if (d.mode === 'vertex') patch(d.id, { pts: m.pts.map((q, i) => (i === d.i ? clamp(w) : q)) })
    else patch(d.id, { r: Math.hypot((w[0] - m.pts[0][0]), ((w[1] - m.pts[0][1]) * dim.h) / dim.w) })
  }
  const onUp = (e: React.PointerEvent) => {
    fingers.current.delete(e.pointerId)
    const d = drag.current
    drag.current = null
    if (!d || d.mode === 'pinch') return
    if (d.mode === 'pan') {
      if (d.moved || e.type === 'pointercancel') return
      const hit = (d as { hit?: string }).hit
      if (d.add) place(d.add)
      else if (hit) activate(hit)
      else { setPinned(null); setHover(null); if (edit) setSel(null) }
      return
    }
    if (d.mode === 'circle' && d.fresh) {
      const m = marksRef.current.find((x) => x.id === d.id)
      if ((m?.r ?? 0) < 0.008) patch(d.id, { r: 0.06 }) // só um toque: círculo de tamanho padrão
      setTool('sel')
    }
    if (d.mode !== 'move' || d.moved) remember(d.before)
  }

  /* ---------- fichas e ligações ---------- */
  const spots = useMemo(() => (map.draw ? spotsOf(map.draw, W, H).filter((s) => places.some((p) => p.id === s.placeId)) : []), [map.draw, places])
  const resolve = (l: MapMark['link']) => {
    if (!l) return null
    if (l.type === 'place') { const p = places.find((x) => x.id === l.id); return p && { name: p.name, sub: p.kind || 'Local', image: p.image, text: p.description, action: 'Abrir ficha', go: () => onOpenPlace(p.id) } }
    if (l.type === 'char') { const c = chars.find((x) => x.id === l.id); return c && { name: c.name, sub: c.role || 'Personagem', image: c.portrait, text: c.bio, action: 'Abrir ficha', go: () => onOpenChar(c.id) } }
    const m = maps.find((x) => x.id === l.id)
    return m && { name: m.name, sub: 'Outro mapa', image: m.image || null, text: undefined, action: `Ir para ${m.name}`, go: () => onGoMap(m.id) }
  }
  function activate(id: string) {
    const m = marksRef.current.find((x) => x.id === id)
    // texto ligado a outro mapa funciona como passagem, sem balão no meio
    if (m?.kind === 'texto' && m.link?.type === 'map') { const r = resolve(m.link); if (r) { r.go(); return } }
    setPinned((p) => (p === id ? null : id))
    setHover(null)
  }
  const enter = (id: string) => { if (edit || drag.current) return; window.clearTimeout(hoverT.current); setHover(id) }
  const leave = () => { window.clearTimeout(hoverT.current); hoverT.current = window.setTimeout(() => setHover(null), 220) }
  useEffect(() => () => window.clearTimeout(hoverT.current), [])
  const focusOn = (m: MapMark) => {
    const s = Math.max(view.s, fitS * 1.8)
    const [ax, ay] = anchorOf(m, dim.w / dim.h)
    setView({ s, x: box.w / 2 - ax * dim.w * s, y: box.h * 0.6 - ay * dim.h * s })
    if (edit) setSel(m.id); else { setPinned(m.id); setHover(null) }
  }
  const createPlace = async (m: MapMark) => {
    const p = await repos.places.create(ownerId, { bookId: map.bookId, name: m.title.trim() || 'Novo local', kind: '', description: m.note ?? '', image: null })
    change(m.id, { link: { type: 'place', id: p.id } })
    toast(`Ficha de ${p.name} criada em Universo › Locais.`)
  }

  /* ---------- teclado ---------- */
  const keys = useRef<(e: KeyboardEvent) => void>(() => {})
  keys.current = (e) => {
    const tag = (e.target as HTMLElement).tagName
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
    if (e.key === 'Escape') { if (draft.length) setDraft([]); else { setPinned(null); setSel(null); setTool('sel') } }
    if (!edit) return
    if (e.key === 'Enter' && draft.length) { e.preventDefault(); finishDraft() }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (draft.length) setDraft(draft.slice(0, -1)); else doUndo() }
    if ((e.key === 'Delete' || e.key === 'Backspace') && sel) { e.preventDefault(); remove(sel) }
  }
  useEffect(() => {
    const kd = (e: KeyboardEvent) => keys.current(e)
    window.addEventListener('keydown', kd)
    return () => window.removeEventListener('keydown', kd)
  }, [])

  const selMark = edit ? marks.find((m) => m.id === sel) : undefined
  const openId = edit ? null : hover ?? pinned
  const openMark = marks.find((m) => m.id === openId)
  const openSpot = spots.find((s) => s.id === openId)
  const ORDER: MapMarkKind[] = ['area', 'circulo', 'linha', 'texto', 'ponto']
  const sorted = [...marks].sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || a.pts[0][1] - b.pts[0][1])
  const listed = marks.filter((m) => `${m.title} ${m.note ?? ''} ${resolve(m.link)?.name ?? ''}`.toLocaleLowerCase('pt').includes(q.trim().toLocaleLowerCase('pt')))
  const poly = (pts: Pt[]) => pts.map((p) => `${sx(p)},${sy(p)}`).join(' ')

  const shape = (m: MapMark) => {
    const on = m.id === sel || m.id === openId
    if (m.kind === 'ponto') return (
      <g transform={`translate(${sx(m.pts[0])} ${sy(m.pts[0])})`}>
        <Pin icon={m.icon} color={m.color} on={on} />
        {m.label && m.title && <text className="im-name" y="15">{m.title}</text>}
      </g>
    )
    if (m.kind === 'texto') {
      const go = m.link?.type === 'map' && resolve(m.link)
      const size = m.size ?? 18, w = m.title.length * size * 0.62 + 22
      return (
        <g transform={`translate(${sx(m.pts[0])} ${sy(m.pts[0])})`}>
          {(go || on) && <rect x={-w / 2} y={-size * 0.95} width={w} height={size * 1.9} rx="7" fill={go ? 'rgba(250,240,215,.94)' : 'rgba(250,240,215,.5)'} stroke={m.color} strokeWidth={on ? 2 : 1.2} />}
          <text className="im-text" style={{ fontSize: size }} fill={m.color} dy=".34em">{m.title}</text>
        </g>
      )
    }
    if (m.kind === 'circulo') return <circle cx={sx(m.pts[0])} cy={sy(m.pts[0])} r={(m.r ?? 0) * dim.w * view.s} fill={m.color} fillOpacity={on ? 0.5 : 0.34} stroke={m.color} strokeWidth={on ? 3 : 2} />
    if (m.kind === 'area') return <polygon points={poly(m.pts)} fill={m.color} fillOpacity={on ? 0.42 : 0.24} stroke={m.color} strokeWidth={on ? 3.2 : 2.2} strokeLinejoin="round" strokeDasharray={m.dashed ? '9 6' : undefined} />
    return (
      <>
        <polyline points={poly(m.pts)} fill="none" stroke="transparent" strokeWidth="18" />
        <polyline points={poly(m.pts)} fill="none" stroke="rgba(255,246,223,.75)" strokeWidth={on ? 7 : 5.5} strokeLinecap="round" strokeLinejoin="round" />
        <polyline points={poly(m.pts)} fill="none" stroke={m.color} strokeWidth={on ? 4 : 2.8} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={m.dashed ? '9 8' : undefined} />
      </>
    )
  }

  return (
    <div className="im">
      <section className="mp-center">
        <div className="mp-bar glass">
          <input key={map.id} className="input mp-name" defaultValue={map.name} aria-label="Nome do mapa" onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== map.name) void repos.maps.update(map.id, { name: v }) }} />
          <div className="row">
            {edit && <Pill size="small" variant="ghost" className="icon" onClick={doUndo} disabled={!undo.current.length} title="Desfazer (Ctrl+Z)"><IconUndo width={17} /></Pill>}
            <Pill size="small" variant="ghost" className="icon" onClick={() => zoomAt(0.8, box.w / 2, box.h / 2)} title="Afastar">−</Pill>
            <Pill size="small" variant="ghost" onClick={fit} title="Ver o mapa inteiro">Encaixar</Pill>
            <Pill size="small" variant="ghost" className="icon" onClick={() => zoomAt(1.25, box.w / 2, box.h / 2)} title="Aproximar">+</Pill>
            {map.draw && <Pill size="small" onClick={onPaint}><IconBrush width={16} /> Pintar</Pill>}
            <Pill size="small" variant={edit ? 'primary' : undefined} aria-pressed={edit} onClick={() => { setEdit((v) => !v); setTool('sel'); setSel(null); setDraft([]); setPinned(null); setHover(null) }}>{edit ? 'Pronto' : <><IconPlus width={16} /> Marcar</>}</Pill>
          </div>
        </div>
        {edit && (
          <div className="im-tools glass" role="toolbar" aria-label="Ferramentas do mapa">
            {TOOLS.map((t) => <button key={t.id} type="button" className={`mp-tool ${tool === t.id ? 'on' : ''}`} aria-pressed={tool === t.id} onClick={() => { setTool(t.id); setDraft([]); if (t.id !== 'sel') setSel(null) }}>{t.icon}<span>{t.label}</span></button>)}
            <p className="mp-hint">{TOOLS.find((t) => t.id === tool)?.hint}</p>
          </div>
        )}
        <div
          ref={stage} className={`mp-stage im-stage ${edit && tool !== 'sel' ? 'add' : ''}`} style={{ aspectRatio: `${dim.w} / ${dim.h}` }}
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onContextMenu={(e) => e.preventDefault()}
        >
          {map.draw ? <canvas ref={canvas} /> : (
            <div className="im-world" style={{ width: dim.w, height: dim.h, transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})` }}>
              <img src={map.image} alt={map.name} draggable={false} onLoad={(e) => { const i = e.currentTarget; if (i.naturalWidth && (i.naturalWidth !== dim.w || i.naturalHeight !== dim.h)) setDim({ w: i.naturalWidth, h: i.naturalHeight }) }} />
            </div>
          )}
          {map.draw && !geo && <div className="mp-loading">Abrindo o mapa…</div>}
          <svg className="im-svg" width={box.w} height={box.h}>
            {!edit && spots.map((s) => (
              <Hot key={s.id} id={s.id} label={s.title} onActivate={activate} enter={enter} leave={leave}>
                <rect x={sx([s.x - s.w / 2, 0])} y={sy([0, s.y - s.h / 2])} width={s.w * dim.w * view.s} height={s.h * dim.h * view.s} rx="8" className={`im-spot ${openId === s.id ? 'on' : ''}`} />
              </Hot>
            ))}
            {sorted.map((m) => <Hot key={m.id} id={m.id} label={`${KIND_LABEL[m.kind]}: ${m.title}`} onActivate={edit ? setSel : activate} enter={enter} leave={leave}>{shape(m)}</Hot>)}
            {selMark && (selMark.kind === 'linha' || selMark.kind === 'area') && selMark.pts.map((p, i) => <circle key={i} data-h={i} className="im-h" cx={sx(p)} cy={sy(p)} r="7" />)}
            {selMark?.kind === 'circulo' && <circle data-h={-1} className="im-h" cx={sx(selMark.pts[0]) + (selMark.r ?? 0) * dim.w * view.s} cy={sy(selMark.pts[0])} r="7" />}
            {draft.length > 0 && <>
              {tool === 'area' && draft.length > 2 && <polygon points={poly(draft)} fill={style.color} fillOpacity=".2" />}
              <polyline points={poly(draft)} fill="none" stroke={style.color} strokeWidth="2.5" strokeDasharray="6 5" />
              {draft.map((p, i) => <circle key={i} className="im-h" cx={sx(p)} cy={sy(p)} r="5" />)}
            </>}
          </svg>
          {back && <button type="button" className="im-over im-back" onClick={back.go}>‹ Voltar para {back.name}</button>}
          {draft.length > 0 && <div className="im-over im-done"><Pill size="small" variant="primary" disabled={draft.length < (tool === 'area' ? 3 : 2)} onClick={() => finishDraft()}>{tool === 'area' ? 'Fechar área' : 'Terminar linha'}</Pill><Pill size="small" onClick={() => setDraft([])}>Cancelar</Pill></div>}
          {(openMark || openSpot) && (
            <Popup
              key={openId} box={box}
              at={openMark ? (() => { const a = anchorOf(openMark, dim.w / dim.h); return [sx(a), sy(a)] as Pt })() : [sx([openSpot!.x, 0]), sy([0, openSpot!.y - openSpot!.h / 2])]}
              lift={openMark?.kind === 'ponto' ? 44 : 10} drop={openMark?.kind === 'ponto' ? 22 : 14}
              mark={openMark} spot={openSpot} info={resolve(openMark ? openMark.link : { type: 'place', id: openSpot!.placeId })}
              onEnter={() => window.clearTimeout(hoverT.current)} onLeave={leave}
              onClose={() => { setPinned(null); setHover(null) }}
              onEdit={openMark && (() => { setEdit(true); setTool('sel'); setSel(openMark.id); setPinned(null); setHover(null) })}
              onRemove={openMark && (() => { remove(openMark.id); toast('Marca removida. Em Marcar, Ctrl+Z desfaz.') })}
            />
          )}
        </div>
      </section>

      <aside className="mp-side glass im-side">
        {selMark ? (
          <div className="mp-group" key={selMark.id}>
            <div className="mp-h">{KIND_LABEL[selMark.kind]}</div>
            <label className="mp-field">Nome<input className="input" defaultValue={selMark.title} onFocus={(e) => { remember(); if (/^Nov[oa] /.test(e.target.value)) e.target.select() }} onChange={(e) => patch(selMark.id, { title: e.target.value })} autoFocus /></label>
            <label className="mp-field">Descrição<textarea className="textarea" rows={4} defaultValue={selMark.note ?? ''} placeholder="O que existe aqui? O que acontece com quem chega?" onFocus={() => remember()} onChange={(e) => patch(selMark.id, { note: e.target.value })} /></label>
            <label className="mp-field">Abre
              <select className="input" value={selMark.link && resolve(selMark.link) ? `${selMark.link.type}:${selMark.link.id}` : ''} onChange={(e) => {
                const [type, id] = e.target.value.split(/:(.*)/s)
                change(selMark.id, { link: id ? { type: type as 'place' | 'char' | 'map', id } : null })
              }}>
                <option value="">Só o balão</option>
                {places.length > 0 && <optgroup label="Locais">{places.map((p) => <option key={p.id} value={`place:${p.id}`}>{p.name}</option>)}</optgroup>}
                {chars.length > 0 && <optgroup label="Personagens">{chars.map((c) => <option key={c.id} value={`char:${c.id}`}>{c.name}</option>)}</optgroup>}
                {maps.length > 1 && <optgroup label="Outros mapas">{maps.filter((m) => m.id !== map.id).map((m) => <option key={m.id} value={`map:${m.id}`}>{m.name}</option>)}</optgroup>}
              </select>
            </label>
            {!resolve(selMark.link) && selMark.kind !== 'linha' && <Pill size="small" onClick={() => createPlace(selMark)}><IconPlus width={15} /> Criar ficha de local</Pill>}
            {selMark.kind === 'ponto' && (
              <div className="im-icons" role="group" aria-label="Desenho do marcador">
                {MARK_ICONS.map((i) => <button key={i.id} type="button" title={i.label} aria-label={i.label} aria-pressed={selMark.icon === i.id} className={selMark.icon === i.id ? 'on' : ''} onClick={() => { setStyle((s) => ({ ...s, icon: i.id })); change(selMark.id, { icon: i.id }) }}><IconGlyph id={i.id} /></button>)}
              </div>
            )}
            <div className="im-colors" role="group" aria-label="Cor">
              {MARK_COLORS.map((c, i) => <button key={c} type="button" aria-label={`Cor ${i + 1}`} aria-pressed={selMark.color === c} className={selMark.color === c ? 'on' : ''} style={{ background: c }} onClick={() => { if (selMark.kind !== 'texto') setStyle((s) => ({ ...s, color: c })); change(selMark.id, { color: c }) }} />)}
            </div>
            {selMark.kind === 'texto' && <label className="mp-range">Tamanho <input type="range" min={11} max={44} value={selMark.size ?? 18} onPointerDown={() => remember()} onChange={(e) => patch(selMark.id, { size: Number(e.target.value) })} /><b>{selMark.size ?? 18}</b></label>}
            {selMark.kind === 'ponto' && <label className="mp-check"><input type="checkbox" checked={!!selMark.label} onChange={(e) => change(selMark.id, { label: e.target.checked })} /> Mostrar o nome no mapa</label>}
            {(selMark.kind === 'linha' || selMark.kind === 'area') && <label className="mp-check"><input type="checkbox" checked={!!selMark.dashed} onChange={(e) => change(selMark.id, { dashed: e.target.checked })} /> Tracejada</label>}
            <Pill size="small" variant="danger" onClick={() => remove(selMark.id)}><IconTrash width={15} /> Remover</Pill>
          </div>
        ) : (
          <div className="mp-group">
            <div className="mp-h">Neste mapa</div>
            {marks.length > 6 && <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Procurar marca…" aria-label="Procurar marca" />}
            {marks.length === 0
              ? <p className="mp-hint">{edit ? 'Escolha uma ferramenta acima e toque no mapa.' : 'Nenhuma marca ainda. Toque em Marcar para colocar marcadores, textos, linhas e áreas.'}</p>
              : <ul className="im-list">{listed.map((m) => <li key={m.id}><button type="button" onClick={() => focusOn(m)}><i style={{ background: m.color }} /><span>{m.title || KIND_LABEL[m.kind]}<small>{resolve(m.link)?.sub ?? KIND_LABEL[m.kind]}</small></span></button></li>)}</ul>}
            {marks.length > 0 && listed.length === 0 && <p className="mp-hint">Nada com esse nome.</p>}
          </div>
        )}
        {!selMark && <Pill size="small" variant="ghost" onClick={() => { if (window.confirm(`Excluir o mapa "${map.name}"${map.draw ? ', com o desenho feito na Cartografia' : ''}?`)) onDelete() }}><IconTrash width={15} /> Excluir mapa</Pill>}
      </aside>
    </div>
  )
}

function Hot({ id, label, onActivate, enter, leave, children }: { id: string; label: string; onActivate: (id: string) => void; enter: (id: string) => void; leave: () => void; children: React.ReactNode }) {
  return (
    <g data-mark={id} className="im-mark" role="button" tabIndex={0} aria-label={label}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') enter(id) }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') leave() }}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); onActivate(id) } }}>
      {children}
    </g>
  )
}

function Popup({ box, at, lift, drop, mark, spot, info, onEnter, onLeave, onClose, onEdit, onRemove }: {
  box: { w: number; h: number }; at: Pt; lift: number; drop: number; mark?: MapMark; spot?: Spot
  info?: { name: string; sub: string; image?: string | null; text?: string; action: string; go: () => void } | null
  onEnter: () => void; onLeave: () => void; onClose: () => void; onEdit?: () => void; onRemove?: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [h, setH] = useState(0)
  useLayoutEffect(() => { setH(ref.current?.offsetHeight ?? 0) }, [mark, info?.text, info?.image])
  const w = Math.min(290, box.w - 20)
  const x = Math.min(box.w - w - 10, Math.max(10, at[0] - w / 2))
  const up = at[1] - lift - h > 8
  const y = up ? at[1] - lift - h : Math.min(at[1] + drop, box.h - h - 8)
  const title = mark?.title || spot?.title || info?.name
  const text = mark?.note?.trim() || info?.text
  return (
    <div ref={ref} className={`im-pop ${up ? 'up' : 'down'}`} role="dialog" aria-label={title} style={{ width: w, left: x, top: Math.max(8, y), ['--tip' as string]: `${Math.min(w - 18, Math.max(18, at[0] - x))}px`, visibility: h ? 'visible' : 'hidden' }} onPointerEnter={onEnter} onPointerLeave={(e) => { if (e.pointerType === 'mouse') onLeave() }}>
      <button type="button" className="im-x" onClick={onClose} aria-label="Fechar"><IconX width={15} height={15} /></button>
      {info?.image && <div className="im-img" style={{ backgroundImage: `url(${info.image})` }} />}
      <h4>{title}</h4>
      {info && <small>{info.name !== title ? `${info.name} · ` : ''}{info.sub}</small>}
      {text && <p>{text}</p>}
      {(info || onEdit) && (
        <div className="im-acts">
          {info && <button type="button" className="go" onClick={info.go}>{info.action}</button>}
          {onEdit && <button type="button" onClick={onEdit}>Editar</button>}
          {onRemove && <button type="button" onClick={onRemove} aria-label="Remover marca"><IconTrash width={14} height={14} /></button>}
        </div>
      )}
    </div>
  )
}
