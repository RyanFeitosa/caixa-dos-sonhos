import type { Book, Cover, CoverImage, CoverSlot, Profile } from '../../lib/db'

export const PAPERS = [
  { id: 'polen80', label: 'Pólen 80 g', sheet: 0.12 },
  { id: 'polen90', label: 'Pólen 90 g', sheet: 0.135 },
  { id: 'offset75', label: 'Offset 75 g', sheet: 0.1 },
  { id: 'offset90', label: 'Offset 90 g', sheet: 0.12 },
  { id: 'couche115', label: 'Couché 115 g', sheet: 0.1 },
]
export const SAFE = 5 // margem de segurança (mm)
export const DEFAULT_COVER: Omit<Cover, keyof import('../../lib/db').Base | 'bookId'> = {
  paper: 'polen80', pagesOverride: null, flaps: true, flapW: 80, bleed: 3, mode: 'inteira', images: {},
  bg: '#1b1a2e', ink: '#f3e6c8', titlePos: 'alto', titleSize: 13, series: '', backTitle: 'Sinopse', flapRight: '', barcode: true,
}

/** Largura da lombada: folhas × espessura do papel + ~0,5 mm da capa. */
export function spineWidth(pages: number, paper: string) {
  const p = PAPERS.find((x) => x.id === paper) ?? PAPERS[0]
  return Math.max(3, Math.round(((Math.ceil(pages / 2) * p.sheet) + 0.5) * 2) / 2)
}

export interface Part { slot: Exclude<CoverSlot, 'inteira'>; label: string; x: number; w: number }
export type Geometria = ReturnType<typeof geometry>
export function geometry(tw: number, th: number, sp: number, flaps: boolean, flapW: number, b: number) {
  const f = flaps ? flapW : 0
  const parts: Part[] = []
  let x = b
  if (flaps) { parts.push({ slot: 'orelhaEsq', label: 'Orelha', x, w: f }); x += f }
  parts.push({ slot: 'contracapa', label: 'Contracapa', x, w: tw }); x += tw
  parts.push({ slot: 'lombada', label: `Lombada ${fmt(sp)} mm`, x, w: sp }); x += sp
  parts.push({ slot: 'capa', label: 'Capa', x, w: tw }); x += tw
  if (flaps) { parts.push({ slot: 'orelhaDir', label: 'Orelha', x, w: f }); x += f }
  return { W: x + b, H: th + 2 * b, parts, b, th }
}
export const fmt = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
/** Área (com sangria nas bordas externas) que a imagem de cada parte cobre. */
export function slotRect(g: ReturnType<typeof geometry>, slot: CoverSlot) {
  if (slot === 'inteira') return { x: 0, y: 0, w: g.W, h: g.H }
  const p = g.parts.find((q) => q.slot === slot)!
  const first = g.parts[0].slot === slot, last = g.parts[g.parts.length - 1].slot === slot
  const x = first ? 0 : p.x
  const r = last ? g.W : p.x + p.w
  return { x, y: 0, w: r - x, h: g.H }
}

export function dpiOf(img: CoverImage, w: number, h: number) {
  const s = Math.max(w / img.w, h / img.h) // mm por pixel (object-fit: cover)
  return Math.round(25.4 / (s / img.zoom))
}

export type DadosCapa = Omit<Cover, keyof import('../../lib/db').Base | 'bookId'>
interface ArteProps { book: Book; c: DadosCapa; g: Geometria; synopsis: string; profile: Profile }

/** Tudo o que é impresso na capa aberta, em milímetros reais. */
export function ArteCapa({ book, c, g, synopsis, profile }: ArteProps) {
  const front = g.parts.find((p) => p.slot === 'capa')!
  const back = g.parts.find((p) => p.slot === 'contracapa')!
  const spine = g.parts.find((p) => p.slot === 'lombada')!
  const fl = g.parts.find((p) => p.slot === 'orelhaEsq'), fr = g.parts.find((p) => p.slot === 'orelhaDir')
  const imgEl = (s: CoverSlot) => {
    const im = c.images[s]; if (!im) return null
    const r = slotRect(g, s)
    return <div key={s} className="cv2-img" style={{ left: `${r.x}mm`, top: 0, width: `${r.w}mm`, height: `${r.h}mm` }}><img src={im.src} alt="" style={{ objectPosition: `${im.x}% ${im.y}%`, transform: `scale(${im.zoom})`, transformOrigin: `${im.x}% ${im.y}%` }} /></div>
  }
  const T = (n: number) => `${n}mm`
  const box = (p: { x: number; w: number }, pad = SAFE) => ({ left: T(p.x + pad), top: T(g.b + pad), width: T(p.w - 2 * pad), height: T(g.th - 2 * pad) })
  return (
    <>
      {c.mode === 'inteira' ? imgEl('inteira') : g.parts.map((p) => imgEl(p.slot))}
      {fl && (
        <div className="cv2-flap" style={box(fl, 7)}>
          {profile.photo && <img className="cv2-photo" src={profile.photo} alt="" />}
          <b>{profile.penName || book.author}</b>
          {profile.bio && <p>{profile.bio}</p>}
        </div>
      )}
      <div className="cv2-back" style={box(back, 12)}>
        {c.backTitle && <h3>{c.backTitle}</h3>}
        {synopsis.split(/\n+/).filter(Boolean).map((t, i) => <p key={i}>{t}</p>)}
      </div>
      {c.barcode && <div className="cv2-barcode" style={{ left: T(back.x + back.w - SAFE - 40), top: T(g.b + g.th - SAFE - 24) }}><span>ISBN</span></div>}
      {spine.w >= 6 && (
        <div className="cv2-spine" style={{ left: T(spine.x), top: T(g.b), width: T(spine.w), height: T(g.th) }}>
          <span style={{ fontSize: `${Math.min(5, spine.w * 0.42)}mm` }}><b>{book.title}</b> · {book.author}</span>
        </div>
      )}
      <div className={`cv2-front pos-${c.titlePos}`} style={box(front, 10)}>
        {c.series && <small>{c.series}</small>}
        <h1 style={{ fontSize: `${c.titleSize}mm` }}>{book.title}</h1>
        {book.subtitle && <p>{book.subtitle}</p>}
        <b className="cv2-author">{book.author}</b>
      </div>
      {fr && <div className="cv2-flap right" style={box(fr, 7)}>{(c.flapRight ?? '').split(/\n+/).filter(Boolean).map((t, i) => <p key={i}>{t}</p>)}</div>}
    </>
  )
}

/** Uma face da capa (frente, verso ou lombada), recortada da mesma arte que vai para a gráfica. */
export function Face({ slot, ...arte }: ArteProps & { slot: 'capa' | 'contracapa' | 'lombada' }) {
  const { g, c } = arte
  const p = g.parts.find((x) => x.slot === slot)!
  return (
    <div className="cv-face" style={{ width: `${p.w}mm`, height: `${g.th}mm` }}>
      <div className="cv2-sheet" style={{ position: 'absolute', left: `${-p.x}mm`, top: `${-g.b}mm`, width: `${g.W}mm`, height: `${g.H}mm`, background: c.bg, color: c.ink, boxShadow: 'none' }}><ArteCapa {...arte} /></div>
    </div>
  )
}

export const COVER2_CSS = `
.cv2-sheet{position:relative;overflow:hidden;font-family:'Cormorant Garamond','EB Garamond',serif;box-shadow:0 30px 60px rgba(0,0,0,.4)}
.cv2-sheet>div,.cv2-sheet>button{position:absolute;box-sizing:border-box}
.cv2-img{overflow:hidden}
.cv2-img img{width:100%;height:100%;object-fit:cover;display:block}
.cv2-front{display:flex;flex-direction:column;align-items:center;text-align:center;gap:3mm;text-shadow:0 .4mm 2mm rgba(0,0,0,.55)}
.cv2-front.pos-alto{justify-content:flex-start}.cv2-front.pos-centro{justify-content:center}.cv2-front.pos-baixo{justify-content:flex-end}
.cv2-front small{font-family:Cinzel,serif;font-size:3.2mm;letter-spacing:.18em;text-transform:uppercase;opacity:.9}
.cv2-front h1{font-family:Cinzel,serif;font-weight:500;line-height:1.05;margin:0;text-transform:uppercase;letter-spacing:.04em}
.cv2-front p{margin:0;font-style:italic;font-size:5.5mm}
.cv2-author{font-family:Cinzel,serif;font-weight:500;letter-spacing:.22em;font-size:4mm;text-transform:uppercase}
.cv2-front.pos-alto .cv2-author{margin-top:auto}.cv2-front.pos-baixo .cv2-author{margin-top:4mm}.cv2-front.pos-centro .cv2-author{margin-top:10mm}
.cv2-back{font-size:4.1mm;line-height:1.45;text-align:justify;text-shadow:0 .3mm 1.5mm rgba(0,0,0,.5)}
.cv2-back h3{font-family:Cinzel,serif;font-weight:500;font-size:6mm;text-align:center;margin:0 0 5mm;letter-spacing:.08em}
.cv2-back p{margin:0 0 3mm}
.cv2-barcode{width:40mm;height:24mm;background:#fff;color:#222;display:grid;place-items:center;font:600 3mm Arial,sans-serif;border-radius:1mm}
.cv2-spine{display:grid;place-items:center}
.cv2-spine span{writing-mode:vertical-rl;font-family:Cinzel,serif;letter-spacing:.14em;text-transform:uppercase;white-space:nowrap}
.cv2-flap{font-size:3.5mm;line-height:1.45;display:flex;flex-direction:column;gap:3mm;text-shadow:0 .3mm 1.5mm rgba(0,0,0,.5)}
.cv2-flap b{font-family:Cinzel,serif;font-weight:500;font-size:4mm;text-align:center}
.cv2-flap p{margin:0}
.cv2-flap.right{justify-content:center;text-align:center;font-style:italic;font-size:4mm}
.cv2-photo{width:30mm;height:30mm;border-radius:50%;object-fit:cover;align-self:center;border:.6mm solid currentColor}
.cv2-guides{inset:0;pointer-events:none}
.cv2-guides i{position:absolute;display:block}
.cv2-guides .bleed{inset:0;border-style:solid;border-color:rgba(232,71,79,.28)}
.cv2-guides .fold{top:0;bottom:0;border-left:.35mm dashed rgba(120,170,255,.95)}
.cv2-guides .safe{border:.3mm dashed rgba(60,210,140,.8)}
.cv2-hit{background:transparent;border:0;cursor:pointer;padding:0}
.cv2-hit.on{outline:.8mm solid rgba(214,176,98,.9);outline-offset:-.8mm}
@media print{.cv2-hit,.cv2-guides{display:none!important}.cv2-sheet{box-shadow:none}}
`
