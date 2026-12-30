/**
 * Motor do mapa: uma grade de terreno pintada com pincéis.
 *
 * O mapa começa todo em água. Cada célula guarda um tipo de terreno (Uint8). A partir da grade:
 *  - o litoral é traçado por "marching squares" sobre a grade suavizada (linhas curvas, não quadradas);
 *  - lagos aparecem sozinhos, como buracos na terra (regra par-ímpar no preenchimento);
 *  - florestas, montanhas, gelo… viram carimbos a pena espalhados sobre as células.
 */

export const W = 1600
export const H = 1000
export const GW = 240
export const GH = 150
export const CELL = W / GW // ≈ 6,67 unidades do mapa por célula

export const T = { AGUA: 0, TERRA: 1, FLORESTA: 2, MONTANHA: 3, COLINAS: 4, GELO: 5, VULCAO: 6, DESERTO: 7, PANTANO: 8, FOGO: 9, RIO: 10 } as const
export type T = (typeof T)[keyof typeof T]

export interface Brush { id: T; label: string; hint: string; swatch: string }
export const BRUSHES: Brush[] = [
  { id: T.AGUA, label: 'Mar', hint: 'Mares, baías e lagos fundos; em mar aberto surgem ondas', swatch: '#d4c39c' },
  { id: T.RIO, label: 'Rio', hint: 'Igual ao mar, só que raso: abre rios e lagoas na terra e deságua sozinho no mar', swatch: '#e2d5b1' },
  { id: T.TERRA, label: 'Terra', hint: 'Desenha continentes e ilhas; sobre detalhes, limpa', swatch: '#f1e6cb' },
  { id: T.FLORESTA, label: 'Floresta', hint: 'Pinheiros a pena, soltos ou em bosque', swatch: '#cfc59c' },
  { id: T.MONTANHA, label: 'Montanha', hint: 'Picos e cordilheiras: maiores no meio do traço, menores nas bordas', swatch: '#b7a582' },
  { id: T.COLINAS, label: 'Colinas', hint: 'Morros arredondados com capim', swatch: '#ddd0ac' },
  { id: T.GELO, label: 'Neve', hint: 'Terras geladas com montes de neve', swatch: '#e9eeec' },
  { id: T.VULCAO, label: 'Vulcão', hint: 'Crateras com fumaça', swatch: '#a8644c' },
  { id: T.DESERTO, label: 'Deserto', hint: 'Dunas e areia pontilhada', swatch: '#ecd7a2' },
  { id: T.PANTANO, label: 'Pântano', hint: 'Taboas, juncos e poças', swatch: '#c9c9a0' },
  { id: T.FOGO, label: 'Fogo', hint: 'Terras em chamas, fogueiras e fumaça', swatch: '#d9774e' },
]

export const isLand = (t: number) => t !== T.AGUA && t !== T.RIO

/* ---------- ruído determinístico ---------- */
export function hash(x: number, y: number, s = 0): number {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h ^= h >>> 16
  return (h >>> 0) / 4294967295
}
const smooth = (t: number) => t * t * (3 - 2 * t)
export function noise(x: number, y: number, s = 0): number {
  const xi = Math.floor(x), yi = Math.floor(y)
  const xf = x - xi, yf = y - yi
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s)
  const u = smooth(xf), v = smooth(yf)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}
export const fbm = (x: number, y: number, s = 0) => noise(x, y, s) * 0.55 + noise(x * 2.1, y * 2.1, s + 7) * 0.3 + noise(x * 4.3, y * 4.3, s + 13) * 0.15

/* ---------- pincel ---------- */
/** Pinta um círculo de raio r (unidades do mapa) com borda irregular, como um traço de pena. */
export function paint(cells: Uint8Array, wx: number, wy: number, r: number, t: T): boolean {
  const ci = wx / CELL, cj = wy / CELL, rc = Math.max(r / CELL, t === T.RIO ? 1 : 0)
  let changed = false
  const i0 = Math.max(0, Math.floor(ci - rc * 1.4)), i1 = Math.min(GW - 1, Math.ceil(ci + rc * 1.4))
  const j0 = Math.max(0, Math.floor(cj - rc * 1.4)), j1 = Math.min(GH - 1, Math.ceil(cj + rc * 1.4))
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const dx = i + 0.5 - ci, dy = j + 0.5 - cj
      const d = Math.hypot(dx, dy)
      const edge = rc * (1 + (fbm(i * 0.18, j * 0.18, 3) - 0.5) * 0.7)
      if (d > edge) continue
      const k = j * GW + i
      const cur = cells[k]
      let next: number = t
      if (t === T.RIO && cur === T.AGUA) continue // o rio deságua no mar, não o cobre
      if (t !== T.AGUA && t !== T.TERRA && !isLand(cur) && t !== T.RIO) continue // detalhes só sobre a terra
      if (cur === next) continue
      cells[k] = next
      changed = true
    }
  }
  return changed
}

/* ---------- campos ---------- */
/** Indicador (0/1) com borda de 1 célula em volta, para todo contorno fechar. */
export function indicator(cells: Uint8Array, pred: (t: number) => boolean): Float32Array {
  const fw = GW + 2, fh = GH + 2
  const f = new Float32Array(fw * fh)
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) if (pred(cells[j * GW + i])) f[(j + 1) * fw + i + 1] = 1
  return f
}

/** Desfoque de caixa separável, n passadas (≈ gaussiano). Mantém a borda em zero. */
export function blur(src: Float32Array, r: number, passes = 2): Float32Array {
  const fw = GW + 2, fh = GH + 2
  let a = src.slice(), b = new Float32Array(src.length)
  const n = 2 * r + 1
  for (let p = 0; p < passes; p++) {
    for (let j = 0; j < fh; j++) {
      let acc = 0
      for (let i = -r; i <= r; i++) acc += a[j * fw + Math.min(fw - 1, Math.max(0, i))]
      for (let i = 0; i < fw; i++) {
        b[j * fw + i] = acc / n
        acc += a[j * fw + Math.min(fw - 1, i + r + 1)] - a[j * fw + Math.max(0, i - r)]
      }
    }
    for (let i = 0; i < fw; i++) {
      let acc = 0
      for (let j = -r; j <= r; j++) acc += b[Math.min(fh - 1, Math.max(0, j)) * fw + i]
      for (let j = 0; j < fh; j++) {
        a[j * fw + i] = acc / n
        acc += b[Math.min(fh - 1, j + r + 1) * fw + i] - b[Math.max(0, j - r) * fw + i]
      }
    }
  }
  // borda zerada para o contorno fechar dentro do mapa
  for (let i = 0; i < fw; i++) { a[i] = 0; a[(fh - 1) * fw + i] = 0 }
  for (let j = 0; j < fh; j++) { a[j * fw] = 0; a[j * fw + fw - 1] = 0 }
  void b
  return a
}

/* ---------- marching squares ---------- */
type Pt = [number, number]

/**
 * Contornos de nível `iso` como polilinhas fechadas, em unidades do mapa.
 * Os vértices ficam nas arestas da grade (interpolação linear), então as curvas saem suaves.
 */
export function contours(f: Float32Array, iso: number): Pt[][] {
  const fw = GW + 2, fh = GH + 2
  // id de aresta: horizontal (i,j)->(i+1,j) = 2*(j*fw+i); vertical (i,j)->(i,j+1) = 2*(j*fw+i)+1
  const pos = new Map<number, Pt>()
  const adj = new Map<number, number[]>()
  const pt = (id: number): Pt => {
    let p = pos.get(id)
    if (p) return p
    const base = id >> 1, i = base % fw, j = (base - i) / fw
    const a = f[base]
    let x = i, y = j
    if (id & 1) { const b = f[base + fw]; y = j + (iso - a) / (b - a || 1e-6) } else { const b = f[base + 1]; x = i + (iso - a) / (b - a || 1e-6) }
    // centro da célula (i,j) do campo = célula (i-1,j-1) da grade
    p = [(x - 1 + 0.5) * CELL, (y - 1 + 0.5) * CELL]
    pos.set(id, p)
    return p
  }
  const link = (a: number, b: number) => {
    pt(a); pt(b)
    const la = adj.get(a); if (la) la.push(b); else adj.set(a, [b])
    const lb = adj.get(b); if (lb) lb.push(a); else adj.set(b, [a])
  }
  for (let j = 0; j < fh - 1; j++) {
    for (let i = 0; i < fw - 1; i++) {
      const k = j * fw + i
      const tl = f[k], tr = f[k + 1], br = f[k + fw + 1], bl = f[k + fw]
      const c = (tl >= iso ? 8 : 0) | (tr >= iso ? 4 : 0) | (br >= iso ? 2 : 0) | (bl >= iso ? 1 : 0)
      if (c === 0 || c === 15) continue
      const top = 2 * k, left = 2 * k + 1, bottom = 2 * (k + fw), right = 2 * (k + 1) + 1
      switch (c) {
        case 1: case 14: link(left, bottom); break
        case 2: case 13: link(bottom, right); break
        case 3: case 12: link(left, right); break
        case 4: case 11: link(top, right); break
        case 6: case 9: link(top, bottom); break
        case 7: case 8: link(left, top); break
        case 5: case 10: {
          const mid = (tl + tr + br + bl) / 4
          if ((c === 5) === (mid >= iso)) { link(left, top); link(bottom, right) } else { link(left, bottom); link(top, right) }
          break
        }
      }
    }
  }
  // costura as arestas em polilinhas
  const seen = new Set<number>()
  const out: Pt[][] = []
  for (const start of adj.keys()) {
    if (seen.has(start)) continue
    const line: Pt[] = []
    let prev = -1, cur = start
    for (let guard = 0; guard < 200000; guard++) {
      seen.add(cur)
      line.push(pos.get(cur)!)
      const nb = adj.get(cur)!
      const next = nb[0] !== prev && !seen.has(nb[0]) ? nb[0] : nb[1] !== undefined && nb[1] !== prev && !seen.has(nb[1]) ? nb[1] : -1
      if (next < 0) break
      prev = cur; cur = next
    }
    if (line.length > 2) out.push(line)
  }
  return out
}

/** Arredonda os cantos (Chaikin, laço fechado). */
export function chaikin(p: Pt[], it = 1): Pt[] {
  let a = p
  for (let k = 0; k < it; k++) {
    const b: Pt[] = []
    for (let i = 0; i < a.length; i++) {
      const p0 = a[i], p1 = a[(i + 1) % a.length]
      b.push([p0[0] * 0.75 + p1[0] * 0.25, p0[1] * 0.75 + p1[1] * 0.25], [p0[0] * 0.25 + p1[0] * 0.75, p0[1] * 0.25 + p1[1] * 0.75])
    }
    a = b
  }
  return a
}
export function chaikinOpen(p: Pt[], it = 2): Pt[] {
  let a = p
  for (let k = 0; k < it; k++) {
    if (a.length < 3) return a
    const b: Pt[] = [a[0]]
    for (let i = 0; i < a.length - 1; i++) {
      const p0 = a[i], p1 = a[i + 1]
      b.push([p0[0] * 0.75 + p1[0] * 0.25, p0[1] * 0.75 + p1[1] * 0.25], [p0[0] * 0.25 + p1[0] * 0.75, p0[1] * 0.25 + p1[1] * 0.75])
    }
    b.push(a[a.length - 1])
    a = b
  }
  return a
}

export function loopsPath(loops: Pt[][]): Path2D {
  const p = new Path2D()
  for (const l of loops) {
    p.moveTo(l[0][0], l[0][1])
    for (let i = 1; i < l.length; i++) p.lineTo(l[i][0], l[i][1])
    p.closePath()
  }
  return p
}

/* ---------- serialização ---------- */
export function encodeCells(c: Uint8Array): string {
  // RLE simples (valor, repetição) e base64: um mapa típico cabe em poucos KB
  const out: number[] = []
  for (let i = 0; i < c.length;) {
    const v = c[i]; let n = 1
    while (i + n < c.length && c[i + n] === v && n < 255) n++
    out.push(v, n); i += n
  }
  let s = ''
  for (const b of out) s += String.fromCharCode(b)
  return btoa(s)
}
export function decodeCells(s: string | undefined): Uint8Array {
  const c = new Uint8Array(GW * GH)
  if (!s) return c
  try {
    const bin = atob(s)
    let k = 0
    for (let i = 0; i + 1 < bin.length; i += 2) { const v = bin.charCodeAt(i), n = bin.charCodeAt(i + 1); c.fill(v, k, k + n); k += n }
  } catch { /* mapa vazio */ }
  return c
}

/** Gera um continente aleatório (para quem quer um ponto de partida). */
export function generate(seed: number): Uint8Array {
  const c = new Uint8Array(GW * GH)
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const nx = i / GW - 0.5, ny = j / GH - 0.5
    const fall = Math.hypot(nx * 1.25, ny * 1.6)
    const e = fbm(i * 0.035, j * 0.035, seed) - fall * 0.85
    let t: T = e > 0.12 ? T.TERRA : T.AGUA
    if (t === T.TERRA) {
      const m = fbm(i * 0.05, j * 0.05, seed + 31)
      const fo = fbm(i * 0.06, j * 0.06, seed + 57)
      if (e > 0.27 && m > 0.55) t = T.MONTANHA
      else if (e > 0.22 && m > 0.5) t = T.COLINAS
      else if (fo > 0.58) t = T.FLORESTA
      if (j < GH * 0.12 && e > 0.12) t = T.GELO
    }
    c[j * GW + i] = t
  }
  return c
}
