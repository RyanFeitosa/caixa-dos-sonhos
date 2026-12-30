/**
 * Relevo da visão 3D: a grade pintada vira altura (picos, serras, vales) e uma pintura própria,
 * com neve no alto, rocha, mata nas encostas, praias e mar. Nada aqui altera o mapa salvo.
 */
import { CELL, GH, GW, H, T, W, blur, contours, fbm, hash, indicator, isLand, noise } from './terrain'
import { COLOR, SEPIA, drawSprite, sprites, symbolSprite } from './sprites'
import { drawLabel, drawPath, drawSymbolName, labelBox, strokeLoops, symbolArt, type Geo, type MapDraw, type MapLabel, type MapSymbol } from './render'

const FW = GW + 2
/** Lê um campo da grade (com borda) em coordenadas do mapa, interpolando. */
function at(f: Float32Array, x: number, y: number): number {
  const u = Math.min(GW + 0.999, Math.max(0, x / CELL + 0.5)), v = Math.min(GH + 0.999, Math.max(0, y / CELL + 0.5))
  const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * FW + i
  return (f[k] * (1 - a) + f[k + 1] * a) * (1 - b) + (f[k + FW] * (1 - a) + f[k + FW + 1] * a) * b
}
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const step = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }

/** Pontos da malha: o dobro da grade em cada direção. */
export const NX = GW * 2 + 1
export const NY = GH * 2 + 1

export interface Relief {
  h: Float32Array
  /** Quanto cada ponto pertence a uma montanha (0..1): escolhe mata, rocha e neve. */
  alt: Float32Array
  height: (x: number, y: number) => number
  craters: { x: number; y: number; r: number }[]
}

interface Peak { x: number; y: number; r: number; h: number; crater: boolean }

/** Escolhe onde ficam os picos: os mais fundos de cada mancha pintada, com espaço entre eles. */
function peaks(f: Float32Array, cells: Uint8Array, t: number): Peak[] {
  const crater = t === T.VULCAO, gap = crater ? 13 : 10
  const c: [number, number, number][] = []
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) if (cells[j * GW + i] === t) c.push([f[(j + 1) * FW + i + 1] + hash(i, j, 120) * 0.35, i, j])
  c.sort((a, b) => b[0] - a[0])
  const out: Peak[] = [], used: [number, number][] = []
  for (const [, i, j] of c) {
    if (used.some(([a, b]) => Math.hypot(a - i, b - j) < gap)) continue
    used.push([i, j])
    const deep = f[(j + 1) * FW + i + 1]
    out.push({ x: (i + 0.5) * CELL, y: (j + 0.5) * CELL, crater, r: (crater ? 96 : 104) * (0.72 + deep * 0.5), h: (crater ? 1 : 0.7 + hash(i, j, 121) * 0.7) * (0.5 + deep * 0.7) })
  }
  return out
}

export function buildRelief(cells: Uint8Array): Relief {
  // os rios contam como terra: descem a encosta em vez de abrir um cânion até o mar
  const landI = indicator(cells, (t) => t !== T.AGUA)
  const land = blur(landI, 1, 2), inland = blur(landI, 7, 3)
  const river = blur(indicator(cells, (t) => t === T.RIO), 1, 2)
  const hillF = blur(indicator(cells, (t) => t === T.COLINAS), 2, 2)
  const mass = blur(indicator(cells, (t) => t === T.MONTANHA), 4, 3)
  const ps = [...peaks(mass, cells, T.MONTANHA), ...peaks(blur(indicator(cells, (t) => t === T.VULCAO), 3, 2), cells, T.VULCAO)]
  const h = new Float32Array(NX * NY), alt = new Float32Array(NX * NY)
  // cada pico só mexe nos pontos perto dele
  const cone = new Float32Array(NX * NY)
  for (const p of ps) {
    const i0 = Math.max(0, Math.floor(((p.x - p.r * 1.3) / W) * (NX - 1))), i1 = Math.min(NX - 1, Math.ceil(((p.x + p.r * 1.3) / W) * (NX - 1)))
    const j0 = Math.max(0, Math.floor(((p.y - p.r * 1.3) / H) * (NY - 1))), j1 = Math.min(NY - 1, Math.ceil(((p.y + p.r * 1.3) / H) * (NY - 1)))
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = (i / (NX - 1)) * W, y = (j / (NY - 1)) * H
      const a = Math.atan2(y - p.y, x - p.x)
      // esporões: o contorno do pico não é um círculo
      const wob = p.crater ? 1 : 0.82 + 0.36 * noise(Math.cos(a) * 1.7 + p.x, Math.sin(a) * 1.7 + p.y, 122)
      const d = Math.hypot(x - p.x, y - p.y) / (p.r * wob)
      if (d >= 1) continue
      let v = p.h * ((p.crater ? 0.62 : 0.4) * (1 - d) ** 1.7 + (p.crater ? 0.38 : 0.6) * (1 - d * d) ** 2)
      if (p.crater) { const rim = 0.17; if (d < rim) v = p.h * (0.62 * (1 - rim) ** 1.7 + 0.38 * (1 - rim * rim) ** 2) - (rim - d) * 1.5 }
      const k = j * NX + i, m = cone[k]
      // união suave: dois picos vizinhos formam uma sela, não um vinco
      const q = clamp(0.5 + (v - m) / 0.36)
      cone[k] = m + (v - m) * q + 0.18 * q * (1 - q)
    }
  }
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const x = (i / (NX - 1)) * W, y = (j / (NY - 1)) * H, k = j * NX + i
    const l = step(0.42, 0.95, at(land, x, y))
    if (l <= 0) continue
    const m = at(mass, x, y), c = cone[k]
    const rough = 1 - Math.abs(2 * fbm(x * 0.021, y * 0.021, 123) - 1)
    const mount = m * 0.32 + c * (0.8 + rough * 0.36) + (m + c) * (fbm(x * 0.07, y * 0.07, 124) - 0.5) * 0.22
    const plain = 0.05 + 0.16 * step(0.3, 1, at(inland, x, y)) + (fbm(x * 0.012, y * 0.012, 125) - 0.4) * 0.1
    const hill = at(hillF, x, y) * (0.12 + 0.3 * noise(x * 0.034, y * 0.034, 126))
    alt[k] = Math.max(0, mount)
    h[k] = l * Math.max(0.02, plain + hill + Math.max(0, mount)) - at(river, x, y) * 0.035 * l
  }
  const height = (x: number, y: number) => {
    const u = clamp(x / W) * (NX - 1), v = clamp(y / H) * (NY - 1)
    const i = Math.min(NX - 2, Math.floor(u)), j = Math.min(NY - 2, Math.floor(v)), a = u - i, b = v - j, k = j * NX + i
    return (h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + NX] * (1 - a) + h[k + NX + 1] * a) * b
  }
  return { h, alt, height, craters: ps.filter((p) => p.crater).map((p) => ({ x: p.x, y: p.y, r: p.r * 0.15 })) }
}

type RGB = [number, number, number]
const rgb = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
const C = {
  campo: rgb('#a8bf62'), campo2: rgb('#c3cf7c'), areia: rgb('#dfba7c'), mata: rgb('#3f7142'), mata2: rgb('#2c5744'), mata3: rgb('#4d8a3c'),
  rocha: rgb('#93806c'), rocha2: rgb('#75665c'), neve: rgb('#f7f8fc'), gelo: rgb('#dfe6e8'), deserto: rgb('#dcac68'), deserto2: rgb('#e9c787'),
  brejo: rgb('#75895a'), cinza: rgb('#5e4a43'), brasa: rgb('#8a4a30'), lava: rgb('#f2641f'),
}
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

/** Pintura do chão em meia resolução; costa, rios e nomes entram depois, em traço. */
function paintLand(cells: Uint8Array, rel: Relief, color: boolean): HTMLCanvasElement {
  const w = 960, h = 600
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  const g = c.getContext('2d')!
  const img = g.createImageData(w, h), px = img.data
  const field = (t: number) => (cells.includes(t) ? blur(indicator(cells, (q) => q === t), 1, 1) : null)
  const F = { mata: field(T.FLORESTA), gelo: field(T.GELO), deserto: field(T.DESERTO), brejo: field(T.PANTANO), fogo: field(T.FOGO), vulcao: field(T.VULCAO) }
  const inland = blur(indicator(cells, isLand), 2, 2)
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = ((i + 0.5) / w) * W, y = ((j + 0.5) / h) * H
    const land = at(inland, x, y)
    if (land < 0.05) continue
    // borda irregular entre um chão e outro, como mancha de aquarela
    const n = fbm(x * 0.03, y * 0.03, 130), fine = noise(x * 0.16, y * 0.16, 131), wob = (n - 0.5) * 0.8 + (fine - 0.5) * 0.25
    const is = (f: Float32Array | null) => (f ? step(0.38, 0.56, at(f, x, y) + wob * 0.5) : 0)
    let p = mix(C.campo, C.campo2, step(0.4, 0.62, n))
    const beach = step(0.35, 0.6, noise(x * 0.009, y * 0.009, 132)) * (1 - step(0.62, 0.86, land + wob * 0.3))
    p = mix(p, C.areia, beach)
    const mata = mix(mix(C.mata, C.mata2, step(0.45, 0.6, n)), C.mata3, step(0.62, 0.72, noise(x * 0.02, y * 0.02, 133)))
    p = mix(p, mata, is(F.mata))
    const seco = is(F.deserto), gelo = is(F.gelo), vulcao = is(F.vulcao)
    p = mix(p, mix(C.deserto, C.deserto2, 0.5 + 0.5 * Math.sin(y * 0.16 + n * 14)), seco)
    p = mix(p, C.gelo, gelo)
    p = mix(p, C.brejo, is(F.brejo))
    const fogo = is(F.fogo)
    if (fogo) p = mix(p, mix(C.brasa, C.lava, step(0.6, 0.74, fine * 0.6 + n * 0.5)), fogo)
    // faixas de altura: mata na encosta, rocha e neve
    const k = Math.round((y / H) * (NY - 1)) * NX + Math.round((x / W) * (NX - 1))
    const a = rel.alt[k] + wob * 0.24
    if (a > 0.02) {
      p = mix(p, mata, step(0.14, 0.2, a) * (1 - Math.max(seco, gelo, vulcao, fogo)))
      p = mix(p, mix(C.rocha, C.rocha2, step(0.4, 0.65, fine * 0.5 + n * 0.5)), step(0.42, 0.5, a))
      if (vulcao < 0.5) p = mix(p, C.neve, step(0.9, 1.04, a + (fine - 0.5) * 0.16))
    }
    if (vulcao) p = mix(p, C.cinza, vulcao * 0.8 * step(0.2, 0.5, a + 0.2))
    const v = 0.93 + fine * 0.14
    const q = (j * w + i) * 4
    if (color) { px[q] = p[0] * v; px[q + 1] = p[1] * v; px[q + 2] = p[2] * v }
    else { const lum = ((p[0] * 0.3 + p[1] * 0.59 + p[2] * 0.11) * v) / 255, e = 0.5 + lum * 0.52; px[q] = 244 * e; px[q + 1] = 230 * e; px[q + 2] = 198 * e }
    px[q + 3] = 255
  }
  g.putImageData(img, 0, 0)
  return c
}

/** Textura completa da visão 3D. */
export function paintMap(cells: Uint8Array, geo: Geo, d: Omit<MapDraw, 'cells'>, rel: Relief, px = 2560): HTMLCanvasElement {
  const color = d.opts.cor !== false, pal = color ? COLOR : SEPIA
  const c = document.createElement('canvas')
  c.width = px; c.height = Math.round((px * H) / W)
  const g = c.getContext('2d')!, k = px / W
  g.scale(k, k)
  g.lineJoin = 'round'; g.lineCap = 'round'
  g.fillStyle = color ? '#2a5f8c' : '#c9b88f'; g.fillRect(0, 0, W, H)
  // linhas de onda acompanhando a costa, cada vez mais fracas
  const sea = blur(indicator(cells, (t) => t !== T.AGUA), 2, 3)
  for (let j = 0; j < GH + 2; j++) for (let i = 0; i < FW; i++) { const q = j * FW + i; if (sea[q] > 0.004 && sea[q] < 0.5) sea[q] *= 0.72 + noise(i * 0.35, j * 0.35, 140) * 0.56 }
  g.strokeStyle = color ? 'rgba(96,160,196,0.35)' : 'rgba(250,243,224,0.4)'; g.lineWidth = 16; g.stroke(geo.coast)
  g.strokeStyle = color ? '#a9dcee' : '#6b5638'
  for (const [iso, a, lw] of [[0.3, 0.75, 1.5], [0.18, 0.55, 1.2], [0.09, 0.42, 1.1], [0.035, 0.3, 1]]) { g.globalAlpha = a; g.lineWidth = lw; g.stroke(strokeLoops(contours(sea, iso).filter((l) => l.length > 40))) }
  g.globalAlpha = 1
  if (d.opts.ondas !== false) for (const w of geo.waves) if (hash(Math.round(w.x), Math.round(w.y), 141) < 0.45) { g.globalAlpha = 0.45; drawSprite(g, w.s, w.x, w.y, w.k * 0.8, k, color) }
  g.globalAlpha = 1
  if (geo.shallow) { g.fillStyle = color ? '#5fabc9' : pal.river; g.fill(geo.shallow, 'evenodd') }
  g.save(); g.clip(geo.land, 'evenodd')
  g.imageSmoothingQuality = 'high'
  g.drawImage(paintLand(cells, rel, color), 0, 0, W, H)
  for (const p of rel.craters) {
    const f = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r)
    f.addColorStop(0, color ? '#ffd35a' : '#6b5638'); f.addColorStop(0.45, color ? '#f2641f' : '#6b5638'); f.addColorStop(1, color ? 'rgba(150,40,15,0)' : 'rgba(107,86,56,0)')
    g.fillStyle = f; g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill()
  }
  g.restore()
  g.strokeStyle = color ? 'rgba(30,34,30,0.75)' : 'rgba(47,34,23,0.8)'; g.lineWidth = 1.5; g.stroke(geo.coast)
  for (const p of d.paths) drawPath(g, p, false, color)
  for (const s of d.symbols) if (s.kind === 'trecho') {
    g.save(); g.translate(s.x, s.y); g.rotate(((s.rot ?? 0) * Math.PI) / 180)
    drawSprite(g, symbolSprite(symbolArt(s.kind), s.v), 0, 0, s.size ?? 1, k, color)
    g.restore()
  }
  return c
}

/** Fogueiras do pincel de fogo: ficam em pé sobre o relevo. */
export const flames = (geo: Geo) => { const set = new Set(sprites().fogo); return geo.stamps.filter((s) => set.has(s.s)) }

/** Nome num canvas próprio, para flutuar sobre o relevo sem entortar na encosta. Medidas em unidades do mapa. */
export function nameTag(item: { label: MapLabel } | { symbol: MapSymbol }): { canvas: HTMLCanvasElement; w: number; h: number } {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, k = 4
  let w: number, h: number
  if ('label' in item) { const b = labelBox(g, item.label); w = b.w + 16; h = b.h * 1.7 }
  else { g.font = 'italic 600 14px "EB Garamond", serif'; w = g.measureText(item.symbol.name).width + 10; h = 22 }
  c.width = Math.ceil(w * k); c.height = Math.ceil(h * k)
  g.scale(k, k)
  if ('label' in item) drawLabel(g, { ...item.label, x: w / 2, y: h / 2, rot: 0 }, false)
  else drawSymbolName(g, { ...item.symbol, x: w / 2, y: 2 }, 0)
  return { canvas: c, w, h }
}
