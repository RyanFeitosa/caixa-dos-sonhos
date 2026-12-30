/**
 * Carimbos a pena dos pincéis.
 * Os pincéis vêm do atlas `pinceis.webp`; cidades, castelos, navio, monstros e trechos de rio, do
 * `simbolos.webp`. Os dois são recortados das fotos de referência do Ryan por scripts/pinceis.py.
 */
import { T, hash } from './terrain'
import atlasUrl from './pinceis.webp'
import atlasMap from './pinceis.json'
import symUrl from './simbolos.webp'
import symMap from './simbolos.json'

export const INK = '#2f2217'
export const PAPER = '#f1e6cb'
/** Cores do mapa: ilustrado (padrão) ou só a pena, em sépia. `tints` = chão de cada pincel. */
export interface Palette {
  sea: string; glow: string; edge: string; ripple1: string; ripple2: string; halo: string
  /** Água rasa dos rios: sempre mais clara que o mar. */
  river: string; shore: string; land: string; tints: Partial<Record<number, [string, number]>>
}
export const COLOR: Palette = {
  sea: '#5b9cc4', glow: 'rgba(170,220,238,0.35)', edge: 'rgba(18,56,102,0.42)', ripple1: 'rgba(236,249,255,0.75)', ripple2: 'rgba(236,249,255,0.42)', halo: 'rgba(176,224,236,0.75)',
  river: '#93cde2', shore: 'rgba(255,255,255,0.7)', land: '#dcdfa6',
  tints: {
    [T.GELO]: ['#eef6fb', 0.96], [T.DESERTO]: ['#efcf83', 0.95], [T.PANTANO]: ['#9db585', 0.85],
    [T.FOGO]: ['#c9764f', 0.65], [T.VULCAO]: ['#a5836d', 0.75], [T.FLORESTA]: ['#a9c577', 0.85], [T.MONTANHA]: ['#cbc09c', 0.8], [T.COLINAS]: ['#c3d489', 0.8],
  },
}
export const SEPIA: Palette = {
  sea: '#d8c8a2', glow: 'rgba(255,248,230,0.25)', edge: 'rgba(120,90,50,0.28)', ripple1: 'rgba(60,45,30,0.42)', ripple2: 'rgba(60,45,30,0.25)', halo: 'rgba(246,238,218,0.45)',
  river: '#e2d5b1', shore: 'rgba(60,45,30,0.32)', land: PAPER,
  tints: {
    [T.GELO]: ['#f3f6f4', 0.95], [T.DESERTO]: ['#ecd49a', 0.6], [T.PANTANO]: ['#c5c79a', 0.45],
    [T.FOGO]: ['#e0905e', 0.45], [T.VULCAO]: ['#a98a74', 0.35], [T.FLORESTA]: ['#d9d0a6', 0.35],
  },
}
const SPR = 3 // pixels por unidade do mapa dentro do sprite

/** `mips`: o mesmo desenho em tamanhos cada vez menores (metade a cada passo), para ficar nítido de longe. */
export interface Sprite { mips: HTMLCanvasElement[]; color?: HTMLCanvasElement[]; w: number; h: number; ax: number; ay: number }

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
export function drawSprite(g: CanvasRenderingContext2D, s: Sprite, x: number, y: number, k: number, px: number, color = true) {
  const mips = (color && s.color) || s.mips
  const need = s.w * k * px
  let i = 0
  while (i + 1 < mips.length && mips[i + 1].width >= need) i++
  g.drawImage(mips[i], x - s.ax * k, y - s.ay * k, s.w * k, s.h * k)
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

function dots(v: number): Sprite {
  return make(8, 8, 4, 4, (g) => {
    g.fillStyle = '#8a6a3c'
    for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(1 + rnd(v, k) * 6, 1 + rnd(v, k + 7) * 6, 0.32, 0, Math.PI * 2); g.fill() }
  })
}

type AtlasKind = keyof typeof atlasMap
/** Unidades do mapa por pixel do atlas: define o tamanho de cada pincel no mapa. */
const UNIT: Record<AtlasKind, number> = { montanha: 0.2, colina: 0.14, arvore: 0.085, vulcao: 0.19, pantano: 0.13, neve: 0.17, fogo: 0.13, mar: 0.17, deserto: 0.16 }

/* ---------- cores dos carimbos ---------- */
type RGB = [number, number, number]
const rgb = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
/** Degradê de cima (0) para baixo (1): lista de [altura, cor]. */
type Ramp = [number, RGB][]
const ramp = (...s: [number, string][]): Ramp => s.map(([y, c]) => [y, rgb(c)])
function sample(r: Ramp, y: number): RGB {
  if (y <= r[0][0]) return r[0][1]
  for (let i = 1; i < r.length; i++) if (y <= r[i][0]) {
    const [y0, a] = r[i - 1], [y1, b] = r[i], t = (y - y0) / (y1 - y0 || 1)
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
  }
  return r[r.length - 1][1]
}
/** `fill` pinta o papel do desenho; `ink`, o traço. */
interface Paint { fill: Ramp; ink: Ramp }
const PAINT: Record<AtlasKind, Paint> = {
  arvore: { fill: ramp([0, '#8cbf56'], [0.55, '#5f9d43'], [1, '#4b8437']), ink: ramp([0, '#1f4a22'], [1, '#17351a']) },
  montanha: { fill: ramp([0, '#ffffff'], [0.24, '#f4f5f6'], [0.42, '#c3b7a8'], [0.8, '#a99a82'], [1, '#b3ae84']), ink: ramp([0, '#40475a'], [0.5, '#3f3732'], [1, '#4a4230']) },
  colina: { fill: ramp([0, '#b9d673'], [1, '#93b957']), ink: ramp([0, '#3f5f27'], [1, '#4c6a2c']) },
  neve: { fill: ramp([0, '#ffffff'], [1, '#e3f0f8']), ink: ramp([0, '#3f6384'], [1, '#5f86a6']) },
  pantano: { fill: ramp([0, '#a9c27a'], [1, '#8fc3cf']), ink: ramp([0, '#6d4120'], [0.2, '#5d5a24'], [0.38, '#3d6a2b'], [0.76, '#2f5f2c'], [0.88, '#256f86'], [1, '#2b7d99']) },
  mar: { fill: ramp([0, '#e6f5fa'], [0.45, '#a9d5e6'], [1, '#6faed0']), ink: ramp([0, '#1d4f74'], [1, '#2a628a']) },
  deserto: { fill: ramp([0, '#fbe3a4'], [1, '#eec977']), ink: ramp([0, '#6e4520'], [1, '#8a5d2c']) },
  // corpo do vulcão e chamas; a fumaça acima deles usa SMOKE
  vulcao: { fill: ramp([0, '#ff8a3a'], [0.1, '#d9744a'], [0.28, '#b07c62'], [1, '#93705a']), ink: ramp([0, '#5e1c12'], [0.3, '#3d211b'], [1, '#46332a']) },
  fogo: { fill: ramp([0, '#e2321c'], [0.45, '#f04a1f'], [0.8, '#ff8a26'], [1, '#ffc23d']), ink: ramp([0, '#8d1209'], [0.8, '#7c1408'], [1, '#4a1c10']) },
}
const SMOKE: Paint = { fill: ramp([0, '#d5d2cf'], [1, '#a7a19c']), ink: ramp([0, '#77716d'], [1, '#4b4542']) }

/** Altura (0..1) em que a fumaça acaba e começa o corpo do desenho. */
function smokeEnd(kind: AtlasKind, d: ImageData): number {
  const { width: w, height: h, data } = d
  if (kind === 'fogo') return h / w > 1.05 ? 0.56 : h / w > 0.9 ? 0.42 : 0.24
  if (kind !== 'vulcao') return 0
  // o corpo do vulcão é a primeira faixa larga e opaca
  for (let y = 0; y < h; y++) {
    let n = 0
    for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 200) n++
    if (n > w * 0.14) return y / h
  }
  return 0
}

/** Aquarela sobre o traço: o papel vira a cor de `fill` e a tinta, um tom escuro da mesma família. */
function colorize(src: HTMLCanvasElement, kind: AtlasKind): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = src.width; c.height = src.height
  const g = c.getContext('2d')!
  const d = src.getContext('2d')!.getImageData(0, 0, src.width, src.height)
  const { width: w, height: h, data } = d
  const body = PAINT[kind], end = smokeEnd(kind, d), soft = kind === 'fogo' ? 0.16 : 0.02
  // pinheiro sozinho: a base é o tronco
  const trunk = kind === 'arvore' && w / h < 0.75
  const brown: Paint = { fill: ramp([0, '#a8764a']), ink: ramp([0, '#4a2c17']) }
  const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
  for (let y = 0; y < h; y++) {
    const v = y / h
    const p = trunk && v > 0.89 && v < 0.96 ? brown : body
    const by = end < 1 ? Math.max(0, (v - end) / (1 - end)) : 0
    let fill = sample(p.fill, by), ink = sample(p.ink, by)
    if (end > 0) {
      const t = Math.min(1, Math.max(0, (v - end + soft) / soft)), sy = Math.min(1, v / end)
      fill = mix(sample(SMOKE.fill, sy), fill, t); ink = mix(sample(SMOKE.ink, sy), ink, t)
    }
    for (let x = 0; x < w; x++) {
      const k = (y * w + x) * 4
      if (!data[k + 3]) continue
      // 0 = tinta, 1 = papel (o verde do sépia vai de 34 a ~235)
      const t = Math.min(1, Math.max(0, (data[k + 1] - 34) / 196))
      data[k] = ink[0] + (fill[0] - ink[0]) * t; data[k + 1] = ink[1] + (fill[1] - ink[1]) * t; data[k + 2] = ink[2] + (fill[2] - ink[2]) * t
    }
  }
  g.putImageData(d, 0, 0)
  return c
}

export type SpriteSet = Record<AtlasKind | 'dots', Sprite[]>
/** Desenhos dos símbolos e a largura de cada um no mapa. */
export type SymbolArt = 'cidade' | 'capital' | 'castelo' | 'torre' | 'ruina' | 'porto' | 'navio' | 'serpente' | 'kraken' | 'trecho'
const SYM_W: Record<SymbolArt, number> = { cidade: 64, capital: 92, castelo: 60, torre: 32, ruina: 58, porto: 78, navio: 54, serpente: 80, kraken: 86, trecho: 130 }
/** Tamanho no mapa e ponto de apoio de um símbolo (não depende da imagem já ter carregado). */
export function symbolSize(art: SymbolArt, v = 0) {
  const [, , pw, ph] = symMap[art][v] ?? symMap[art][0]
  // trechos de rio: todos na mesma escala; os demais têm um desenho só
  const u = SYM_W[art] / (art === 'trecho' ? 360 : pw), w = pw * u, h = ph * u
  return { w, h, ax: w / 2, ay: art === 'trecho' ? h / 2 : h * 0.93 }
}
let symCache: Record<SymbolArt, Sprite[]> | null = null
let cache: SpriteSet | null = null
let loading: Promise<SpriteSet> | null = null

/** Carrega o atlas uma vez. O editor espera por isto antes de desenhar. */
export function loadSprites(): Promise<SpriteSet> {
  loading ??= (async () => {
    const img = new Image(), sym = new Image()
    img.src = atlasUrl; sym.src = symUrl
    await Promise.all([img.decode(), sym.decode()])
    const n = (k: number, f: (v: number) => Sprite) => Array.from({ length: k }, (_, v) => f(v))
    const set = { dots: n(4, dots) } as SpriteSet
    for (const kind of Object.keys(atlasMap) as AtlasKind[]) {
      const u = UNIT[kind]
      // do mais largo para o mais estreito (ordem do atlas)
      set[kind] = atlasMap[kind].map(([x, y, w, h]) => {
        const c = document.createElement('canvas')
        c.width = w; c.height = h
        c.getContext('2d')!.drawImage(img, x, y, w, h, 0, 0, w, h)
        return { mips: mipmaps(c), color: mipmaps(colorize(c, kind)), w: w * u, h: h * u, ax: (w * u) / 2, ay: h * u * 0.94 }
      })
    }
    const crop = ([x, y, w, h]: number[]) => {
      const c = document.createElement('canvas')
      c.width = w; c.height = h
      c.getContext('2d')!.drawImage(sym, x, y, w, h, 0, 0, w, h)
      return mipmaps(c)
    }
    const symSet = {} as Record<SymbolArt, Sprite[]>
    for (const kind of Object.keys(SYM_W) as SymbolArt[]) {
      const ink = symMap[kind], col = symMap[`${kind}_cor`]
      symSet[kind] = ink.map((q, i) => ({ mips: crop(q), color: crop(col[i]), ...symbolSize(kind, i) }))
    }
    symCache = symSet
    cache = set
    return set
  })().catch((e) => { loading = null; throw e })
  return loading
}
export function sprites(): SpriteSet {
  if (!cache) throw new Error('Pincéis ainda não carregados')
  return cache
}

export function symbolSprite(art: SymbolArt, v = 0): Sprite {
  if (!symCache) throw new Error('Pincéis ainda não carregados')
  return symCache[art][v] ?? symCache[art][0]
}
export const RIVER_PIECES = symMap.trecho.length

/** Miniatura de um símbolo, em fundo transparente. */
export function symbolPreview(art: SymbolArt, v = 0, color = true, w = 64, h = 48): string {
  const c = document.createElement('canvas')
  c.width = w * 2; c.height = h * 2
  const g = c.getContext('2d')!
  g.scale(2, 2)
  g.imageSmoothingQuality = 'high'
  const s = symbolSprite(art, v), k = Math.min((w - 2) / s.w, (h - 2) / s.h)
  drawSprite(g, s, w / 2 - (s.w / 2 - s.ax) * k, h / 2 - (s.h / 2 - s.ay) * k, k, 2, color)
  return c.toDataURL()
}

/** Miniatura do pincel (para o botão da paleta). */
export function brushPreview(kind: number, color = true, size = 44): string {
  const c = document.createElement('canvas')
  c.width = size * 2; c.height = size * 2
  const g = c.getContext('2d')!
  g.scale(2, 2)
  const s = sprites()
  const pal = color ? COLOR : SEPIA
  g.fillStyle = kind === T.AGUA ? pal.sea : kind === T.RIO ? pal.river : pal.tints[kind]?.[0] ?? pal.land
  g.beginPath(); g.arc(size / 2, size / 2, size / 2 - 1, 0, Math.PI * 2); g.fill()
  g.save(); g.clip()
  const m = size / 44
  // coloca o carimbo com a largura pedida (em pontos do botão)
  const put = (sp: Sprite, x: number, y: number, w: number) => drawSprite(g, sp, x * m, y * m, (w * m) / sp.w, 2, color)
  const one = (l: Sprite[], ratio: number) => l.reduce((a, b) => (Math.abs(b.w / b.h - ratio) < Math.abs(a.w / a.h - ratio) ? b : a))
  switch (kind) {
    case T.AGUA:
      put(one(s.mar, 2.1), 22, 33, 40)
      break
    case T.RIO: {
      const bank = (dx: number) => { g.moveTo((26 + dx) * m, 0); g.bezierCurveTo((6 + dx) * m, 16 * m, (40 + dx) * m, 26 * m, (18 + dx) * m, 44 * m) }
      g.fillStyle = pal.land; g.fillRect(0, 0, size, size)
      g.lineCap = 'butt'
      g.beginPath(); bank(0); g.strokeStyle = INK; g.lineWidth = 13 * m; g.stroke()
      g.beginPath(); bank(0); g.strokeStyle = pal.river; g.lineWidth = 10.5 * m; g.stroke()
      g.strokeStyle = 'rgba(43,59,60,.75)'; g.lineWidth = 0.8
      g.beginPath(); bank(-2); g.setLineDash([9, 5, 4, 7]); g.stroke()
      g.beginPath(); bank(2); g.lineDashOffset = 8; g.stroke(); g.setLineDash([])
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
    case T.DESERTO: put(one(s.deserto, 2.4), 22, 32, 42); break
    case T.PANTANO: put(one(s.pantano, 1.2), 22, 36, 34); break
    case T.FOGO: put(one(s.fogo, 0.95), 22, 39, 32); break
  }
  g.restore()
  g.strokeStyle = 'rgba(47,34,23,.35)'; g.lineWidth = 1
  g.beginPath(); g.arc(size / 2, size / 2, size / 2 - 1, 0, Math.PI * 2); g.stroke()
  return c.toDataURL()
}
