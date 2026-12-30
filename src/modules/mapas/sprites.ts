/**
 * Carimbos a pena dos pincéis.
 * Montanha, colina, árvore, vulcão, pântano, neve e fogo vêm do atlas `pinceis.webp`, recortado das
 * fotos de referência do Ryan por scripts/pinceis.py. As dunas do deserto são desenhadas aqui.
 */
import { T, hash } from './terrain'
import atlasUrl from './pinceis.webp'
import atlasMap from './pinceis.json'

export const INK = '#2f2217'
export const PAPER = '#f1e6cb'
/** Água rasa: entre o tom do mar e o da terra. */
export const RIVER = '#e2d5b1'
const SPR = 3 // pixels por unidade do mapa dentro do sprite

/** `mips`: o mesmo desenho em tamanhos cada vez menores (metade a cada passo), para ficar nítido de longe. */
export interface Sprite { mips: HTMLCanvasElement[]; w: number; h: number; ax: number; ay: number }

function mipmaps(c: HTMLCanvasElement): HTMLCanvasElement[] {
  const out = [c]
  while (out.length < 5 && Math.min(out[out.length - 1].width, out[out.length - 1].height) > 12) {
    const p = out[out.length - 1]
    const m = document.createElement('canvas')
    m.width = Math.ceil(p.width / 2); m.height = Math.ceil(p.height / 2)
    const g = m.getContext('2d')!
    g.imageSmoothingQuality = 'high'
    g.drawImage(p, 0, 0, m.width, m.height)
    out.push(m)
  }
  return out
}

/** Desenha o carimbo com a base em (x, y). `px` = pixels de tela por unidade do mapa. */
export function drawSprite(g: CanvasRenderingContext2D, s: Sprite, x: number, y: number, k: number, px: number) {
  const need = s.w * k * px
  let i = 0
  while (i + 1 < s.mips.length && s.mips[i + 1].width >= need) i++
  g.drawImage(s.mips[i], x - s.ax * k, y - s.ay * k, s.w * k, s.h * k)
}

function make(w: number, h: number, ax: number, ay: number, draw: (g: CanvasRenderingContext2D) => void): Sprite {
  const c = document.createElement('canvas')
  c.width = Math.ceil(w * SPR); c.height = Math.ceil(h * SPR)
  const g = c.getContext('2d')!
  g.scale(SPR, SPR)
  g.lineCap = 'round'; g.lineJoin = 'round'
  draw(g)
  return { mips: mipmaps(c), w, h, ax, ay }
}

const rnd = (k: number, s: number) => hash(k, s, 91)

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

type AtlasKind = keyof typeof atlasMap
/** Unidades do mapa por pixel do atlas: define o tamanho de cada pincel no mapa. */
const UNIT: Record<AtlasKind, number> = { montanha: 0.2, colina: 0.14, arvore: 0.085, vulcao: 0.19, pantano: 0.13, neve: 0.17, fogo: 0.13 }

export type SpriteSet = Record<AtlasKind | 'dune' | 'dots', Sprite[]>
let cache: SpriteSet | null = null
let loading: Promise<SpriteSet> | null = null

/** Carrega o atlas uma vez. O editor espera por isto antes de desenhar. */
export function loadSprites(): Promise<SpriteSet> {
  loading ??= (async () => {
    const img = new Image()
    img.src = atlasUrl
    await img.decode()
    const n = (k: number, f: (v: number) => Sprite) => Array.from({ length: k }, (_, v) => f(v))
    const set = { dune: n(4, dune), dots: n(4, dots) } as SpriteSet
    for (const kind of Object.keys(atlasMap) as AtlasKind[]) {
      const u = UNIT[kind]
      // do mais largo para o mais estreito (ordem do atlas)
      set[kind] = atlasMap[kind].map(([x, y, w, h]) => {
        const c = document.createElement('canvas')
        c.width = w; c.height = h
        c.getContext('2d')!.drawImage(img, x, y, w, h, 0, 0, w, h)
        return { mips: mipmaps(c), w: w * u, h: h * u, ax: (w * u) / 2, ay: h * u * 0.94 }
      })
    }
    cache = set
    return set
  })().catch((e) => { loading = null; throw e })
  return loading
}
export function sprites(): SpriteSet {
  if (!cache) throw new Error('Pincéis ainda não carregados')
  return cache
}

/** Miniatura do pincel (para o botão da paleta). */
export function brushPreview(kind: number, size = 44): string {
  const c = document.createElement('canvas')
  c.width = size * 2; c.height = size * 2
  const g = c.getContext('2d')!
  g.scale(2, 2)
  const s = sprites()
  const bg: Record<number, string> = { [T.AGUA]: '#d4c39c', [T.GELO]: '#f3f6f4', [T.DESERTO]: '#ecd7a2', [T.PANTANO]: '#e6e2c2', [T.FOGO]: '#f0d6bf', [T.RIO]: RIVER }
  g.fillStyle = bg[kind] ?? PAPER
  g.beginPath(); g.arc(size / 2, size / 2, size / 2 - 1, 0, Math.PI * 2); g.fill()
  g.save(); g.clip()
  const m = size / 44
  // coloca o carimbo com a largura pedida (em pontos do botão)
  const put = (sp: Sprite, x: number, y: number, w: number) => drawSprite(g, sp, x * m, y * m, (w * m) / sp.w, 2)
  const one = (l: Sprite[], ratio: number) => l.reduce((a, b) => (Math.abs(b.w / b.h - ratio) < Math.abs(a.w / a.h - ratio) ? b : a))
  switch (kind) {
    case T.AGUA:
      g.strokeStyle = 'rgba(47,34,23,.5)'; g.lineWidth = 1
      for (const y of [16, 24, 32]) { g.beginPath(); g.moveTo(8 * m, y * m); g.bezierCurveTo(16 * m, (y - 4) * m, 24 * m, (y + 4) * m, 36 * m, y * m); g.stroke() }
      break
    case T.RIO: {
      const bank = (dx: number) => { g.moveTo((26 + dx) * m, 0); g.bezierCurveTo((6 + dx) * m, 16 * m, (40 + dx) * m, 26 * m, (18 + dx) * m, 44 * m) }
      g.fillStyle = PAPER; g.fillRect(0, 0, size, size)
      g.lineCap = 'butt'
      g.beginPath(); bank(0); g.strokeStyle = INK; g.lineWidth = 13 * m; g.stroke()
      g.beginPath(); bank(0); g.strokeStyle = RIVER; g.lineWidth = 10.5 * m; g.stroke()
      g.beginPath(); bank(0); g.strokeStyle = 'rgba(47,34,23,.35)'; g.lineWidth = 0.8; g.stroke()
      break
    }
    case T.TERRA:
      g.strokeStyle = INK; g.lineWidth = 1.4
      g.beginPath(); g.moveTo(6 * m, 30 * m); g.bezierCurveTo(14 * m, 10 * m, 30 * m, 16 * m, 38 * m, 26 * m); g.stroke()
      break
    case T.FLORESTA: put(one(s.arvore, 0.59), 15, 32, 16); put(one(s.arvore, 0.63), 29, 36, 15); break
    case T.MONTANHA: put(s.montanha[0], 22, 32, 40); break
    case T.COLINAS: put(s.colina[0], 22, 29, 38); break
    case T.GELO: put(s.neve[0], 22, 31, 40); break
    case T.VULCAO: put(s.vulcao[0], 22, 36, 38); break
    case T.DESERTO: put(s.dune[0], 16, 20, 14); put(s.dune[1], 28, 30, 14); put(s.dots[0], 30, 16, 8); put(s.dots[1], 14, 32, 8); break
    case T.PANTANO: put(one(s.pantano, 1.2), 22, 36, 34); break
    case T.FOGO: put(one(s.fogo, 0.95), 22, 39, 32); break
  }
  g.restore()
  g.strokeStyle = 'rgba(47,34,23,.35)'; g.lineWidth = 1
  g.beginPath(); g.arc(size / 2, size / 2, size / 2 - 1, 0, Math.PI * 2); g.stroke()
  return c.toDataURL()
}
