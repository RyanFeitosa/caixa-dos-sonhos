import type { MapMark, WorldMap } from '../../lib/db'
import { symbolBox, type MapDraw } from './render'

/** Desenhos dos marcadores, numa caixa de 24 × 24. */
export const MARK_ICONS: { id: string; label: string; d: string }[] = [
  { id: 'local', label: 'Lugar', d: 'M12 7.2a4.8 4.8 0 1 0 0 9.6 4.8 4.8 0 0 0 0-9.6z' },
  { id: 'cidade', label: 'Cidade', d: 'M3 20v-8l4-3 4 3v8zM12.5 20V7.5L16.5 4l4 3.5V20zM6 14h2v2.5H6zM15.5 10h2v2.5h-2z' },
  { id: 'castelo', label: 'Castelo', d: 'M4 20V6h2.5v2H9V6h2v2h2V6h2v2h2.5V6H20v14h-5.5v-3.5a2.5 2.5 0 0 0-5 0V20z' },
  { id: 'torre', label: 'Torre', d: 'M8 20V10H6.5V5h2v1.8h2V5h3v1.8h2V5h2v5H16v10z' },
  { id: 'templo', label: 'Templo', d: 'M12 3l9 5H3zM4.5 9.5H7V17H4.5zM10.7 9.5h2.6V17h-2.6zM17 9.5h2.5V17H17zM3 18.5h18V21H3z' },
  { id: 'caverna', label: 'Caverna', d: 'M2.5 20C4 10 7.5 4.5 12 4.5S20 10 21.5 20h-5c0-5-2-8-4.5-8s-4.5 3-4.5 8z' },
  { id: 'navio', label: 'Navio', d: 'M3 15.5h18l-3 5H6zM11 3v11H4.5zM12.8 6v8h5.7z' },
  { id: 'porto', label: 'Porto', d: 'M10.9 8.7a3 3 0 1 1 2.2 0V10H16v2h-2.9v6.5c2.2-.4 3.9-1.9 4.5-4l-1.9.4 3.3-4.2 1 5.2-1-.8c-1 3.6-3.7 5.9-7 5.9s-6-2.3-7-5.9l-1 .8 1-5.2 3.3 4.2-1.9-.4c.6 2.1 2.3 3.6 4.5 4V12H8v-2h2.9z' },
  { id: 'bau', label: 'Tesouro', d: 'M3 11c0-3.5 2-5.5 5-5.5h8c3 0 5 2 5 5.5zM3 12.5h7V15h4v-2.5h7V20H3z' },
  { id: 'batalha', label: 'Batalha', d: 'M4 3l10.5 10.5 1.8-1.8 1.4 1.4-1.9 1.9 3.7 3.7-1.5 1.5-3.7-3.7-1.9 1.9-1.4-1.4 1.8-1.8L3 5zM20 3l1 2-6 6-1.8-1.8zM8.2 12.8l1.8 1.8-1.8 1.8 1.3 1.3-1.3 1.3-1.7-1.7-2.7 2.7L2.3 18.5 5 15.8l-1.7-1.7 1.3-1.3 1.3 1.3z' },
  { id: 'caveira', label: 'Perigo', d: 'M12 3c-4.7 0-8 3-8 7.3 0 2.7 1.2 4.6 3 5.7v4h2.2v-2h1.7v2h2.2v-2h1.7v2H17v-4c1.8-1.1 3-3 3-5.7C20 6 16.7 3 12 3zM8.7 9.3a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM15.3 9.3a2 2 0 1 1 0 4 2 2 0 0 1 0-4z' },
  { id: 'estrela', label: 'Importante', d: 'M12 2.8l2.8 6 6.5.7-4.9 4.4 1.4 6.5-5.8-3.3-5.8 3.3 1.4-6.5-4.9-4.4 6.5-.7z' },
]
export const MARK_COLORS = ['#a3262c', '#b8641e', '#b08a2e', '#4d6b35', '#2f6f73', '#2f4f8f', '#6a3d86', '#2f2217']

const iconPath = (id?: string) => (MARK_ICONS.find((i) => i.id === id) ?? MARK_ICONS[0]).d

/** Marcador em gota com o desenho dentro; a ponta fica em (0, 0). */
export function Pin({ icon, color, on }: { icon?: string; color: string; on?: boolean }) {
  return (
    <g>
      <ellipse cx="0" cy="0" rx="6" ry="2.2" fill="rgba(30,18,8,.35)" />
      <path d="M0 0C-4-9-14-13-14-24a14 14 0 0 1 28 0C14-13 4-9 0 0z" fill={color} stroke={on ? '#fff6df' : 'rgba(30,18,8,.75)'} strokeWidth={on ? 2.5 : 1.3} />
      <path d={iconPath(icon)} transform="translate(-9 -33) scale(.75)" fill="#fff6df" fillRule="evenodd" />
    </g>
  )
}
export const IconGlyph = ({ id }: { id: string }) => <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d={iconPath(id)} fill="currentColor" fillRule="evenodd" /></svg>

/** Marcas do mapa; os marcos antigos ("Imagens e marcos") entram como marcadores. */
export function marksOf(m: WorldMap): MapMark[] {
  if (m.marks) return m.marks
  return (m.pins ?? []).map((p) => ({
    id: p.id, kind: 'ponto', pts: [[p.x, p.y]], icon: 'local', color: MARK_COLORS[0], title: p.label, label: true,
    link: p.placeId ? { type: 'place', id: p.placeId } : null,
  }))
}

/** Nomes e símbolos desenhados na Cartografia que já têm ficha viram pontos clicáveis. */
export interface Spot { id: string; x: number; y: number; w: number; h: number; title: string; placeId: string }
export function spotsOf(draw: MapDraw | undefined, W: number, H: number): Spot[] {
  if (!draw) return []
  const out: Spot[] = []
  for (const s of draw.symbols ?? []) if (s.placeId) {
    const b = symbolBox(s)
    out.push({ id: s.id, x: (b.x + b.w / 2) / W, y: (b.y + b.h / 2) / H, w: (b.w + 6) / W, h: (b.h + 6) / H, title: s.name, placeId: s.placeId })
  }
  for (const l of draw.labels ?? []) if (l.placeId) out.push({ id: l.id, x: l.x / W, y: l.y / H, w: (l.text.length * l.size * 0.8) / W, h: (l.size * 1.4) / H, title: l.text, placeId: l.placeId })
  return out
}

/** Ponto onde o balão da marca se apoia (fração do mapa). */
export function anchorOf(m: MapMark, ratio: number): [number, number] {
  if (m.kind === 'circulo') return [m.pts[0][0], m.pts[0][1] - (m.r ?? 0) * ratio * 0.35]
  if (m.kind === 'linha') return m.pts[Math.floor(m.pts.length / 2)]
  if (m.kind === 'area') {
    const n = m.pts.length
    return [m.pts.reduce((a, p) => a + p[0], 0) / n, m.pts.reduce((a, p) => a + p[1], 0) / n]
  }
  return m.pts[0]
}
