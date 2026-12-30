/**
 * Carimbos a pena (desenhados uma vez em canvases pequenos e reaproveitados).
 * Tudo em tinta sépia sobre papel, no estilo dos mapas de fantasia clássicos.
 */
import { hash } from './terrain'

export const INK = '#2f2217'
export const PAPER = '#f1e6cb'
const SPR = 3 // pixels por unidade do mapa dentro do sprite

export interface Sprite { c: HTMLCanvasElement; w: number; h: number; ax: number; ay: number }

function make(w: number, h: number, ax: number, ay: number, draw: (g: CanvasRenderingContext2D) => void): Sprite {
  const c = document.createElement('canvas')
  c.width = Math.ceil(w * SPR); c.height = Math.ceil(h * SPR)
  const g = c.getContext('2d')!
  g.scale(SPR, SPR)
  g.lineCap = 'round'; g.lineJoin = 'round'
  draw(g)
  return { c, w, h, ax, ay }
}

const rnd = (k: number, s: number) => hash(k, s, 91)

function tree(v: number): Sprite {
  return make(16, 18, 8, 15, (g) => {
    const r = 4.2 + rnd(v, 1) * 1.2
    const cx = 8, cy = 7.5
    // copa: nuvem de bolinhas
    const lobes = 5 + Math.floor(rnd(v, 2) * 3)
    g.beginPath()
    for (let i = 0; i < lobes; i++) {
      const a = (i / lobes) * Math.PI * 2 + rnd(v, 3)
      const lr = r * (0.48 + rnd(v, i + 4) * 0.12)
      g.moveTo(cx + Math.cos(a) * r * 0.62 + lr, cy + Math.sin(a) * r * 0.62)
      g.arc(cx + Math.cos(a) * r * 0.62, cy + Math.sin(a) * r * 0.62, lr, 0, Math.PI * 2)
    }
    g.arc(cx, cy, r * 0.7, 0, Math.PI * 2)
    g.fillStyle = PAPER; g.fill()
    g.strokeStyle = INK; g.lineWidth = 0.85; g.stroke()
    g.fillStyle = PAPER
    g.beginPath(); g.arc(cx, cy, r * 0.72, 0, Math.PI * 2); g.fill()
    // sombra hachurada à direita
    g.save(); g.beginPath(); g.arc(cx + 1.2, cy + 1, r * 0.95, -0.6, 1.9); g.clip()
    g.strokeStyle = INK; g.lineWidth = 0.55
    for (let k = -6; k < 10; k += 1.3) { g.beginPath(); g.moveTo(cx + k, cy - r); g.lineTo(cx + k - 3, cy + r); g.stroke() }
    g.restore()
    // tronco
    g.strokeStyle = INK; g.lineWidth = 1
    g.beginPath(); g.moveTo(cx, cy + r * 0.6); g.lineTo(cx + 0.2, cy + r + 3); g.stroke()
  })
}

function mountain(v: number, s: number): Sprite {
  const w = 30 * s, h = 22 * s
  return make(w + 4, h + 4, (w + 4) / 2, h + 2, (g) => {
    const base = h + 2, cx = (w + 4) / 2 + (rnd(v, 1) - 0.5) * 4 * s
    const top = 2 + rnd(v, 2) * 3 * s
    const lx = 2, rx = w + 2
    const sh = rnd(v, 3) * 3 * s
    // corpo
    g.beginPath()
    g.moveTo(lx, base)
    g.quadraticCurveTo(cx - w * 0.22, top + h * 0.35 + sh, cx, top)
    g.quadraticCurveTo(cx + w * 0.2, top + h * 0.4, rx, base)
    g.closePath()
    g.fillStyle = PAPER; g.fill()
    // lado em sombra (sólido + hachuras)
    g.beginPath()
    g.moveTo(cx, top)
    g.quadraticCurveTo(cx + w * 0.2, top + h * 0.4, rx, base)
    g.lineTo(cx + w * 0.06, base)
    g.quadraticCurveTo(cx + w * 0.02, top + h * 0.5, cx, top)
    g.fillStyle = INK; g.globalAlpha = 0.9; g.fill(); g.globalAlpha = 1
    g.strokeStyle = INK; g.lineWidth = 0.6
    for (let k = 0; k < 6; k++) {
      const yy = top + (base - top) * (0.25 + k * 0.12)
      g.beginPath(); g.moveTo(cx - w * 0.04 - k * 1.2 * s, yy); g.lineTo(cx - w * 0.16 - k * 2 * s, yy + 3 * s); g.stroke()
    }
    // contorno
    g.beginPath()
    g.moveTo(lx, base)
    g.quadraticCurveTo(cx - w * 0.22, top + h * 0.35 + sh, cx, top)
    g.quadraticCurveTo(cx + w * 0.2, top + h * 0.4, rx, base)
    g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke()
  })
}

function hill(v: number): Sprite {
  return make(22, 12, 11, 10, (g) => {
    const s = 0.85 + rnd(v, 1) * 0.3
    g.beginPath(); g.moveTo(2, 10); g.quadraticCurveTo(11, -2 * s, 20, 10)
    g.fillStyle = PAPER; g.fill()
    g.strokeStyle = INK; g.lineWidth = 1; g.stroke()
    g.lineWidth = 0.55
    for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(12 + k * 1.8, 5 + k * 1.2); g.lineTo(13 + k * 1.8, 9.5); g.stroke() }
  })
}

function volcano(v: number): Sprite {
  return make(36, 34, 18, 32, (g) => {
    // fumaça
    g.fillStyle = 'rgba(90,80,70,0.28)'; g.strokeStyle = 'rgba(60,50,40,0.5)'; g.lineWidth = 0.6
    for (let k = 0; k < 4; k++) {
      g.beginPath(); g.arc(17 + (rnd(v, k) - 0.3) * 6 + k * 1.5, 8 - k * 2.2, 2.4 + k * 0.6, 0, Math.PI * 2); g.fill(); g.stroke()
    }
    // cone com cratera
    g.beginPath(); g.moveTo(3, 32); g.lineTo(14, 13); g.quadraticCurveTo(18, 15, 22, 13); g.lineTo(33, 32); g.closePath()
    g.fillStyle = PAPER; g.fill()
    g.beginPath(); g.moveTo(22, 13); g.lineTo(33, 32); g.lineTo(21, 32); g.quadraticCurveTo(21, 22, 22, 13); g.fillStyle = INK; g.fill()
    g.beginPath(); g.moveTo(3, 32); g.lineTo(14, 13); g.quadraticCurveTo(18, 15, 22, 13); g.lineTo(33, 32)
    g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke()
    g.beginPath(); g.ellipse(18, 13.4, 4, 1.4, 0, 0, Math.PI * 2); g.fillStyle = '#b8381f'; g.fill(); g.strokeStyle = INK; g.lineWidth = 0.8; g.stroke()
    // lava escorrendo
    g.strokeStyle = '#c4482a'; g.lineWidth = 1.2
    g.beginPath(); g.moveTo(16, 15); g.quadraticCurveTo(13, 21, 14, 27); g.stroke()
    g.beginPath(); g.moveTo(19, 15); g.quadraticCurveTo(20, 20, 18, 24); g.stroke()
  })
}

function ice(v: number): Sprite {
  return make(14, 10, 7, 5, (g) => {
    g.strokeStyle = '#5c7282'; g.lineWidth = 0.6
    g.beginPath(); g.moveTo(1, 5 + rnd(v, 1) * 2)
    for (let k = 1; k <= 4; k++) g.lineTo(1 + k * 3, 2 + rnd(v, k + 2) * 6)
    g.stroke()
    g.beginPath(); g.moveTo(6, 4); g.lineTo(8, 1); g.stroke()
  })
}

function dune(v: number): Sprite {
  return make(14, 8, 7, 5, (g) => {
    g.strokeStyle = '#7a5b30'; g.lineWidth = 0.75
    g.beginPath(); g.moveTo(1, 6); g.quadraticCurveTo(6, 1 + rnd(v, 1) * 2, 13, 6); g.stroke()
    g.fillStyle = '#7a5b30'
    for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(2 + rnd(v, k + 3) * 10, 6.5 + rnd(v, k + 9) * 1.2, 0.35, 0, Math.PI * 2); g.fill() }
  })
}

function dots(v: number): Sprite {
  return make(8, 8, 4, 4, (g) => {
    g.fillStyle = '#8a6a3c'
    for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(1 + rnd(v, k) * 6, 1 + rnd(v, k + 7) * 6, 0.32, 0, Math.PI * 2); g.fill() }
  })
}

function tuft(v: number): Sprite {
  return make(12, 10, 6, 8, (g) => {
    g.strokeStyle = INK; g.lineWidth = 0.65
    for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(6 + k * 1.2, 8); g.lineTo(6 + k * 1.9 + (rnd(v, k + 3) - 0.5), 3 + Math.abs(k) * 0.9); g.stroke() }
    g.strokeStyle = '#5c7282'; g.lineWidth = 0.55
    g.beginPath(); g.moveTo(1, 9.2); g.lineTo(11, 9.2); g.stroke()
  })
}

function flame(v: number): Sprite {
  return make(12, 16, 6, 15, (g) => {
    const s = 0.8 + rnd(v, 1) * 0.4
    g.save(); g.translate(6, 15); g.scale(s, s)
    g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-6, -3, -3, -9, 0, -14); g.bezierCurveTo(1, -9, 6, -6, 4, -2); g.quadraticCurveTo(3, 0, 0, 0)
    g.fillStyle = '#d0562e'; g.fill(); g.strokeStyle = INK; g.lineWidth = 0.8; g.stroke()
    g.beginPath(); g.moveTo(0, -1); g.bezierCurveTo(-2.5, -3, -1, -6, 0.5, -8); g.bezierCurveTo(1, -5, 3, -4, 1.5, -1.5); g.closePath()
    g.fillStyle = '#f0b24a'; g.fill()
    g.restore()
  })
}

export interface SpriteSet {
  tree: Sprite[]; mountain: Sprite[]; bigMountain: Sprite[]; hill: Sprite[]; volcano: Sprite[]
  ice: Sprite[]; dune: Sprite[]; dots: Sprite[]; tuft: Sprite[]; flame: Sprite[]
}
let cache: SpriteSet | null = null
export function sprites(): SpriteSet {
  if (cache) return cache
  const n = (k: number, f: (v: number) => Sprite) => Array.from({ length: k }, (_, v) => f(v))
  cache = {
    tree: n(6, tree),
    mountain: n(5, (v) => mountain(v, 0.75 + rnd(v, 9) * 0.25)),
    bigMountain: n(3, (v) => mountain(v + 10, 1.2 + rnd(v, 8) * 0.25)),
    hill: n(3, hill),
    volcano: n(2, volcano),
    ice: n(4, ice),
    dune: n(4, dune),
    dots: n(4, dots),
    tuft: n(4, tuft),
    flame: n(4, flame),
  }
  return cache
}

/** Miniatura do pincel (para o botão da paleta). */
export function brushPreview(kind: number, size = 44): string {
  const c = document.createElement('canvas')
  c.width = size * 2; c.height = size * 2
  const g = c.getContext('2d')!
  g.scale(2, 2)
  const s = sprites()
  const bg: Record<number, string> = { 0: '#d4c39c', 1: '#f1e6cb', 2: '#efe4c7', 3: '#efe4c7', 4: '#efe4c7', 5: '#e8ecea', 6: '#ecdcc4', 7: '#ecd7a2', 8: '#e6e2c2', 9: '#f0d6bf' }
  g.fillStyle = bg[kind] ?? PAPER
  g.beginPath(); g.arc(size / 2, size / 2, size / 2 - 1, 0, Math.PI * 2); g.fill()
  g.save(); g.clip()
  const put = (sp: Sprite, x: number, y: number, k = 1) => g.drawImage(sp.c, x - sp.ax * k, y - sp.ay * k, sp.w * k, sp.h * k)
  const m = size / 44
  switch (kind) {
    case 0:
      g.strokeStyle = 'rgba(47,34,23,.5)'; g.lineWidth = 1
      for (const y of [16, 24, 32]) { g.beginPath(); g.moveTo(8 * m, y * m); g.bezierCurveTo(16 * m, (y - 4) * m, 24 * m, (y + 4) * m, 36 * m, y * m); g.stroke() }
      break
    case 1:
      g.strokeStyle = INK; g.lineWidth = 1.4
      g.beginPath(); g.moveTo(6 * m, 30 * m); g.bezierCurveTo(14 * m, 10 * m, 30 * m, 16 * m, 38 * m, 26 * m); g.stroke()
      break
    case 2: put(s.tree[0], 15 * m, 24 * m, m); put(s.tree[1], 28 * m, 22 * m, m); put(s.tree[2], 21 * m, 34 * m, m); break
    case 3: put(s.mountain[1], 22 * m, 34 * m, m * 1.1); break
    case 4: put(s.hill[0], 15 * m, 26 * m, m); put(s.hill[1], 29 * m, 34 * m, m); break
    case 5: g.fillStyle = '#e8ecea'; put(s.ice[0], 15 * m, 18 * m, m); put(s.ice[1], 28 * m, 26 * m, m); put(s.ice[2], 16 * m, 32 * m, m); break
    case 6: put(s.volcano[0], 22 * m, 38 * m, m * 0.95); break
    case 7: put(s.dune[0], 16 * m, 20 * m, m); put(s.dune[1], 28 * m, 30 * m, m); put(s.dots[0], 30 * m, 16 * m, m); put(s.dots[1], 14 * m, 32 * m, m); break
    case 8: put(s.tuft[0], 15 * m, 22 * m, m); put(s.tuft[1], 29 * m, 26 * m, m); put(s.tuft[2], 20 * m, 34 * m, m); break
    case 9: put(s.flame[0], 16 * m, 34 * m, m); put(s.flame[1], 28 * m, 32 * m, m); put(s.flame[2], 22 * m, 24 * m, m); break
  }
  g.restore()
  g.strokeStyle = 'rgba(47,34,23,.35)'; g.lineWidth = 1
  g.beginPath(); g.arc(size / 2, size / 2, size / 2 - 1, 0, Math.PI * 2); g.stroke()
  return c.toDataURL()
}
