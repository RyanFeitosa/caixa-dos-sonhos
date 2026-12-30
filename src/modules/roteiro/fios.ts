import type { PlotCard, PlotLink } from '../../lib/db'

export interface Caixa { x: number; y: number; w: number; h: number }
export type Lado = 0 | 1 | 2 | 3 // cima, direita, baixo, esquerda
const NX = [0, 1, 0, -1], NY = [-1, 0, 1, 0]
export const LADOS: Lado[] = [0, 1, 2, 3]
export const ponto = (b: Caixa, l: Lado) => ({ x: b.x + b.w * [0.5, 1, 0.5, 0][l], y: b.y + b.h * [0, 0.5, 1, 0.5][l] })

function bezier(a: { x: number; y: number }, la: Lado, b: { x: number; y: number }, lb: Lado) {
  const d = Math.hypot(b.x - a.x, b.y - a.y), f = Math.min(170, Math.max(36, d * 0.42))
  const c1 = { x: a.x + NX[la] * f, y: a.y + NY[la] * f }, c2 = { x: b.x + NX[lb] * f, y: b.y + NY[lb] * f }
  return { d: `M${a.x},${a.y} C${c1.x},${c1.y} ${c2.x},${c2.y} ${b.x},${b.y}`, mx: (a.x + 3 * c1.x + 3 * c2.x + b.x) / 8, my: (a.y + 3 * c1.y + 3 * c2.y + b.y) / 8 }
}

/** Curva entre dois cards, saindo dos lados que ficam frente a frente. */
export function fio(a: Caixa, b: Caixa) {
  let best: [Lado, Lado] = [1, 3], min = Infinity
  for (const la of LADOS) for (const lb of LADOS) {
    const p = ponto(a, la), q = ponto(b, lb), dx = q.x - p.x, dy = q.y - p.y
    // sair de costas para o outro card dá volta: pesa contra
    const back = Math.max(0, -(dx * NX[la] + dy * NY[la])) + Math.max(0, dx * NX[lb] + dy * NY[lb])
    const s = Math.hypot(dx, dy) + back * 2
    if (s < min) { min = s; best = [la, lb] }
  }
  return bezier(ponto(a, best[0]), best[0], ponto(b, best[1]), best[1])
}
/** Fio que ainda está sendo puxado, até a ponta do dedo. */
export function fioSolto(a: Caixa, lado: Lado, to: { x: number; y: number }) {
  const p = ponto(a, lado), dx = to.x - p.x, dy = to.y - p.y
  const chega: Lado = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 3 : 1) : dy > 0 ? 0 : 2
  return bezier(p, lado, to, chega).d
}

/** Põe os cards em colunas, na ordem dos fios (causa à esquerda, consequência à direita). Os soltos vão embaixo. */
export function arranjar(cards: PlotCard[], links: PlotLink[], size: (id: string) => { w: number; h: number }): Map<string, { x: number; y: number }> {
  const ids = new Set(cards.map((c) => c.id))
  const ls = links.filter((l) => ids.has(l.from) && ids.has(l.to) && l.from !== l.to)
  const tied = new Set(ls.flatMap((l) => [l.from, l.to]))
  const col = new Map<string, number>([...tied].map((id) => [id, 0]))
  // caminho mais longo, com limite de voltas para não girar em círculos
  for (let i = 0; i < tied.size; i++) {
    let moved = false
    for (const l of ls) if (col.get(l.to)! <= col.get(l.from)! && col.get(l.from)! + 1 < tied.size) { col.set(l.to, col.get(l.from)! + 1); moved = true }
    if (!moved) break
  }
  const used = [...new Set(col.values())].sort((a, b) => a - b)
  const out = new Map<string, { x: number; y: number }>()
  const mid = new Map<string, number>()
  // enredo comprido quebra em faixas, como linhas de um texto, para caber na tela
  const porFaixa = used.length > 5 ? Math.max(3, Math.min(5, Math.ceil(Math.sqrt(used.length * 1.8)))) : used.length
  let x = 0, wideX = 0, low = 0
  for (let i = 0; i < used.length; i += porFaixa) {
    const faixa: { id: string; y: number; h: number }[] = []
    x = 0
    for (const k of used.slice(i, i + porFaixa)) {
    const group = cards.filter((c) => col.get(c.id) === k)
    const aim = (c: PlotCard) => { const ys = ls.filter((l) => l.to === c.id && mid.has(l.from)).map((l) => mid.get(l.from)!); return ys.length ? ys.reduce((a, b) => a + b, 0) / ys.length : c.y }
    group.sort((a, b) => aim(a) - aim(b))
    const total = group.reduce((s, c) => s + size(c.id).h + 44, -44)
    let y = -total / 2, w = 0
    for (const c of group) { const s = size(c.id); out.set(c.id, { x: Math.round(x), y: 0 }); faixa.push({ id: c.id, y, h: s.h }); mid.set(c.id, y + s.h / 2); y += s.h + 44; w = Math.max(w, s.w) }
    x += w + 140
    }
    wideX = Math.max(wideX, x)
    // a faixa desce para baixo da anterior
    const top = Math.min(...faixa.map((f) => f.y))
    const base = i ? low + 90 : 0
    for (const f of faixa) { const y = Math.round(f.y - top + base); out.set(f.id, { x: out.get(f.id)!.x, y }); low = Math.max(low, y + f.h) }
    mid.clear()
    for (const f of faixa) mid.set(f.id, out.get(f.id)!.y + f.h / 2)
  }
  const loose = cards.filter((c) => !tied.has(c.id))
  const wide = Math.max(wideX, 900)
  let lx = 0, ly = tied.size ? low + 50 : 0, row = 0
  for (const c of loose) {
    const s = size(c.id)
    if (lx && lx + s.w > wide) { lx = 0; ly += row + 40; row = 0 }
    out.set(c.id, { x: lx, y: Math.round(ly) }); lx += s.w + 40; row = Math.max(row, s.h)
  }
  return out
}
