import { useLiveQuery } from 'dexie-react-hooks'
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useWorkspace } from '../../auth/session'
import { repos } from '../../lib/repository'
import { uid, type WorldMap } from '../../lib/db'
import { Empty, ModuleHead, Pill, downloadBlob, useToast } from '../../components/ui'
import {
  IconBrush, IconCube, IconCursor, IconDownload, IconHand, IconPin, IconPlus, IconRedo, IconText, IconTrash, IconUndo, IconMap,
} from '../../components/icons'
import { BRUSHES, GH, GW, H, T, W, decodeCells, encodeCells, generate, paint } from './terrain'
import { RIVER_PIECES, brushPreview, loadSprites, symbolPreview } from './sprites'
import {
  DEFAULT_OPTS, LABEL_STYLES, NAMELESS, SYMBOLS, buildGeo, labelBox, onSymbol, render, renderToCanvas, symbolArt,
  type Geo, type LabelStyle, type MapDraw, type MapLabel, type MapPath, type MapSymbol, type PathKind, type SymbolKind, type View,
} from './render'
import '../../styles/mapas.css'

const Map3D = lazy(() => import('./Map3D'))

type Tool = 'pincel' | 'mao' | 'estrada' | 'fronteira' | 'texto' | 'simbolo' | 'selecionar'
type Over = Omit<MapDraw, 'cells'>
interface Snap { cells: Uint8Array; over: Over }

const emptyOver = (): Over => ({ v: 1, labels: [], symbols: [], paths: [], opts: { ...DEFAULT_OPTS } })
const PATH_TOOLS: Record<string, PathKind> = { estrada: 'estrada', fronteira: 'fronteira' }
const DEFAULT_TEXT: Record<LabelStyle, string> = { reino: 'Novo reino', regiao: 'Nova região', mar: 'Mar sem nome', cidade: 'Vila' }

function newDraw(): MapDraw { return { ...emptyOver(), cells: encodeCells(new Uint8Array(GW * GH)) } }

interface Props {
  embedded?: boolean
  selected?: string | null
  onSelect?: (id: string | null) => void
  /** Abre este mapa no modo interativo. */
  onExplore?: (id: string) => void
}

export default function Mapas({ embedded = false, selected, onSelect, onExplore }: Props) {
  const { book, ownerId } = useWorkspace()
  const toast = useToast()
  const maps = useLiveQuery(async () => (book ? (await repos.maps.listByBook(book.id)).filter((m) => (m as WorldMap & { draw?: MapDraw }).draw) : []), [book?.id])
  const places = useLiveQuery(async () => (book ? repos.places.listByBook(book.id) : []), [book?.id]) ?? []
  const [selId, setSelRaw] = useState<string | null>(selected ?? null)
  const setSelId = (id: string | null) => { setSelRaw(id); onSelect?.(id) }
  const current = (maps?.find((m) => m.id === selId) ?? maps?.[0]) as (WorldMap & { draw?: MapDraw }) | undefined

  const [ready, setReady] = useState<boolean | 'erro'>(false)
  useEffect(() => { let on = true; loadSprites().then(() => on && setReady(true), () => on && setReady('erro')); return () => { on = false } }, [])

  if (!book || !maps) return null
  if (ready === 'erro') return <Empty title="Não deu para abrir os pincéis">Recarregue a página para tentar de novo. Seus mapas continuam salvos.</Empty>
  if (!ready) return <p className="muted">Molhando a pena…</p>

  const create = async (gen = false) => {
    const d = newDraw()
    if (gen) d.cells = encodeCells(generate(Math.floor(Math.random() * 9999)))
    const m = await repos.maps.create(ownerId, { bookId: book.id, name: gen ? 'Terras sem nome' : 'Novo mundo', image: '', pins: [], draw: d } as Omit<WorldMap, 'id' | 'ownerId' | 'createdAt' | 'updatedAt' | 'deleted'>)
    setSelId(m.id)
  }

  return (
    <div className="mapas">
      {(() => {
        const row = (
          <div className="row">
            {maps.map((m) => <button key={m.id} className={`chip ${m.id === current?.id ? 'on' : ''}`} onClick={() => setSelId(m.id)}>{m.name}</button>)}
            <Pill size="small" onClick={() => create(false)}><IconPlus width={16} /> Novo mapa</Pill>
          </div>
        )
        return embedded ? row : <ModuleHead title="Cartografia" sub="Pinte o mundo com pincéis: comece no mar, desenhe a terra e depois as montanhas, florestas e lagos.">{row}</ModuleHead>
      })()}
      {!current?.draw ? (
        <Empty title="Nenhum mapa desenhado ainda" action={<div className="row"><Pill variant="primary" onClick={() => create(false)}><IconBrush width={16} /> Começar no mar</Pill><Pill onClick={() => create(true)}><IconMap width={16} /> Gerar um continente</Pill></div>}>
          O mapa começa todo em mar. Escolha o pincel de Terra para desenhar continentes e ilhas, depois Montanhas, Florestas, Neve, Vulcões… e Rio para abrir água rasa até o mar.
        </Empty>
      ) : (
        <Editor key={current.id} map={current as WorldMap & { draw: MapDraw }} places={places.map((p) => ({ id: p.id, name: p.name }))} toast={toast} onExplore={onExplore && (() => onExplore(current.id))} onDelete={async () => { await repos.maps.remove(current.id); setSelId(null) }} />
      )}
    </div>
  )
}

function Editor({ map, places, toast, onDelete, onExplore }: { onExplore?: () => void; map: WorldMap & { draw: MapDraw }; places: { id: string; name: string }[]; toast: (s: string) => void; onDelete: () => void }) {
  const stageRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const cursorRef = useRef<HTMLDivElement>(null)
  const cells = useRef<Uint8Array>(decodeCells(map.draw.cells))
  const [over, setOver] = useState<Over>(() => ({ ...emptyOver(), ...map.draw, opts: { ...DEFAULT_OPTS, ...map.draw.opts } }))
  const overRef = useRef(over); overRef.current = over
  const [name, setName] = useState(map.name)
  const nameRef = useRef(name); nameRef.current = name
  const geo = useRef<Geo>(buildGeo(cells.current))
  const [geoVer, setGeoVer] = useState(0)
  const cellsDirty = useRef(false)
  const view = useRef<View>({ scale: 1, ox: 0, oy: 0 })
  const draft = useRef<MapPath | null>(null)
  const [tool, setTool] = useState<Tool>('pincel')
  const [brush, setBrush] = useState<T>(T.TERRA)
  // cada pincel lembra seu tamanho: o rio começa fino
  const [sizes, setSizes] = useState<Record<number, number>>({ [T.RIO]: 10 })
  const size = sizes[brush] ?? 34
  const brushRef = useRef(brush); brushRef.current = brush
  const setSize = useCallback((v: number | ((s: number) => number)) => setSizes((m) => {
    const b = brushRef.current, cur = m[b] ?? 34
    return { ...m, [b]: typeof v === 'number' ? v : v(cur) }
  }), [])
  const [symKind, setSymKind] = useState<SymbolKind>('cidade')
  const [piece, setPiece] = useState(0)
  const [labStyle, setLabStyle] = useState<LabelStyle>('reino')
  const [sel, setSel] = useState<string | null>(null)
  const selRef = useRef(sel); selRef.current = sel
  const [show3d, setShow3d] = useState(false)
  const undo = useRef<Snap[]>([]), redo = useRef<Snap[]>([])
  const [, bump] = useState(0)
  const raf = useRef(0)
  const saveT = useRef(0)
  const space = useRef(false)

  const previews = useMemo(() => Object.fromEntries(BRUSHES.map((b) => [b.id, brushPreview(b.id, over.opts.cor)])), [over.opts.cor])

  const symPreviews = useMemo(() => Object.fromEntries(SYMBOLS.map((s) => [s.id, symbolPreview(symbolArt(s.id), 0, over.opts.cor)])) as Record<SymbolKind, string>, [over.opts.cor])
  const pieces = useMemo(() => Array.from({ length: RIVER_PIECES }, (_, v) => symbolPreview('trecho', v, over.opts.cor)), [over.opts.cor])

  /* ---------- desenho ---------- */
  /** Refaz a geometria se a grade mudou (a visão 3D não passa por `draw`). */
  const syncGeo = () => { if (cellsDirty.current) { geo.current = buildGeo(cells.current); cellsDirty.current = false } }
  const draw = useCallback(() => {
    raf.current = 0
    const c = canvasRef.current
    if (!c) return
    syncGeo()
    render(c.getContext('2d')!, geo.current, overRef.current, view.current, { name: nameRef.current, selected: selRef.current, draft: draft.current })
  }, [])
  const schedule = useCallback(() => { if (!raf.current) raf.current = requestAnimationFrame(draw) }, [draw])
  useEffect(() => { schedule() }, [over, sel, name, schedule])

  const fit = useCallback(() => {
    const st = stageRef.current, c = canvasRef.current
    if (!st || !c) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const r = st.getBoundingClientRect()
    c.width = Math.max(1, Math.round(r.width * dpr)); c.height = Math.max(1, Math.round(r.height * dpr))
    const s = Math.min(c.width / W, c.height / H) * 0.97
    view.current = { scale: s, ox: -(c.width / s - W) / 2, oy: -(c.height / s - H) / 2 }
    schedule()
  }, [schedule])
  useEffect(() => {
    if (show3d) return
    fit()
    const ro = new ResizeObserver(() => fit())
    if (stageRef.current) ro.observe(stageRef.current)
    void document.fonts?.ready.then(() => schedule())
    for (const f of ['600 20px Cinzel', 'italic 500 20px "Cormorant Garamond"', '500 15px "EB Garamond"', 'italic 500 13px "EB Garamond"']) void document.fonts?.load(f).then(() => schedule())
    return () => ro.disconnect()
  }, [fit, schedule, show3d])

  /* ---------- salvar ---------- */
  const flush = useCallback(() => {
    if (!saveT.current) return
    window.clearTimeout(saveT.current)
    saveT.current = 0
    syncGeo()
    const draw: MapDraw = { ...overRef.current, cells: encodeCells(cells.current) }
    const image = renderToCanvas(geo.current, overRef.current, nameRef.current, 1200).toDataURL('image/webp', 0.82)
    void repos.maps.update(map.id, { draw, image, name: nameRef.current } as Partial<WorldMap>, { silent: true })
  }, [map.id])
  const save = useCallback(() => {
    window.clearTimeout(saveT.current)
    saveT.current = window.setTimeout(flush, 1200)
  }, [flush])
  // salva na hora ao sair do mapa ou ao mandar o app para segundo plano, se houver algo por salvar
  useEffect(() => {
    const hide = () => { if (document.visibilityState === 'hidden') flush() }
    document.addEventListener('visibilitychange', hide)
    window.addEventListener('pagehide', flush)
    return () => { document.removeEventListener('visibilitychange', hide); window.removeEventListener('pagehide', flush); flush() }
  }, [flush])

  const snapshot = (): Snap => ({ cells: cells.current.slice(), over: structuredClone(overRef.current) })
  const pushUndo = () => { undo.current.push(snapshot()); if (undo.current.length > 40) undo.current.shift(); redo.current = []; bump((n) => n + 1) }
  const restore = (s: Snap) => { cells.current = s.cells; cellsDirty.current = true; syncGeo(); setOver(s.over); overRef.current = s.over; setGeoVer((v) => v + 1); schedule(); save() }
  const doUndo = () => { const s = undo.current.pop(); if (!s) return; redo.current.push(snapshot()); restore(s); bump((n) => n + 1) }
  const doRedo = () => { const s = redo.current.pop(); if (!s) return; undo.current.push(snapshot()); restore(s); bump((n) => n + 1) }
  const setOverAndSave = (f: (o: Over) => Over) => { setOver((o) => { const n = f(o); overRef.current = n; return n }); save() }

  /* ---------- coordenadas ---------- */
  const toWorld = (e: { clientX: number; clientY: number }) => {
    const c = canvasRef.current!
    const r = c.getBoundingClientRect()
    const dpr = c.width / r.width
    const v = view.current
    return [((e.clientX - r.left) * dpr) / v.scale + v.ox, ((e.clientY - r.top) * dpr) / v.scale + v.oy] as [number, number]
  }

  const hit = (x: number, y: number): string | null => {
    const g = canvasRef.current!.getContext('2d')!
    const o = overRef.current
    for (let i = o.labels.length - 1; i >= 0; i--) {
      const l = o.labels[i]; const b = labelBox(g, l)
      if (Math.abs(x - l.x) < b.w / 2 + 6 && Math.abs(y - l.y) < l.size * 0.8) return l.id
    }
    // quem está na frente (mais embaixo no mapa) primeiro; trechos de rio ficam no chão, por último
    const syms = [...o.symbols].sort((a, b) => Number(a.kind === 'trecho') - Number(b.kind === 'trecho') || b.y - a.y)
    const s = syms.find((q) => q.kind !== 'trecho' && onSymbol(q, x, y))
    if (s) return s.id
    for (const p of o.paths) if (p.pts.some((q) => Math.hypot(q[0] - x, q[1] - y) < 9)) return p.id
    const t = syms.find((q) => q.kind === 'trecho' && onSymbol(q, x, y))
    if (t) return t.id
    return null
  }

  /** Entre 0,6 e 8 vezes o tamanho do mapa inteiro na tela. */
  const clampScale = (s: number) => {
    const c = canvasRef.current!, f = Math.min(c.width / W, c.height / H) * 0.97
    return Math.min(f * 8, Math.max(f * 0.6, s))
  }

  /* ---------- ponteiro ---------- */
  const drag = useRef<{ mode: 'pan' | 'paint' | 'path' | 'move'; last: [number, number]; sx: number; sy: number; moved: boolean } | null>(null)

  const paintLine = (a: [number, number], b: [number, number]) => {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1])
    const steps = Math.max(1, Math.ceil(d / (size * 0.35)))
    let ch = false
    for (let k = 1; k <= steps; k++) ch = paint(cells.current, a[0] + ((b[0] - a[0]) * k) / steps, a[1] + ((b[1] - a[1]) * k) / steps, size, brush) || ch
    if (ch) { cellsDirty.current = true; schedule() }
    return ch
  }

  // dois dedos na tela: aproximar e mover, em qualquer ferramenta
  const touches = useRef(new Map<number, [number, number]>())
  const pinch = useRef<{ d: number; cx: number; cy: number } | null>(null)
  const pinchNow = () => {
    const [a, b] = [...touches.current.values()]
    return { d: Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])), cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2 }
  }

  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current!
    c.setPointerCapture(e.pointerId)
    if (e.pointerType === 'touch') {
      touches.current.set(e.pointerId, [e.clientX, e.clientY])
      if (touches.current.size === 2) {
        // o primeiro dedo já tinha começado um traço ou um arrasto: volta atrás
        const dr = drag.current
        if (dr && (dr.mode === 'paint' || dr.mode === 'move')) { const s = undo.current.pop(); if (s) { cells.current = s.cells; cellsDirty.current = true; overRef.current = s.over; setOver(s.over) } }
        draft.current = null; drag.current = null
        pinch.current = pinchNow()
        schedule()
        return
      }
      if (touches.current.size > 2) return
    }
    const p = toWorld(e)
    if (e.button === 1 || e.button === 2 || tool === 'mao' || space.current) {
      drag.current = { mode: 'pan', last: p, sx: e.clientX, sy: e.clientY, moved: false }
      return
    }
    if (tool === 'pincel') {
      pushUndo()
      drag.current = { mode: 'paint', last: p, sx: e.clientX, sy: e.clientY, moved: false }
      paintLine(p, p)
      return
    }
    if (PATH_TOOLS[tool]) {
      draft.current = { id: uid(), kind: PATH_TOOLS[tool], pts: [p] }
      drag.current = { mode: 'path', last: p, sx: e.clientX, sy: e.clientY, moved: false }
      return
    }
    if (tool === 'texto') {
      pushUndo()
      const st = LABEL_STYLES.find((s) => s.id === labStyle)!
      const l: MapLabel = { id: uid(), x: p[0], y: p[1], text: DEFAULT_TEXT[labStyle], style: labStyle, size: st.size, rot: 0, placeId: null }
      setOverAndSave((o) => ({ ...o, labels: [...o.labels, l] }))
      setSel(l.id); setTool('selecionar')
      return
    }
    if (tool === 'simbolo') {
      pushUndo()
      const s: MapSymbol = { id: uid(), x: p[0], y: p[1], kind: symKind, ...(symKind === 'trecho' ? { v: piece } : {}), name: NAMELESS.includes(symKind) ? '' : SYMBOLS.find((k) => k.id === symKind)!.label, placeId: null }
      setOverAndSave((o) => ({ ...o, symbols: [...o.symbols, s] }))
      setSel(s.id)
      return
    }
    if (tool === 'selecionar') {
      const id = hit(p[0], p[1])
      setSel(id)
      if (id) { pushUndo(); drag.current = { mode: 'move', last: p, sx: e.clientX, sy: e.clientY, moved: false } }
      else drag.current = { mode: 'pan', last: p, sx: e.clientX, sy: e.clientY, moved: false }
    }
  }

  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (touches.current.has(e.pointerId)) touches.current.set(e.pointerId, [e.clientX, e.clientY])
    if (pinch.current) {
      if (touches.current.size < 2) return
      const a = pinch.current, b = pinchNow(), c = canvasRef.current!, r = c.getBoundingClientRect(), dpr = c.width / r.width, v = view.current
      const wx = ((a.cx - r.left) * dpr) / v.scale + v.ox, wy = ((a.cy - r.top) * dpr) / v.scale + v.oy
      const scale = clampScale((v.scale * b.d) / a.d)
      view.current = { scale, ox: wx - ((b.cx - r.left) * dpr) / scale, oy: wy - ((b.cy - r.top) * dpr) / scale }
      pinch.current = b
      schedule()
      return
    }
    // cursor do pincel
    const cur = cursorRef.current, c = canvasRef.current
    if (cur && c) {
      const r = c.getBoundingClientRect()
      const dpr = c.width / r.width
      const d = (size * 2 * view.current.scale) / dpr
      cur.style.width = cur.style.height = `${d}px`
      cur.style.transform = `translate(${e.clientX - r.left - d / 2}px, ${e.clientY - r.top - d / 2}px)`
      cur.style.opacity = tool === 'pincel' && !space.current ? '1' : '0'
    }
    const dr = drag.current
    if (!dr) return
    const p = toWorld(e)
    dr.moved = dr.moved || Math.hypot(e.clientX - dr.sx, e.clientY - dr.sy) > 3
    if (dr.mode === 'pan') {
      const v = view.current
      v.ox -= p[0] - dr.last[0]; v.oy -= p[1] - dr.last[1]
      schedule()
      return // last continua o mesmo ponto do mundo
    }
    if (dr.mode === 'paint') { paintLine(dr.last, p); dr.last = p; return }
    if (dr.mode === 'path' && draft.current) {
      const l = draft.current.pts[draft.current.pts.length - 1]
      if (Math.hypot(p[0] - l[0], p[1] - l[1]) > 6) { draft.current.pts.push(p); schedule() }
      return
    }
    if (dr.mode === 'move' && selRef.current) {
      const dx = p[0] - dr.last[0], dy = p[1] - dr.last[1]
      dr.last = p
      const id = selRef.current
      setOver((o) => {
        const n = {
          ...o,
          labels: o.labels.map((l) => (l.id === id ? { ...l, x: l.x + dx, y: l.y + dy } : l)),
          symbols: o.symbols.map((s) => (s.id === id ? { ...s, x: s.x + dx, y: s.y + dy } : s)),
          paths: o.paths.map((q) => (q.id === id ? { ...q, pts: q.pts.map(([x, y]) => [x + dx, y + dy] as [number, number]) } : q)),
        }
        overRef.current = n
        return n
      })
    }
  }

  const onUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    touches.current.delete(e.pointerId)
    if (pinch.current) { if (!touches.current.size) pinch.current = null; return }
    const dr = drag.current
    drag.current = null
    if (!dr) return
    if (dr.mode === 'paint') { setGeoVer((v) => v + 1); save() }
    if (dr.mode === 'path' && draft.current) {
      const p = draft.current
      draft.current = null
      if (p.pts.length >= 2) { pushUndo(); setOverAndSave((o) => ({ ...o, paths: [...o.paths, p] })) }
      schedule()
    }
    if (dr.mode === 'move') { if (dr.moved) save(); else undo.current.pop() }
  }

  const onWheel = useCallback((e: WheelEvent) => {
    e.preventDefault()
    const c = canvasRef.current!
    const r = c.getBoundingClientRect()
    const dpr = c.width / r.width
    const v = view.current
    const mx = (e.clientX - r.left) * dpr, my = (e.clientY - r.top) * dpr
    const wx = mx / v.scale + v.ox, wy = my / v.scale + v.oy
    const ns = clampScale(v.scale * Math.exp(-e.deltaY * 0.0015))
    view.current = { scale: ns, ox: wx - mx / ns, oy: wy - my / ns }
    schedule()
  }, [schedule])
  useEffect(() => {
    const c = canvasRef.current
    if (!c) return
    c.addEventListener('wheel', onWheel, { passive: false })
    return () => c.removeEventListener('wheel', onWheel)
  }, [onWheel, show3d])
  const zoomBy = (k: number) => {
    const c = canvasRef.current!
    const v = view.current
    const cx = c.width / 2 / v.scale + v.ox, cy = c.height / 2 / v.scale + v.oy
    const ns = clampScale(v.scale * k)
    view.current = { scale: ns, ox: cx - c.width / 2 / ns, oy: cy - c.height / 2 / ns }
    schedule()
  }

  const removeSel = useCallback(() => {
    const id = selRef.current
    if (!id) return
    pushUndo()
    setOverAndSave((o) => ({ ...o, labels: o.labels.filter((l) => l.id !== id), symbols: o.symbols.filter((s) => s.id !== id), paths: o.paths.filter((p) => p.id !== id) }))
    setSel(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      // Espaço navega, mas não rouba o acionamento de um botão com foco
      if (e.code === 'Space' && tag !== 'BUTTON') { space.current = true; e.preventDefault() }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) doRedo(); else doUndo() }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); doRedo() }
      if (e.key === 'Delete' || e.key === 'Backspace') removeSel()
      if (e.key === '[') setSize((s) => Math.max(6, s - 4))
      if (e.key === ']') setSize((s) => Math.min(140, s + 4))
    }
    const ku = (e: KeyboardEvent) => { if (e.code === 'Space') space.current = false }
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku)
    return () => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [removeSel, setSize])

  /* ---------- ações ---------- */
  const regenerate = () => {
    if (!window.confirm('Gerar um continente novo? O desenho atual pode ser recuperado com Desfazer.')) return
    pushUndo(); cells.current = generate(Math.floor(Math.random() * 9999)); cellsDirty.current = true; syncGeo(); setGeoVer((v) => v + 1); schedule(); save()
  }
  const clearAll = () => {
    if (!window.confirm('Voltar tudo para o mar? Dá para desfazer.')) return
    pushUndo(); cells.current = new Uint8Array(GW * GH); cellsDirty.current = true; syncGeo(); setGeoVer((v) => v + 1); schedule(); save()
  }
  const exportPng = () => {
    syncGeo()
    renderToCanvas(geo.current, overRef.current, nameRef.current, 3200).toBlob((b) => {
      if (b) { downloadBlob(b, `${nameRef.current || 'mapa'}.png`); toast('Mapa exportado em alta resolução (3200 × 2000).') }
    }, 'image/png')
  }

  const selLabel = over.labels.find((l) => l.id === sel)
  const selSym = over.symbols.find((s) => s.id === sel)
  const selPath = over.paths.find((p) => p.id === sel)
  const updLabel = (patch: Partial<MapLabel>) => setOverAndSave((o) => ({ ...o, labels: o.labels.map((l) => (l.id === sel ? { ...l, ...patch } : l)) }))
  const updSym = (patch: Partial<MapSymbol>) => setOverAndSave((o) => ({ ...o, symbols: o.symbols.map((s) => (s.id === sel ? { ...s, ...patch } : s)) }))
  const updPath = (patch: Partial<MapPath>) => setOverAndSave((o) => ({ ...o, paths: o.paths.map((p) => (p.id === sel ? { ...p, ...patch } : p)) }))

  const TOOLS: { id: Tool; label: string; icon: React.ReactNode }[] = [
    { id: 'pincel', label: 'Pincel', icon: <IconBrush width={17} /> },
    { id: 'estrada', label: 'Estrada', icon: <span className="mp-dots">···</span> },
    { id: 'fronteira', label: 'Fronteira', icon: <span className="mp-dash">- ·</span> },
    { id: 'texto', label: 'Nome', icon: <IconText width={17} /> },
    { id: 'simbolo', label: 'Símbolo', icon: <IconPin width={17} /> },
    { id: 'selecionar', label: 'Mover', icon: <IconCursor width={17} /> },
    { id: 'mao', label: 'Navegar', icon: <IconHand width={17} /> },
  ]

  return (
    <div className="mp">
      <aside className="mp-tools glass">
        <div className="mp-group">
          <div className="mp-h">Ferramentas</div>
          <div className="mp-toolgrid">
            {TOOLS.map((t) => (
              <button key={t.id} type="button" className={`mp-tool ${tool === t.id ? 'on' : ''}`} aria-pressed={tool === t.id} onClick={() => { setTool(t.id); setShow3d(false); if (t.id !== 'selecionar') setSel(null) }} title={t.label}>
                {t.icon}<span>{t.label}</span>
              </button>
            ))}
          </div>
        </div>
        {tool === 'pincel' && (
          <div className="mp-group">
            <div className="mp-h">Pincéis</div>
            <div className="mp-brushes">
              {BRUSHES.map((b) => (
                <button key={b.id} type="button" className={`mp-brush ${brush === b.id ? 'on' : ''}`} aria-pressed={brush === b.id} onClick={() => { setBrush(b.id); setShow3d(false) }} title={b.hint}>
                  <img src={previews[b.id]} alt="" width={40} height={40} /><span>{b.label}</span>
                </button>
              ))}
            </div>
            <p className="mp-hint">{BRUSHES.find((b) => b.id === brush)?.hint}</p>
            <label className="mp-range">Tamanho <input type="range" min={6} max={140} value={size} onChange={(e) => setSize(Number(e.target.value))} /><b>{size}</b></label>
          </div>
        )}
        {tool === 'simbolo' && (
          <div className="mp-group">
            <div className="mp-h">Símbolos</div>
            <SymbolGrid value={symKind} onPick={(k) => { setSymKind(k); setShow3d(false) }} previews={symPreviews} />
            {symKind === 'trecho' && <PieceGrid value={piece} onPick={setPiece} previews={pieces} />}
            <p className="mp-hint">{symKind === 'trecho' ? 'Escolha o trecho e toque no mapa. Depois gire e ajuste o tamanho ao lado.' : 'Toque no mapa para colocar.'}</p>
          </div>
        )}
        {tool === 'texto' && (
          <div className="mp-group">
            <div className="mp-h">Estilo do nome</div>
            <div className="mp-chips">{LABEL_STYLES.map((s) => <button key={s.id} type="button" className={`chip ${labStyle === s.id ? 'on' : ''}`} onClick={() => setLabStyle(s.id)}>{s.label}</button>)}</div>
            <p className="mp-hint">Clique no mapa onde o nome vai ficar.</p>
          </div>
        )}
        {PATH_TOOLS[tool] && <div className="mp-group"><p className="mp-hint">Arraste no mapa para traçar {tool === 'estrada' ? 'a estrada' : 'a fronteira'}.</p></div>}
        {tool === 'mao' && <div className="mp-group"><p className="mp-hint">Arraste para mover a vista. Use a roda do mouse para aproximar. Dica: segurar Espaço também navega.</p></div>}
      </aside>

      <section className="mp-center">
        <div className="mp-bar glass">
          <input className="input mp-name" value={name} onChange={(e) => { setName(e.target.value); save() }} aria-label="Nome do mapa" />
          <div className="row">
            <Pill size="small" variant="ghost" className="icon" onClick={doUndo} disabled={!undo.current.length} title="Desfazer (Ctrl+Z)"><IconUndo width={17} /></Pill>
            <Pill size="small" variant="ghost" className="icon" onClick={doRedo} disabled={!redo.current.length} title="Refazer (Ctrl+Y)"><IconRedo width={17} /></Pill>
            {!show3d && <>
              <Pill size="small" variant="ghost" className="icon" onClick={() => zoomBy(0.8)} title="Afastar">−</Pill>
              <Pill size="small" variant="ghost" onClick={fit} title="Ver o mapa inteiro">Encaixar</Pill>
              <Pill size="small" variant="ghost" className="icon" onClick={() => zoomBy(1.25)} title="Aproximar">+</Pill>
            </>}
            <Pill size="small" variant={show3d ? 'primary' : undefined} onClick={() => { syncGeo(); setShow3d((v) => !v) }}><IconCube width={16} /> {show3d ? 'Voltar a pintar' : 'Ver em 3D'}</Pill>
            {onExplore && <Pill size="small" onClick={onExplore} title="Marcadores, textos, linhas e áreas que abrem fichas"><IconPin width={16} /> Explorar</Pill>}
            <Pill size="small" onClick={exportPng} title="Baixar o mapa em PNG" aria-label="Baixar o mapa em PNG"><IconDownload width={16} /> <span className="mp-long">PNG</span></Pill>
          </div>
        </div>
        <div className={`mp-stage ${tool === 'mao' ? 'pan' : ''} ${tool === 'pincel' ? 'brush' : ''}`} ref={stageRef} onContextMenu={(e) => e.preventDefault()}>
          {show3d ? (
            <Suspense fallback={<div className="mp-loading">Erguendo montanhas…</div>}>
              <Map3D cells={cells.current} geo={geo.current} over={over} key={geoVer} />
            </Suspense>
          ) : (
            <>
              <canvas ref={canvasRef} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onPointerLeave={() => { if (cursorRef.current) cursorRef.current.style.opacity = '0' }} />
              <div className="mp-cursor" ref={cursorRef} />
            </>
          )}
        </div>
      </section>

      <aside className="mp-side glass">
        {selLabel ? (
          <div className="mp-group">
            <div className="mp-h">Nome no mapa</div>
            <input className="input" value={selLabel.text} onChange={(e) => updLabel({ text: e.target.value })} autoFocus />
            <div className="mp-chips">{LABEL_STYLES.map((s) => <button key={s.id} type="button" className={`chip ${selLabel.style === s.id ? 'on' : ''}`} onClick={() => updLabel({ style: s.id, size: s.size })}>{s.label}</button>)}</div>
            <label className="mp-range">Tamanho <input type="range" min={10} max={60} value={selLabel.size} onChange={(e) => updLabel({ size: Number(e.target.value) })} /><b>{selLabel.size}</b></label>
            <label className="mp-range">Inclinação <input type="range" min={-45} max={45} value={selLabel.rot} onChange={(e) => updLabel({ rot: Number(e.target.value) })} /><b>{selLabel.rot}°</b></label>
            <PlaceLink places={places} value={selLabel.placeId} onChange={(placeId) => updLabel({ placeId })} />
            <Pill size="small" variant="danger" onClick={removeSel}><IconTrash width={15} /> Remover</Pill>
          </div>
        ) : selSym ? (
          <div className="mp-group">
            <div className="mp-h">Símbolo</div>
            <input className="input" value={selSym.name} placeholder="Nome (opcional)" onChange={(e) => updSym({ name: e.target.value })} />
            <SymbolGrid value={selSym.kind} onPick={(kind) => updSym({ kind })} previews={symPreviews} />
            {selSym.kind === 'trecho' && <PieceGrid value={selSym.v ?? 0} onPick={(v) => updSym({ v })} previews={pieces} />}
            <label className="mp-range">Tamanho <input type="range" min={50} max={250} step={5} value={Math.round((selSym.size ?? 1) * 100)} onChange={(e) => updSym({ size: Number(e.target.value) / 100 })} /><b>{Math.round((selSym.size ?? 1) * 100)}%</b></label>
            <label className="mp-range">Girar <input type="range" min={-180} max={180} step={5} value={selSym.rot ?? 0} onChange={(e) => updSym({ rot: Number(e.target.value) })} /><b>{selSym.rot ?? 0}°</b></label>
            <PlaceLink places={places} value={selSym.placeId} onChange={(placeId) => updSym({ placeId, name: selSym.name || places.find((p) => p.id === placeId)?.name || '' })} />
            <Pill size="small" variant="danger" onClick={removeSel}><IconTrash width={15} /> Remover</Pill>
          </div>
        ) : selPath ? (
          <div className="mp-group">
            <div className="mp-h">Traçado</div>
            <div className="mp-chips">{(['estrada', 'fronteira', ...(selPath.kind === 'rio' ? ['rio'] : [])] as PathKind[]).map((k) => <button key={k} type="button" className={`chip ${selPath.kind === k ? 'on' : ''}`} onClick={() => updPath({ kind: k })}>{k === 'rio' ? 'Rio' : k === 'estrada' ? 'Estrada' : 'Fronteira'}</button>)}</div>
            <Pill size="small" variant="danger" onClick={removeSel}><IconTrash width={15} /> Remover</Pill>
          </div>
        ) : (
          <div className="mp-group">
            <div className="mp-h">Como desenhar</div>
            <ol className="mp-steps">
              <li>O mapa começa todo em <b>mar</b>.</li>
              <li>Pincel de <b>Terra</b>: desenhe o continente e as ilhas.</li>
              <li><b>Montanhas</b>, <b>Florestas</b>, <b>Neve</b>, <b>Vulcões</b>… só pintam sobre a terra.</li>
              <li><b>Mar</b> de novo abre baías; <b>Rio</b> escava água rasa na terra.</li>
              <li>Depois: estradas, nomes e símbolos.</li>
            </ol>
            <p className="mp-hint">Ctrl+Z desfaz · [ e ] mudam o pincel · Espaço + arrastar move a vista</p>
          </div>
        )}
        <div className="mp-group">
          <div className="mp-h">Aparência</div>
          {([['cor', 'Colorido'], ['ondas', 'Ondas do mar'], ['moldura', 'Moldura'], ['titulo', 'Título'], ['rosa', 'Rosa dos ventos'], ['escala', 'Escala']] as const).map(([k, l]) => (
            <label key={k} className="mp-check"><input type="checkbox" checked={over.opts[k] !== false} onChange={(e) => setOverAndSave((o) => ({ ...o, opts: { ...o.opts, [k]: e.target.checked } }))} /> {l}</label>
          ))}
        </div>
        <div className="mp-group">
          <div className="mp-h">Mapa</div>
          <div className="mp-col">
            <Pill size="small" onClick={regenerate}>Gerar continente</Pill>
            <Pill size="small" variant="ghost" onClick={clearAll}>Tudo água</Pill>
            <Pill size="small" variant="ghost" onClick={() => { if (window.confirm('Excluir este mapa?')) onDelete() }}><IconTrash width={15} /> Excluir mapa</Pill>
          </div>
        </div>
      </aside>
    </div>
  )
}

function PlaceLink({ places, value, onChange }: { places: { id: string; name: string }[]; value?: string | null; onChange: (id: string | null) => void }) {
  if (!places.length) return <p className="mp-hint">Crie Locais no Universo para ligar este ponto à ficha.</p>
  return (
    <label className="mp-field">Ligado à ficha
      <select className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value || null)}>
        <option value="">Nenhuma</option>
        {places.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
    </label>
  )
}

function SymbolGrid({ value, onPick, previews }: { value: SymbolKind; onPick: (k: SymbolKind) => void; previews: Record<SymbolKind, string> }) {
  return (
    <div className="mp-syms">
      {SYMBOLS.map((s) => (
        <button key={s.id} type="button" className={`mp-sym ${value === s.id ? 'on' : ''}`} aria-pressed={value === s.id} onClick={() => onPick(s.id)}>
          <img src={previews[s.id]} alt="" width={64} height={48} /><span>{s.label}</span>
        </button>
      ))}
    </div>
  )
}

function PieceGrid({ value, onPick, previews }: { value: number; onPick: (v: number) => void; previews: string[] }) {
  return (
    <div className="mp-syms" role="group" aria-label="Trecho de rio">
      {previews.map((src, v) => (
        <button key={v} type="button" className={`mp-sym ${value === v ? 'on' : ''}`} aria-pressed={value === v} aria-label={`Trecho ${v + 1}`} onClick={() => onPick(v)}>
          <img src={src} alt="" width={64} height={48} />
        </button>
      ))}
    </div>
  )
}
