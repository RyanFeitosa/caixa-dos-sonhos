import type { WbEnd, WbItem, WbShape } from '../../../lib/db'

export interface Pt { x: number; y: number }
export interface Box { x: number; y: number; w: number; h: number }

const POLY: Partial<Record<WbShape, [number, number][]>> = {
  triangulo: [[0.5, 0], [1, 1], [0, 1]],
  losango: [[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]],
}
const RECT: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]]

export const boxOf = (a: Pt, b: Pt): Box => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) })
export const center = (i: Box): Pt => ({ x: i.x + i.w / 2, y: i.y + i.h / 2 })
export const touches = (a: Box, b: Box) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y

/** Ponto da borda do item na direção de `to`, para a linha encostar na forma sem entrar nela. */
export function edge(i: WbItem, to: Pt, gap = 6): Pt {
  const c = i.shape === 'triangulo' ? { x: i.x + i.w / 2, y: i.y + i.h * 0.62 } : center(i)
  const dx = to.x - c.x, dy = to.y - c.y, len = Math.hypot(dx, dy)
  if (len < 1) return c
  let t = 0
  if (i.shape === 'elipse') t = 1 / Math.hypot(dx / (i.w / 2 || 1), dy / (i.h / 2 || 1))
  else {
    const poly = ((i.shape && POLY[i.shape]) || RECT).map(([px, py]) => ({ x: i.x + px * i.w, y: i.y + py * i.h }))
    for (let k = 0; k < poly.length; k++) {
      const p = poly[k], q = poly[(k + 1) % poly.length]
      const ex = q.x - p.x, ey = q.y - p.y, den = dx * ey - dy * ex
      if (Math.abs(den) < 1e-6) continue
      const s = ((p.x - c.x) * ey - (p.y - c.y) * ex) / den
      const u = ((p.x - c.x) * dy - (p.y - c.y) * dx) / den
      if (s > 0 && u >= -1e-6 && u <= 1 + 1e-6) t = Math.max(t, s)
    }
  }
  const k = Math.min(1, t + gap / len)
  return { x: c.x + dx * k, y: c.y + dy * k }
}

export interface LineGeo { x1: number; y1: number; x2: number; y2: number; cx: number; cy: number }

/** Pontas e ponto de controle de uma linha, já encostadas nos itens a que está presa. */
export function lineGeo(l: WbItem, byId: Map<string, WbItem>): LineGeo {
  const ia = l.a?.id ? byId.get(l.a.id) : undefined, ib = l.b?.id ? byId.get(l.b.id) : undefined
  const pa = ia ? center(ia) : (l.a as WbEnd), pb = ib ? center(ib) : (l.b as WbEnd)
  const dx = pb.x - pa.x, dy = pb.y - pa.y, len = Math.hypot(dx, dy) || 1
  const bend = l.curved ? Math.min(140, len * 0.25) : 0
  const c = { x: (pa.x + pb.x) / 2 - (dy / len) * bend, y: (pa.y + pb.y) / 2 + (dx / len) * bend }
  const s = ia ? edge(ia, c) : pa, e = ib ? edge(ib, c) : pb
  const m = l.curved ? c : { x: (s.x + e.x) / 2, y: (s.y + e.y) / 2 }
  return { x1: s.x, y1: s.y, x2: e.x, y2: e.y, cx: m.x, cy: m.y }
}
export const linePath = (g: LineGeo) => `M${g.x1},${g.y1} Q${g.cx},${g.cy} ${g.x2},${g.y2}`
export const lineMid = (g: LineGeo): Pt => ({ x: (g.x1 + 2 * g.cx + g.x2) / 4, y: (g.y1 + 2 * g.cy + g.y2) / 4 })
/** Lugar do rótulo: no meio da linha ou, se ela for curta demais, ao lado, para não cobrir a seta. */
export function labelPos(g: LineGeo, text: string): Pt {
  const m = lineMid(g), dx = g.x2 - g.x1, dy = g.y2 - g.y1, wide = text.length * 7 + 20
  if (Math.abs(dx) >= Math.abs(dy)) return Math.hypot(dx, dy) < wide + 50 ? { x: m.x, y: m.y - 22 } : m
  return Math.abs(dy) < 80 ? { x: m.x + wide / 2 + 10, y: m.y } : m
}
/** Ponta de seta em V, com a ponta em (x, y), vinda de (fx, fy). */
export function arrowHead(x: number, y: number, fx: number, fy: number, s = 13) {
  const a = Math.atan2(y - fy, x - fx)
  const p = (d: number) => `${x - s * Math.cos(a + d)},${y - s * Math.sin(a + d)}`
  return `M${p(0.45)} L${x},${y} L${p(-0.45)}`
}

/** Caixa que envolve um item (linhas incluídas). */
export function bounds(i: WbItem, byId: Map<string, WbItem>): Box {
  if (i.type !== 'linha') return i
  const g = lineGeo(i, byId)
  return boxOf({ x: g.x1, y: g.y1 }, { x: g.x2, y: g.y2 })
}

/** Transforma os pontos do lápis num item, com pontos relativos à caixa e sem excesso de detalhe. */
export function strokeOf(raw: Pt[]): Pick<WbItem, 'x' | 'y' | 'w' | 'h' | 'pts'> {
  const xs = raw.map((p) => p.x), ys = raw.map((p) => p.y)
  const x = Math.min(...xs), y = Math.min(...ys), w = Math.max(1, Math.max(...xs) - x), h = Math.max(1, Math.max(...ys) - y)
  const r = (n: number) => Math.round(n * 10000) / 10000
  return { x, y, w, h, pts: raw.map((p) => [r((p.x - x) / w), r((p.y - y) / h)]) }
}
export function smooth(ps: Pt[]): string {
  if (!ps.length) return ''
  if (ps.length < 3) return `M${ps[0].x},${ps[0].y} L${ps[ps.length - 1].x + 0.1},${ps[ps.length - 1].y}`
  let d = `M${ps[0].x},${ps[0].y}`
  for (let k = 1; k < ps.length - 1; k++) d += ` Q${ps[k].x},${ps[k].y} ${(ps[k].x + ps[k + 1].x) / 2},${(ps[k].y + ps[k + 1].y) / 2}`
  const e = ps[ps.length - 1]
  return `${d} L${e.x},${e.y}`
}
export const strokePts = (i: WbItem): Pt[] => (i.pts ?? []).map(([px, py]) => ({ x: i.x + px * i.w, y: i.y + py * i.h }))

const segDist = (p: Pt, a: Pt, b: Pt) => {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy
  const t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy)
}
/** A borracha encostou neste traço ou linha? */
export function near(i: WbItem, p: Pt, r: number, byId: Map<string, WbItem>): boolean {
  let ps: Pt[]
  if (i.type === 'traco') ps = strokePts(i)
  else if (i.type === 'linha') {
    const g = lineGeo(i, byId)
    ps = Array.from({ length: 17 }, (_, k) => { const t = k / 16, u = 1 - t; return { x: u * u * g.x1 + 2 * u * t * g.cx + t * t * g.x2, y: u * u * g.y1 + 2 * u * t * g.cy + t * t * g.y2 } })
  } else return false
  if (ps.length === 1) return Math.hypot(p.x - ps[0].x, p.y - ps[0].y) < r
  for (let k = 1; k < ps.length; k++) if (segDist(p, ps[k - 1], ps[k]) < r) return true
  return false
}
