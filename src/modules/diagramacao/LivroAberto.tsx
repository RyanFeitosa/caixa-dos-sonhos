import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { Book, LayoutSettings } from '../../lib/db'
import { lowPower } from '../../lib/perf'
import { pageInner, type Page } from './paginate'

/** Uma face de folha: página do livro, capa (elemento pronto), guarda colorida ou nada. */
export type Lado = Page | ReactNode | 'guarda' | null
export interface FolhaDoLivro { frente: Lado; verso: Lado }
const ehPagina = (l: Lado): l is Page => !!l && typeof l === 'object' && 'kind' in l && 'n' in l

/** Folhas de um miolo: cada uma tem uma página ímpar na frente e a par atrás. Em tela estreita, uma página por folha. */
export function folhasDe(pages: Page[], uma = false): FolhaDoLivro[] {
  const branca = (n: number): Page => ({ kind: 'blank', html: '', n })
  if (uma) return pages.map((p) => ({ frente: p, verso: branca(p.n + 1) }))
  const out: FolhaDoLivro[] = []
  for (let i = 0; i < pages.length; i += 2) out.push({ frente: pages[i], verso: pages[i + 1] ?? branca(i + 2) })
  return out
}

const Pagina = memo(function Pagina({ lado, book, s, pw, ph, k }: { lado: Lado; book: Book; s: LayoutSettings; pw: number; ph: number; k: number }) {
  if (!lado) return null
  if (lado === 'guarda') return <div className="la-guarda" />
  const style: CSSProperties = { width: pw, height: ph, transform: `scale(${k})`, transformOrigin: '0 0' }
  if (ehPagina(lado)) return <div className="bp" style={style} dangerouslySetInnerHTML={{ __html: pageInner(lado, book, s) }} />
  return <div style={style}>{lado}</div>
})

interface Props {
  folhas: FolhaDoLivro[]; book: Book; s: LayoutSettings
  /** Quantas folhas já foram viradas. */
  at: number; onAt: (n: number) => void
  pw: number; ph: number; k: number
  /** Mostra uma página por vez (tela estreita). */
  uma?: boolean
}

/** O livro aberto sobre a mesa. A folha acompanha o dedo; clicar na borda ou usar as setas também vira. */
export function LivroAberto({ folhas, book, s, at, onAt, pw, ph, k, uma }: Props) {
  const W = pw * k, H = ph * k, L = folhas.length
  const alvo = Math.max(0, Math.min(uma ? L - 1 : L, at))
  const [pos, setPos] = useState(alvo)
  const [vira, setVira] = useState<{ de: number; para: number; solta: boolean } | null>(null)
  const root = useRef<HTMLDivElement>(null), folha = useRef<HTMLDivElement>(null)
  const t = useRef(0), raf = useRef(0)
  const mao = useRef<{ x: number; ultimo: number; vel: number; r0: number; dir: 0 | 1 | -1; id: number } | null>(null)
  const p = Math.min(pos, uma ? Math.max(0, L - 1) : L)

  const esq = useCallback((i: number): Lado => (uma ? null : folhas[i - 1]?.verso ?? null), [folhas, uma])
  const dir = useCallback((i: number): Lado => folhas[i]?.frente ?? null, [folhas])
  // livro fechado fica no centro da mesa
  const desvio = useCallback((i: number) => (uma ? 0 : i <= 0 ? -W / 2 : i >= L && L > 0 ? W / 2 : 0), [uma, W, L])

  const pinta = useCallback((v: number) => {
    t.current = v
    const r = root.current
    if (!r) return
    const de = vira?.de ?? p, para = vira?.para ?? p
    r.style.transform = `translateX(${desvio(de) + (desvio(para) - desvio(de)) * v}px)`
    r.style.setProperty('--v', String(Math.sin(Math.PI * v)))
    if (folha.current && vira) folha.current.style.transform = `rotateY(${-180 * (para > de ? v : 1 - v)}deg)`
  }, [vira, p, desvio])

  const acaba = useCallback((foi: boolean) => {
    if (!vira) return
    if (foi) { setPos(vira.para); if (!vira.solta) onAt(vira.para) } // só o arrasto avisa; quem pediu de fora já sabe
    setVira(null)
  }, [vira, onAt])
  const anima = useCallback((fim: 0 | 1) => {
    cancelAnimationFrame(raf.current)
    const ini = t.current, t0 = performance.now()
    const dura = lowPower() && matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 620 * Math.max(0.35, Math.abs(fim - ini))
    const passo = (now: number) => {
      const q = dura ? Math.min(1, (now - t0) / dura) : 1, e = ini > 0.02 ? 1 - (1 - q) ** 3 : q < 0.5 ? 4 * q ** 3 : 1 - (-2 * q + 2) ** 3 / 2
      pinta(ini + (fim - ini) * e)
      if (q < 1) raf.current = requestAnimationFrame(passo); else acaba(fim === 1)
    }
    raf.current = requestAnimationFrame(passo)
  }, [pinta, acaba])

  // pedido de fora (setas, lista de capítulos): vira uma folha até lá
  useEffect(() => { if (!vira && !mao.current?.dir && alvo !== p) { t.current = 0; setVira({ de: p, para: alvo, solta: true }) } }, [alvo, p, vira])
  useLayoutEffect(() => { pinta(vira ? t.current : 0) }, [pinta, vira])
  const animaRef = useRef(anima)
  useEffect(() => { animaRef.current = anima }, [anima])
  useEffect(() => { if (vira?.solta) animaRef.current(1) }, [vira])
  useEffect(() => () => cancelAnimationFrame(raf.current), [])

  const lombada = () => { const r = root.current!.getBoundingClientRect(); return uma ? r.left : r.left + W }
  const max = uma ? L - 1 : L
  const desce = (e: React.PointerEvent) => {
    if (vira || e.button) return
    e.currentTarget.setPointerCapture(e.pointerId)
    mao.current = { x: e.clientX, ultimo: e.clientX, vel: 0, r0: e.clientX - lombada(), dir: 0, id: e.pointerId }
  }
  const move = (e: React.PointerEvent) => {
    const m = mao.current
    if (!m || m.id !== e.pointerId) return
    m.vel = m.vel * 0.6 + (e.clientX - m.ultimo) * 0.4; m.ultimo = e.clientX
    const dx = e.clientX - m.x
    if (!m.dir) {
      if (Math.abs(dx) < 6) return
      const d = dx < 0 ? 1 : -1
      if (p + d < 0 || p + d > max) return
      m.dir = d; t.current = 0
      setVira({ de: p, para: p + d, solta: false })
      return
    }
    // a borda da folha segue o dedo: o ângulo sai da distância até a lombada
    const r0 = m.r0 * m.dir
    const v = r0 > W * 0.35 ? Math.acos(Math.max(-1, Math.min(1, ((e.clientX - m.x) * m.dir + r0) / r0))) / Math.PI : Math.max(0, -dx * m.dir) / (W * 1.3)
    pinta(Math.min(1, v))
  }
  const sobe = (e: React.PointerEvent) => {
    const m = mao.current
    if (!m || m.id !== e.pointerId) return
    mao.current = null
    if (m.dir) { anima(e.type !== 'pointercancel' && (t.current > 0.42 || m.vel * -m.dir > 4) ? 1 : 0); return }
    if (e.type === 'pointercancel') return
    const x = e.clientX - lombada()
    const d = uma ? (x > W * 0.38 ? 1 : -1) : x > 0 ? 1 : -1
    if (p + d >= 0 && p + d <= max) onAt(p + d)
  }

  const frente = vira ? vira.para > vira.de : true
  const baseE = vira ? (frente ? esq(vira.de) : esq(vira.para)) : esq(p)
  const baseD = vira ? (frente ? dir(vira.para) : dir(vira.de)) : dir(p)
  const comum = { book, s, pw, ph, k }
  // a pilha só cresce de um lado depois que a folha pousa
  const lidas = vira ? Math.min(vira.de, vira.para) : p, faltam = L - (vira ? Math.max(vira.de, vira.para) : p)
  const pilha = (n: number) => Math.min(12, n * 0.3 + (n ? 2 : 0)) * Math.min(1, k * 1.4)

  const moveis = useMemo(() => (vira ? (frente ? { a: dir(vira.de), b: uma ? folhas[vira.de]?.verso : esq(vira.para) } : { a: dir(vira.para), b: uma ? folhas[vira.para]?.verso : esq(vira.de) }) : null), [vira, frente, dir, esq, uma, folhas])

  return (
    <div className={`la ${uma ? 'uma' : ''} ${vira ? 'virando' : ''}`} style={{ width: uma ? W : W * 2, height: H }} onPointerDown={desce} onPointerMove={move} onPointerUp={sobe} onPointerCancel={sobe}>
      <div ref={root} className="la-livro">
        {!uma && lidas > 0 && <i className="la-pilha e" style={{ width: pilha(lidas) }} />}
        {faltam > 0 && <i className="la-pilha d" style={{ width: pilha(faltam) }} />}
        {!uma && <div className={`la-pag e ${baseE ? '' : 'vazia'}`} style={{ width: W, height: H }}><Pagina lado={baseE} {...comum} />{baseE && <i className="la-luz" />}</div>}
        <div className={`la-pag d ${baseD ? '' : 'vazia'}`} style={{ width: W, height: H, left: uma ? 0 : W }}><Pagina lado={baseD} {...comum} />{baseD && <i className="la-luz" />}</div>
        {moveis && (
          <div ref={folha} className="la-folha" style={{ width: W, height: H, left: uma ? 0 : W }}>
            <div className="la-pag d"><Pagina lado={moveis.a} {...comum} /><i className="la-luz" /></div>
            <div className="la-pag e costas"><Pagina lado={moveis.b ?? null} {...comum} /><i className="la-luz" /></div>
          </div>
        )}
      </div>
    </div>
  )
}
