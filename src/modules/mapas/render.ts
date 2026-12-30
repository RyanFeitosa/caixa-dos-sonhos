import { BRUSHES, CELL, GH, GW, H, T, W, blur, chaikin, chaikinOpen, contours, hash, indicator, isLand, loopsPath } from './terrain'
import { INK, PAPER, RIVER, drawSprite, sprites, type Sprite } from './sprites'

/* ---------- dados do mapa ---------- */
export type LabelStyle = 'reino' | 'regiao' | 'mar' | 'cidade'
export interface MapLabel { id: string; x: number; y: number; text: string; style: LabelStyle; size: number; rot: number; placeId?: string | null }
export type SymbolKind = 'cidade' | 'capital' | 'castelo' | 'torre' | 'ruina' | 'porto' | 'navio' | 'monstro'
export interface MapSymbol { id: string; x: number; y: number; kind: SymbolKind; name: string; placeId?: string | null }
export type PathKind = 'rio' | 'estrada' | 'fronteira'
export interface MapPath { id: string; kind: PathKind; pts: [number, number][] }
export interface MapOptions { moldura: boolean; rosa: boolean; escala: boolean; titulo: boolean }
export interface MapDraw { v: 1; cells: string; labels: MapLabel[]; symbols: MapSymbol[]; paths: MapPath[]; opts: MapOptions }

export const SYMBOLS: { id: SymbolKind; label: string }[] = [
  { id: 'cidade', label: 'Cidade' }, { id: 'capital', label: 'Capital' }, { id: 'castelo', label: 'Castelo' }, { id: 'torre', label: 'Torre' },
  { id: 'ruina', label: 'Ruínas' }, { id: 'porto', label: 'Porto' }, { id: 'navio', label: 'Navio' }, { id: 'monstro', label: 'Monstro marinho' },
]
export const LABEL_STYLES: { id: LabelStyle; label: string; size: number }[] = [
  { id: 'reino', label: 'Reino', size: 30 }, { id: 'regiao', label: 'Região', size: 19 }, { id: 'mar', label: 'Mar ou rio', size: 26 }, { id: 'cidade', label: 'Cidade', size: 15 },
]

/* ---------- geometria em cache (só refaz quando a grade muda) ---------- */
type Stamp = { s: Sprite; x: number; y: number; k: number }
export interface Geo {
  land: Path2D; coast: Path2D; shallow: Path2D | null; shore: Path2D | null; ripple1: Path2D; ripple2: Path2D
  tints: { path: Path2D; fill: string; alpha: number }[]
  stamps: Stamp[]
}

const TINT: Partial<Record<T, [string, number]>> = {
  [T.GELO]: ['#f3f6f4', 0.95], [T.DESERTO]: ['#ecd49a', 0.6], [T.PANTANO]: ['#c5c79a', 0.45],
  [T.FOGO]: ['#e0905e', 0.45], [T.VULCAO]: ['#a98a74', 0.35], [T.FLORESTA]: ['#d9d0a6', 0.35],
}

/**
 * Como cada pincel espalha seus carimbos: um a cada dx × dy células, com chance p.
 * `slack` = quanto o desenho pode passar da borda pintada (unidades do mapa).
 */
const RULES: Partial<Record<number, { set: 'montanha' | 'colina' | 'arvore' | 'vulcao' | 'pantano' | 'neve' | 'fogo'; dx: number; dy: number; p: number; slack: number }>> = {
  [T.FLORESTA]: { set: 'arvore', dx: 2, dy: 2, p: 0.86, slack: 5 },
  [T.MONTANHA]: { set: 'montanha', dx: 5, dy: 3, p: 0.95, slack: 8 },
  [T.COLINAS]: { set: 'colina', dx: 6, dy: 3, p: 0.8, slack: 5 },
  [T.GELO]: { set: 'neve', dx: 7, dy: 4, p: 0.8, slack: 2 },
  [T.VULCAO]: { set: 'vulcao', dx: 9, dy: 6, p: 0.95, slack: 12 },
  [T.PANTANO]: { set: 'pantano', dx: 5, dy: 3, p: 0.8, slack: 4 },
  [T.FOGO]: { set: 'fogo', dx: 5, dy: 4, p: 0.85, slack: 6 },
}

function strokeLoops(loops: [number, number][][]): Path2D {
  return loopsPath(loops.map((l) => (l.length > 8 ? chaikin(l, 1) : l)))
}

export function buildGeo(cells: Uint8Array): Geo {
  const landI = indicator(cells, isLand)
  const f = blur(landI, 1, 2)
  // rios: canal nítido mesmo com pincel fino (o desfoque sozinho fecharia traços de 1 ou 2 células)
  const hasRiver = cells.includes(T.RIO)
  let shallow: Path2D | null = null, shore: Path2D | null = null
  if (hasRiver) {
    const riverI = indicator(cells, (t) => t === T.RIO)
    const r = blur(riverI, 1, 1)
    const near = blur(riverI, 2, 1)
    const wet = new Float32Array(f.length)
    for (let k = 0; k < f.length; k++) {
      const v = Math.min(1, r[k] * 1.25)
      // junto ao mar o canal não empurra a costa: só escava a terra
      f[k] = Math.min(f[k], 1 - v)
      // o raso passa um pouco por baixo da terra vizinha, para não sobrar fresta na margem
      wet[k] = near[k] > 0 && landI[k] ? 1 : v
    }
    shallow = strokeLoops(contours(blur(wet, 1, 1), 0.5))
    shore = strokeLoops(contours(blur(f, 1, 1), 0.2).filter((l) => l.length > 24))
  }
  const loops = contours(f, 0.5)
  const land = strokeLoops(loops)
  // as ondas do mar seguem a costa, sem entrar nos rios
  const f2 = blur(hasRiver ? indicator(cells, (t) => t !== T.AGUA) : landI, 3, 3)
  const ripple1 = strokeLoops(contours(f2, 0.2))
  const ripple2 = strokeLoops(contours(f2, 0.07))

  const tints: Geo['tints'] = []
  for (const [k, v] of Object.entries(TINT)) {
    const t = Number(k)
    if (!cells.includes(t)) continue
    const fi = blur(indicator(cells, (x) => x === t), 1, 2)
    tints.push({ path: strokeLoops(contours(fi, 0.45)), fill: v![0], alpha: v![1] })
  }

  // carimbos
  const sp = sprites()
  const stamps: Stamp[] = []
  const at = (i: number, j: number) => (i < 0 || j < 0 || i >= GW || j >= GH ? T.AGUA : cells[j * GW + i])
  const inner = (i: number, j: number) => i >= 0 && j >= 0 && i < GW && j < GH && f[(j + 1) * (GW + 2) + i + 1] > 0.62
  const pick = <X,>(arr: X[], i: number, j: number, s: number) => arr[Math.floor(hash(i, j, s) * arr.length) % arr.length]
  /** Folga na horizontal (em unidades do mapa) até acabar este terreno. */
  const room = (i: number, j: number, t: number, max = 6) => {
    let l = 0, r = 0
    while (l < max && at(i - l - 1, j) === t) l++
    while (r < max && at(i + r + 1, j) === t) r++
    return (Math.min(l, r) + 0.5) * CELL
  }
  /** Um desenho que caiba no espaço: grandes no miolo, pequenos nas bordas. `arr` vem do mais largo ao mais estreito. */
  const fitting = (arr: Sprite[], i: number, j: number, t: number, slack: number): Sprite => {
    const free = room(i, j, t) + slack
    const ok = arr.filter((s) => s.w / 2 <= free)
    if (!ok.length) return arr[arr.length - 1]
    // sorteia entre os maiores que cabem, com alguma chance dos pequenos
    const h = hash(i, j, 7)
    return ok[Math.floor(h * h * ok.length) % ok.length]
  }
  const stamped = new Uint8Array(GW * GH)
  const put = (t: number, i: number, j: number) => {
    const rule = RULES[t]!
    stamped[j * GW + i] = 1
    stamps.push({
      s: fitting(sp[rule.set], i, j, t, rule.slack), k: 0.88 + hash(i, j, 5) * 0.24,
      x: (i + 0.5 + (hash(i, j, 1) - 0.5) * 0.8) * CELL, y: (j + 0.5 + (hash(i, j, 2) - 0.5) * 0.8) * CELL,
    })
  }
  for (const [key, rule] of Object.entries(RULES)) {
    const t = Number(key)
    if (!rule || !cells.includes(t)) continue
    // malha com sorteio dentro de cada quadro: fica natural e não muda quando se pinta em outro canto
    for (let bj = 0, row = 0; bj < GH; bj += rule.dy, row++) {
      for (let bi = row % 2 ? -Math.floor(rule.dx / 2) : 0; bi < GW; bi += rule.dx) {
        if (hash(bi, bj, 3 + t) > rule.p) continue
        const i = bi + Math.floor(hash(bi, bj, 40 + t) * rule.dx * 0.7), j = Math.min(GH - 1, bj + Math.floor(hash(bi, bj, 60 + t) * rule.dy * 0.7))
        if (at(i, j) === t && inner(i, j)) put(t, i, j)
      }
    }
  }
  // um toque pequeno do pincel sempre deixa pelo menos um desenho
  const seen = new Uint8Array(GW * GH)
  for (let k = 0; k < cells.length; k++) {
    const t = cells[k]
    if (seen[k] || !RULES[t]) continue
    const comp = [k]; seen[k] = 1
    let has = false, si = 0, sj = 0
    for (let q = 0; q < comp.length; q++) {
      const c = comp[q], i = c % GW, j = (c - i) / GW
      if (stamped[c]) has = true
      si += i; sj += j
      if (i > 0 && !seen[c - 1] && cells[c - 1] === t) { seen[c - 1] = 1; comp.push(c - 1) }
      if (i < GW - 1 && !seen[c + 1] && cells[c + 1] === t) { seen[c + 1] = 1; comp.push(c + 1) }
      if (j > 0 && !seen[c - GW] && cells[c - GW] === t) { seen[c - GW] = 1; comp.push(c - GW) }
      if (j < GH - 1 && !seen[c + GW] && cells[c + GW] === t) { seen[c + GW] = 1; comp.push(c + GW) }
    }
    if (has || comp.length < 3) continue
    const i = Math.round(si / comp.length), j = Math.round(sj / comp.length)
    if (at(i, j) === t) put(t, i, j)
  }
  // deserto: dunas e areia pontilhada
  if (cells.includes(T.DESERTO)) {
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
      if (cells[j * GW + i] !== T.DESERTO || !inner(i, j)) continue
      const x = (i + hash(i, j, 1)) * CELL, y = (j + hash(i, j, 2)) * CELL
      if (i % 4 === 0 && j % 3 === 0) stamps.push({ s: pick(sp.dune, i, j, 18), x, y, k: 1 + hash(i, j, 19) * 0.4 })
      else if (hash(i, j, 20) < 0.35) stamps.push({ s: pick(sp.dots, i, j, 21), x, y, k: 1 })
    }
  }
  stamps.sort((a, b) => a.y - b.y)
  return { land, coast: land, shallow, shore, ripple1, ripple2, tints, stamps }
}

/* ---------- papel ---------- */
let grain: HTMLCanvasElement | null = null
function grainCanvas(): HTMLCanvasElement {
  if (grain) return grain
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  const img = g.createImageData(256, 256)
  for (let i = 0; i < 256 * 256; i++) {
    const n = hash(i % 256, Math.floor(i / 256), 5)
    img.data[i * 4] = 80; img.data[i * 4 + 1] = 55; img.data[i * 4 + 2] = 25; img.data[i * 4 + 3] = n * 22
  }
  g.putImageData(img, 0, 0)
  grain = c
  return c
}

/* ---------- símbolos ---------- */
function drawSymbol(g: CanvasRenderingContext2D, s: MapSymbol, sel: boolean) {
  g.save()
  g.translate(s.x, s.y)
  g.strokeStyle = INK; g.fillStyle = INK; g.lineWidth = 1.4; g.lineCap = 'round'; g.lineJoin = 'round'
  const tower = (x: number, w: number, h: number) => {
    g.fillRect(x - w / 2, -h, w, h)
    for (let k = 0; k < 3; k++) g.fillRect(x - w / 2 + k * (w / 2.5), -h - 2.5, w / 5, 2.5)
  }
  switch (s.kind) {
    case 'cidade':
      g.beginPath(); g.arc(0, 0, 4.2, 0, Math.PI * 2); g.fillStyle = PAPER; g.fill(); g.stroke()
      g.beginPath(); g.arc(0, 0, 1.6, 0, Math.PI * 2); g.fillStyle = INK; g.fill()
      break
    case 'capital': {
      g.beginPath()
      for (let k = 0; k < 10; k++) { const r = k % 2 ? 3 : 7.5; const a = (k / 10) * Math.PI * 2 - Math.PI / 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r) }
      g.closePath(); g.fill()
      break
    }
    case 'castelo':
      tower(-7, 5, 12); tower(7, 5, 12); g.fillRect(-5, -8, 10, 8); tower(0, 6, 17)
      g.fillStyle = PAPER; g.beginPath(); g.arc(0, 0, 2, Math.PI, 0); g.fill()
      g.fillStyle = INK; g.beginPath(); g.moveTo(0, -20); g.lineTo(0, -27); g.stroke()
      g.beginPath(); g.moveTo(0, -27); g.lineTo(5, -25); g.lineTo(0, -23); g.fill()
      g.beginPath(); g.moveTo(-13, 1); g.lineTo(13, 1); g.stroke()
      break
    case 'torre':
      g.beginPath(); g.moveTo(-4, 0); g.lineTo(-3, -18); g.lineTo(3, -18); g.lineTo(4, 0); g.closePath(); g.fill()
      g.beginPath(); g.moveTo(-5, -18); g.lineTo(0, -26); g.lineTo(5, -18); g.closePath(); g.fill()
      g.fillStyle = PAPER; g.fillRect(-1, -14, 2, 3)
      break
    case 'ruina':
      g.lineWidth = 1.6
      g.beginPath(); g.moveTo(-9, 0); g.lineTo(-9, -10); g.moveTo(-4, 0); g.lineTo(-4, -14); g.lineTo(-1, -12); g.moveTo(3, 0); g.lineTo(3, -7); g.moveTo(8, 0); g.lineTo(8, -11)
      g.moveTo(-12, 1); g.lineTo(12, 1); g.stroke()
      g.fillRect(-7, -1, 3, 1.5); g.fillRect(5, -2, 2, 2)
      break
    case 'porto':
      g.beginPath(); g.arc(0, -3, 6, 0.2, Math.PI - 0.2); g.stroke()
      g.beginPath(); g.moveTo(0, 3); g.lineTo(0, -13); g.moveTo(-4, -9); g.lineTo(4, -9); g.stroke()
      g.beginPath(); g.arc(0, -14.5, 1.8, 0, Math.PI * 2); g.stroke()
      break
    case 'navio':
      g.beginPath(); g.moveTo(-12, -2); g.quadraticCurveTo(0, 6, 12, -2); g.lineTo(-12, -2); g.fillStyle = INK; g.fill()
      g.beginPath(); g.moveTo(0, -2); g.lineTo(0, -22); g.stroke()
      g.beginPath(); g.moveTo(1, -20); g.quadraticCurveTo(10, -13, 1, -5); g.closePath(); g.fillStyle = PAPER; g.fill(); g.stroke()
      g.beginPath(); g.moveTo(-1, -18); g.quadraticCurveTo(-8, -12, -1, -6); g.closePath(); g.fill(); g.stroke()
      g.lineWidth = 0.7; g.beginPath(); g.moveTo(-15, 2); g.quadraticCurveTo(-10, 0, -6, 2); g.moveTo(6, 2); g.quadraticCurveTo(10, 0, 15, 2); g.stroke()
      break
    case 'monstro':
      g.lineWidth = 1.5
      g.beginPath(); g.moveTo(-22, 0); g.bezierCurveTo(-18, -10, -12, -10, -9, 0); g.stroke()
      g.beginPath(); g.moveTo(-4, 0); g.bezierCurveTo(0, -12, 6, -12, 9, 0); g.stroke()
      g.beginPath(); g.moveTo(12, 0); g.bezierCurveTo(14, -8, 20, -12, 24, -9); g.quadraticCurveTo(26, -6, 22, -5); g.stroke()
      g.beginPath(); g.arc(22.5, -8.5, 0.8, 0, Math.PI * 2); g.fill()
      g.lineWidth = 0.7
      for (const x of [-24, -12, -7, 10]) { g.beginPath(); g.moveTo(x, 1.5); g.quadraticCurveTo(x + 3, 0, x + 6, 1.5); g.stroke() }
      break
  }
  if (s.name) {
    g.font = `italic 500 13px "EB Garamond", serif`
    g.textAlign = 'center'; g.textBaseline = 'top'
    g.lineWidth = 3.5; g.strokeStyle = 'rgba(241,230,203,0.85)'; g.strokeText(s.name, 0, 7)
    g.fillStyle = INK; g.fillText(s.name, 0, 7)
  }
  if (sel) { g.strokeStyle = '#b8381f'; g.lineWidth = 1.2; g.setLineDash([3, 3]); g.strokeRect(-26, -30, 52, 52); g.setLineDash([]) }
  g.restore()
}

function labelFont(l: MapLabel) {
  switch (l.style) {
    case 'reino': return { font: `600 ${l.size}px "Cinzel", serif`, spacing: l.size * 0.32, upper: true }
    case 'regiao': return { font: `600 ${l.size}px "Cinzel", serif`, spacing: l.size * 0.25, upper: true }
    case 'mar': return { font: `italic 500 ${l.size}px "Cormorant Garamond", serif`, spacing: l.size * 0.45, upper: false }
    default: return { font: `500 ${l.size}px "EB Garamond", serif`, spacing: 0.5, upper: false }
  }
}
export function labelBox(g: CanvasRenderingContext2D, l: MapLabel) {
  const f = labelFont(l)
  g.font = f.font
  const t = f.upper ? l.text.toUpperCase() : l.text
  let w = 0
  for (const ch of t) w += g.measureText(ch).width + f.spacing
  return { w: w - f.spacing, h: l.size, text: t, f }
}
function drawLabel(g: CanvasRenderingContext2D, l: MapLabel, sel: boolean) {
  const { w, text, f } = labelBox(g, l)
  g.save()
  g.translate(l.x, l.y); g.rotate((l.rot * Math.PI) / 180)
  g.font = f.font; g.textBaseline = 'middle'; g.textAlign = 'left'
  let x = -w / 2
  for (const ch of text) {
    const cw = g.measureText(ch).width
    g.lineWidth = Math.max(3, l.size * 0.22); g.strokeStyle = 'rgba(241,230,203,0.8)'; g.lineJoin = 'round'
    g.strokeText(ch, x, 0)
    g.fillStyle = l.style === 'mar' ? '#4a3a28' : INK
    g.fillText(ch, x, 0)
    x += cw + f.spacing
  }
  if (sel) { g.strokeStyle = '#b8381f'; g.lineWidth = 1.2; g.setLineDash([3, 3]); g.strokeRect(-w / 2 - 6, -l.size * 0.75, w + 12, l.size * 1.5); g.setLineDash([]) }
  g.restore()
}

function drawPath(g: CanvasRenderingContext2D, p: MapPath, sel: boolean) {
  if (p.pts.length < 2) return
  const pts = chaikinOpen(p.pts, 3)
  g.save()
  g.lineCap = 'round'; g.lineJoin = 'round'
  if (p.kind === 'rio') {
    // traço que engrossa em direção à foz
    g.strokeStyle = '#3d3022'
    for (let i = 1; i < pts.length; i++) {
      g.lineWidth = 0.7 + (i / pts.length) * 2
      g.beginPath(); g.moveTo(pts[i - 1][0], pts[i - 1][1]); g.lineTo(pts[i][0], pts[i][1]); g.stroke()
    }
  } else {
    const path = new Path2D()
    path.moveTo(pts[0][0], pts[0][1])
    for (const q of pts) path.lineTo(q[0], q[1])
    if (p.kind === 'estrada') {
      g.strokeStyle = INK; g.lineWidth = 2.2; g.setLineDash([0.1, 6]); g.stroke(path)
    } else {
      g.strokeStyle = 'rgba(176,74,52,0.22)'; g.lineWidth = 10; g.stroke(path)
      g.strokeStyle = '#a5432c'; g.lineWidth = 1.6; g.setLineDash([10, 4, 2, 4]); g.stroke(path)
    }
  }
  if (sel) {
    g.setLineDash([3, 3]); g.strokeStyle = '#b8381f'; g.lineWidth = 1
    const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1])
    g.strokeRect(Math.min(...xs) - 6, Math.min(...ys) - 6, Math.max(...xs) - Math.min(...xs) + 12, Math.max(...ys) - Math.min(...ys) + 12)
  }
  g.restore()
}

/* ---------- moldura, rosa dos ventos, escala, título ---------- */
function drawFrame(g: CanvasRenderingContext2D) {
  g.save()
  g.strokeStyle = INK
  g.lineWidth = 3; g.strokeRect(14, 14, W - 28, H - 28)
  g.lineWidth = 1; g.strokeRect(24, 24, W - 48, H - 48)
  // cantos com volutas
  const corner = (x: number, y: number, sx: number, sy: number) => {
    g.save(); g.translate(x, y); g.scale(sx, sy)
    g.lineWidth = 1.6
    g.beginPath(); g.moveTo(10, 46); g.bezierCurveTo(10, 20, 20, 10, 46, 10); g.stroke()
    g.beginPath(); g.arc(18, 18, 7, 0, Math.PI * 2); g.stroke()
    g.beginPath(); g.arc(18, 18, 2.5, 0, Math.PI * 2); g.fillStyle = INK; g.fill()
    g.beginPath(); g.moveTo(46, 10); g.bezierCurveTo(56, 10, 60, 18, 52, 22); g.bezierCurveTo(48, 24, 46, 20, 49, 18); g.stroke()
    g.beginPath(); g.moveTo(10, 46); g.bezierCurveTo(10, 56, 18, 60, 22, 52); g.bezierCurveTo(24, 48, 20, 46, 18, 49); g.stroke()
    g.restore()
  }
  corner(14, 14, 1, 1); corner(W - 14, 14, -1, 1); corner(14, H - 14, 1, -1); corner(W - 14, H - 14, -1, -1)
  g.restore()
}
function drawRose(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  g.save(); g.translate(x, y)
  g.strokeStyle = INK; g.lineWidth = 1
  g.beginPath(); g.arc(0, 0, r * 0.62, 0, Math.PI * 2); g.stroke()
  g.beginPath(); g.arc(0, 0, r * 0.68, 0, Math.PI * 2); g.stroke()
  for (let k = 0; k < 32; k++) { const a = (k / 32) * Math.PI * 2; g.beginPath(); g.moveTo(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62); g.lineTo(Math.cos(a) * r * 0.68, Math.sin(a) * r * 0.68); g.stroke() }
  const point = (a: number, len: number, wid: number) => {
    g.save(); g.rotate(a)
    g.beginPath(); g.moveTo(0, -len); g.lineTo(wid, 0); g.lineTo(0, 0); g.closePath(); g.fillStyle = INK; g.fill()
    g.beginPath(); g.moveTo(0, -len); g.lineTo(-wid, 0); g.lineTo(0, 0); g.closePath(); g.fillStyle = PAPER; g.fill(); g.stroke()
    g.restore()
  }
  for (let k = 0; k < 8; k++) point((k * Math.PI) / 4 + Math.PI / 8, r * 0.55, r * 0.07)
  for (let k = 0; k < 4; k++) point((k * Math.PI) / 2, r, r * 0.12)
  g.font = `600 ${r * 0.22}px "Cinzel", serif`; g.textAlign = 'center'; g.textBaseline = 'bottom'; g.fillStyle = INK
  g.fillText('N', 0, -r - 3)
  g.restore()
}
function drawScale(g: CanvasRenderingContext2D, x: number, y: number) {
  g.save(); g.translate(x, y)
  const seg = 40
  for (let k = 0; k < 4; k++) { g.fillStyle = k % 2 ? PAPER : INK; g.fillRect(k * seg, 0, seg, 7) }
  g.strokeStyle = INK; g.lineWidth = 1; g.strokeRect(0, 0, seg * 4, 7)
  g.font = `500 11px "Cinzel", serif`; g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'top'
  g.fillText('0', 0, 11); g.fillText('100', seg * 2, 11); g.fillText('200', seg * 4, 11)
  g.font = `italic 500 15px "Cormorant Garamond", serif`; g.textAlign = 'left'; g.textBaseline = 'middle'
  g.fillText('léguas', seg * 4 + 8, 3)
  g.restore()
}
function drawTitle(g: CanvasRenderingContext2D, name: string) {
  g.save()
  g.font = `600 30px "Cinzel", serif`
  const t = name.toUpperCase()
  let w = 0
  for (const ch of t) w += g.measureText(ch).width + 7
  const x = 52, y = 46, bw = w + 50, bh = 52
  g.fillStyle = 'rgba(241,230,203,0.92)'; g.fillRect(x, y, bw, bh)
  g.strokeStyle = INK; g.lineWidth = 1.6; g.strokeRect(x, y, bw, bh); g.lineWidth = 0.8; g.strokeRect(x + 5, y + 5, bw - 10, bh - 10)
  g.fillStyle = INK; g.textBaseline = 'middle'
  let cx = x + 25
  for (const ch of t) { g.fillText(ch, cx, y + bh / 2 + 1); cx += g.measureText(ch).width + 7 }
  g.restore()
}

/* ---------- desenho completo ---------- */
export interface View { scale: number; ox: number; oy: number }
export interface RenderOpts { name: string; selected?: string | null; draft?: MapPath | null }

export function render(g: CanvasRenderingContext2D, geo: Geo, d: Omit<MapDraw, 'cells'>, view: View, o: RenderOpts) {
  const cw = g.canvas.width, ch = g.canvas.height
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.fillStyle = '#1b140f'; g.fillRect(0, 0, cw, ch)
  g.setTransform(view.scale, 0, 0, view.scale, -view.ox * view.scale, -view.oy * view.scale)

  // mar (papel mais escuro) + vinheta + grão
  g.fillStyle = '#d8c8a2'; g.fillRect(0, 0, W, H)
  const vg = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.65)
  vg.addColorStop(0, 'rgba(255,248,230,0.25)'); vg.addColorStop(1, 'rgba(120,90,50,0.28)')
  g.fillStyle = vg; g.fillRect(0, 0, W, H)

  // ondas do litoral
  g.lineJoin = 'round'
  g.strokeStyle = 'rgba(60,45,30,0.42)'; g.lineWidth = 0.9; g.stroke(geo.ripple1)
  g.strokeStyle = 'rgba(60,45,30,0.25)'; g.lineWidth = 0.8; g.stroke(geo.ripple2)

  // terra
  g.strokeStyle = 'rgba(246,238,218,0.45)'; g.lineWidth = 9; g.stroke(geo.coast)
  // rios: a mesma água do mar, só que rasa (mais clara), por baixo da terra
  if (geo.shallow) {
    g.fillStyle = RIVER; g.fill(geo.shallow, 'evenodd')
    if (geo.shore) { g.save(); g.clip(geo.shallow, 'evenodd'); g.strokeStyle = 'rgba(60,45,30,0.32)'; g.lineWidth = 0.8; g.stroke(geo.shore); g.restore() }
  }
  g.fillStyle = PAPER; g.fill(geo.land, 'evenodd')
  g.save(); g.clip(geo.land, 'evenodd')
  for (const t of geo.tints) { g.globalAlpha = t.alpha; g.fillStyle = t.fill; g.fill(t.path, 'evenodd') }
  g.globalAlpha = 1
  g.restore()

  // grão do papel por cima de tudo que é chão
  const pat = g.createPattern(grainCanvas(), 'repeat')
  if (pat) { g.fillStyle = pat; g.fillRect(0, 0, W, H) }

  // litoral
  g.strokeStyle = INK; g.lineWidth = 2; g.stroke(geo.coast)

  // rios por baixo dos carimbos
  for (const p of d.paths) if (p.kind === 'rio') drawPath(g, p, o.selected === p.id)

  // carimbos (só os visíveis)
  const vx0 = view.ox - 40, vy0 = view.oy - 10, vx1 = view.ox + cw / view.scale + 40, vy1 = view.oy + ch / view.scale + 60
  for (const s of geo.stamps) {
    if (s.x < vx0 || s.x > vx1 || s.y < vy0 || s.y > vy1) continue
    drawSprite(g, s.s, s.x, s.y, s.k, view.scale)
  }

  for (const p of d.paths) if (p.kind !== 'rio') drawPath(g, p, o.selected === p.id)
  if (o.draft) drawPath(g, o.draft, false)
  for (const s of d.symbols) drawSymbol(g, s, o.selected === s.id)
  for (const l of d.labels) drawLabel(g, l, o.selected === l.id)

  if (d.opts.rosa) drawRose(g, W - 150, H - 230, 70)
  if (d.opts.escala) drawScale(g, W - 300, H - 80)
  if (d.opts.titulo && o.name) drawTitle(g, o.name)
  if (d.opts.moldura) drawFrame(g)
}

/** Renderiza o mapa inteiro num canvas novo (exportar, miniatura, textura 3D). */
export function renderToCanvas(geo: Geo, d: Omit<MapDraw, 'cells'>, name: string, px: number, withOverlays = true): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = px; c.height = Math.round((px * H) / W)
  const g = c.getContext('2d')!
  const dd = withOverlays ? d : { ...d, labels: [], symbols: [], opts: { moldura: false, rosa: false, escala: false, titulo: false } }
  render(g, geo, dd, { scale: px / W, ox: 0, oy: 0 }, { name })
  return c
}

export const DEFAULT_OPTS: MapOptions = { moldura: true, rosa: true, escala: true, titulo: true }
export const brushLabel = (t: number) => BRUSHES.find((b) => b.id === t)?.label ?? ''

/** Altura do terreno por célula (para a visão 3D). */
export function heights(cells: Uint8Array): Float32Array {
  const base: Record<number, number> = { 0: -0.5, 1: 0.12, 2: 0.2, 3: 1.25, 4: 0.45, 5: 0.3, 6: 1.5, 7: 0.14, 8: 0.06, 9: 0.18, 10: -0.14 }
  const fw = GW + 2
  const f = new Float32Array(fw * (GH + 2))
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) f[(j + 1) * fw + i + 1] = base[cells[j * GW + i]] ?? 0
  // suaviza e põe rugosidade nos picos
  const b = blur(f, 1, 2)
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const k = (j + 1) * fw + i + 1
    const t = cells[j * GW + i]
    const rough = t === T.MONTANHA || t === T.VULCAO ? hash(i, j, 77) * 0.55 : t === T.COLINAS ? hash(i, j, 78) * 0.12 : 0
    b[k] += rough
  }
  return blur(b, 1, 1)
}
