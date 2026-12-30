import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Book, Profile } from '../../lib/db'
import { Pill } from '../../components/ui'
import { Face, type DadosCapa, type Geometria } from './CapaAberta'
import { MM } from './paginate'

export const ACABAMENTOS = [
  { id: 'padrao', nome: 'Padrão' }, { id: 'brilho', nome: 'Brilho' }, { id: 'fosco', nome: 'Fosco' }, { id: 'linho', nome: 'Linho' }, { id: 'couro', nome: 'Couro' }, { id: 'holo', nome: 'Holográfico' },
]
const PI2 = Math.PI * 2
/** Vistas prontas: [giro, inclinação] em graus. */
const VISTAS: { nome: string; a: [number, number] }[] = [{ nome: 'Frente', a: [0, 0] }, { nome: 'Lombada', a: [82, 0] }, { nome: 'Contracapa', a: [180, 0] }, { nome: 'Em pé', a: [34, -8] }]

/** O livro em volume, com a mesma arte da capa aberta. Arraste para girar; roda ou pinça para aproximar. */
export function Livro3D({ book, c, g, synopsis, profile, onFinish }: { book: Book; c: DadosCapa; g: Geometria; synopsis: string; profile: Profile; onFinish: (f: string) => void }) {
  const caixa = useRef<HTMLDivElement>(null), livro = useRef<HTMLDivElement>(null)
  const face = (s: 'capa' | 'contracapa' | 'lombada') => g.parts.find((p) => p.slot === s)!
  const w = face('capa').w * MM, h = g.th * MM, d = face('lombada').w * MM
  const [k, setK] = useState(0.5)
  const r = useRef({ y: 34, x: -8, z: 1, vy: 0, vx: 0, raf: 0 })
  const acab = c.finish ?? 'padrao'

  useLayoutEffect(() => {
    const el = caixa.current!
    const ro = new ResizeObserver(() => setK(Math.min((el.clientHeight - 170) / h, (el.clientWidth - 60) / (w * 1.15), 1.5)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [w, h])

  const pinta = () => {
    const el = livro.current
    if (!el) return
    const { y, x, z } = r.current, a = (y * Math.PI) / 180, b = (x * Math.PI) / 180
    el.style.transform = `scale3d(${z},${z},${z}) rotateX(${x}deg) rotateY(${y}deg)`
    // luz vinda do alto, à esquerda de quem olha: cada face escurece conforme se afasta dela
    const luz = (nx: number, ny: number, nz: number) => {
      const X = nx * Math.cos(a) + nz * Math.sin(a), Z0 = -nx * Math.sin(a) + nz * Math.cos(a)
      const Y = ny * Math.cos(b) - Z0 * Math.sin(b), Z = ny * Math.sin(b) + Z0 * Math.cos(b)
      return Math.max(0, X * -0.42 + Y * -0.38 + Z * 0.82)
    }
    const s = (n: string, l: number) => el.style.setProperty(n, String(Math.min(0.62, Math.max(0, 0.78 - l) * 0.85).toFixed(3)))
    s('--sf', luz(0, 0, 1)); s('--sv', luz(0, 0, -1)); s('--sl', luz(-1, 0, 0)); s('--sc', luz(1, 0, 0)); s('--st', luz(0, -1, 0)); s('--sb', luz(0, 1, 0))
    el.style.setProperty('--brilho', `${50 + Math.sin(a) * 95 + x * 0.8}%`)
    el.style.setProperty('--giro', `${y * 1.6 + x}deg`)
  }
  const solta = () => {
    cancelAnimationFrame(r.current.raf)
    const passo = () => {
      const q = r.current
      q.y += q.vy; q.x = Math.max(-60, Math.min(60, q.x + q.vx)); q.vy *= 0.94; q.vx *= 0.9
      pinta()
      if (Math.abs(q.vy) + Math.abs(q.vx) > 0.03) q.raf = requestAnimationFrame(passo)
    }
    r.current.raf = requestAnimationFrame(passo)
  }
  const vaiPara = ([ty, tx]: [number, number]) => {
    cancelAnimationFrame(r.current.raf)
    const q = r.current, y0 = q.y, x0 = q.x, z0 = q.z, t0 = performance.now()
    const dy = ((((ty - y0) % 360) + 540) % 360) - 180, dur = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 650
    const passo = (t: number) => {
      const p = Math.min(1, (t - t0) / dur), e = 1 - (1 - p) ** 3
      q.y = y0 + dy * e; q.x = x0 + (tx - x0) * e; q.z = z0 + (1 - z0) * e
      pinta()
      if (p < 1) q.raf = requestAnimationFrame(passo)
    }
    q.raf = requestAnimationFrame(passo)
  }
  useEffect(() => { pinta(); const q = r.current; return () => cancelAnimationFrame(q.raf) })
  useEffect(() => {
    const el = caixa.current!
    const roda = (e: WheelEvent) => { e.preventDefault(); r.current.z = Math.max(0.6, Math.min(2.4, r.current.z * Math.exp(-e.deltaY * 0.0012))); pinta() }
    el.addEventListener('wheel', roda, { passive: false })
    return () => el.removeEventListener('wheel', roda)
  }, [])

  const dedos = useRef(new Map<number, { x: number; y: number }>())
  const desce = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return
    e.currentTarget.setPointerCapture(e.pointerId)
    dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    cancelAnimationFrame(r.current.raf); r.current.vx = r.current.vy = 0
  }
  const move = (e: React.PointerEvent) => {
    const ant = dedos.current.get(e.pointerId)
    if (!ant) return
    const q = r.current, dist = () => { const [a, b] = [...dedos.current.values()]; return b ? Math.hypot(a.x - b.x, a.y - b.y) : 0 }
    const d0 = dist(), dx = e.clientX - ant.x, dy = e.clientY - ant.y
    dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (d0) q.z = Math.max(0.6, Math.min(2.4, q.z * (dist() / d0)))
    else { q.vy = q.vy * 0.5 + dx * 0.25; q.vx = q.vx * 0.5 - dy * 0.12; q.y += dx * 0.5; q.x = Math.max(-60, Math.min(60, q.x - dy * 0.3)) }
    pinta()
  }
  const sobe = (e: React.PointerEvent) => { if (dedos.current.delete(e.pointerId) && !dedos.current.size) solta() }
  const tecla = (e: React.KeyboardEvent) => {
    const m = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, 6], ArrowDown: [0, -6] }[e.key]
    if (!m || (e.target as HTMLElement).closest('button')) return
    e.preventDefault()
    r.current.y = (r.current.y + m[0]) % ((PI2 * 180) / Math.PI); r.current.x = Math.max(-60, Math.min(60, r.current.x + m[1])); pinta()
  }

  const arte = { book, c, g, synopsis, profile }
  const D = d * k, W = w * k, H = h * k
  const lado = (slot: 'capa' | 'contracapa' | 'lombada', W1: number, sombra: string, transform: string, left = 0) => (
    <div className={`l3-face ${slot}`} style={{ width: W1, height: H, left, transform }}>
      <div style={{ transform: `scale(${k})`, transformOrigin: '0 0' }}><Face slot={slot} {...arte} /></div>
      <i className="l3-acab" /><i className="l3-luz" style={{ opacity: `var(${sombra})` }} />
    </div>
  )
  return (
    <div className="l3" ref={caixa} tabIndex={0} role="img" aria-label={`${book.title} em três dimensões. Use as setas para girar.`} onPointerDown={desce} onPointerMove={move} onPointerUp={sobe} onPointerCancel={sobe} onKeyDown={tecla} onDoubleClick={() => vaiPara([34, -8])}>
      <div ref={livro} className={`l3-livro ac-${acab}`} style={{ width: W, height: H }}>
        {lado('capa', W, '--sf', `translateZ(${D / 2}px)`)}
        {lado('contracapa', W, '--sv', `rotateY(180deg) translateZ(${D / 2}px)`)}
        {lado('lombada', D, '--sl', `rotateY(-90deg) translateZ(${W / 2}px)`, (W - D) / 2)}
        <div className="l3-corte" style={{ width: D * 0.94, height: H * 0.985, left: (W - D * 0.94) / 2, top: H * 0.0075, transform: `rotateY(90deg) translateZ(${W / 2 - 3 * k}px)` }}><i className="l3-luz" style={{ opacity: 'var(--sc)' }} /></div>
        <div className="l3-corte topo" style={{ width: W - 4 * k, height: D * 0.94, top: (H - D * 0.94) / 2, transform: `rotateX(90deg) translateZ(${H / 2 - 3 * k}px)` }}><i className="l3-luz" style={{ opacity: 'var(--st)' }} /></div>
        <div className="l3-corte topo" style={{ width: W - 4 * k, height: D * 0.94, top: (H - D * 0.94) / 2, transform: `rotateX(-90deg) translateZ(${H / 2 - 3 * k}px)` }}><i className="l3-luz" style={{ opacity: 'var(--sb)' }} /></div>
      </div>
      <div className="l3-vistas">{VISTAS.map((v) => <Pill key={v.nome} size="small" onClick={() => vaiPara(v.a)}>{v.nome}</Pill>)}</div>
      <div className="l3-acabs" role="radiogroup" aria-label="Acabamento">{ACABAMENTOS.map((a) => <button key={a.id} role="radio" aria-checked={acab === a.id} onClick={() => onFinish(a.id)}><i className={`am-${a.id}`} />{a.nome}</button>)}</div>
    </div>
  )
}
