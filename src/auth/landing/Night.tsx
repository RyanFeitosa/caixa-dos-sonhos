import { useEffect, useMemo, useRef } from 'react'

/**
 * Céu noturno da landing: constelações douradas desenhadas uma vez em SVG (sem animação contínua
 * pesada, só algumas estrelas piscando) e uma régua de leitura à esquerda com a porcentagem do scroll.
 *
 * Um único listener de scroll (com requestAnimationFrame) atualiza duas variáveis CSS:
 *   --lp-night  0 → 1 conforme a pintura do topo dá lugar à noite
 *   --lp-prog   0 → 1 do topo ao rodapé
 */

// Pseudoaleatório determinístico: o céu é sempre o mesmo.
function rng(seed: number) {
  return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
}

type Pt = [number, number]
const CONSTELLATIONS: { at: Pt; pts: Pt[]; links: [number, number][] }[] = [
  { at: [60, 90], pts: [[0, 0], [40, 22], [18, 70], [70, 80], [96, 40]], links: [[0, 1], [1, 4], [1, 2], [2, 3], [3, 4]] },
  { at: [1180, 110], pts: [[0, 0], [30, 60], [90, 58], [120, 110], [62, 130]], links: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 1]] },
  { at: [250, 560], pts: [[0, 0], [16, -60], [70, -64], [80, 0], [40, 40]], links: [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4]] },
  { at: [1220, 470], pts: [[0, 40], [40, 0], [100, 0], [74, 52], [10, 70]], links: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]] },
  { at: [600, 640], pts: [[0, 0], [52, 12], [120, 40], [40, 70], [30, -50]], links: [[0, 1], [1, 2], [1, 3], [1, 4]] },
  { at: [880, 120], pts: [[0, 0], [24, 50], [80, 70], [130, 52]], links: [[0, 1], [1, 2], [2, 3]] },
  { at: [1020, 690], pts: [[0, 0], [60, 34], [30, 100], [-20, 60]], links: [[0, 1], [1, 2], [2, 3], [3, 0]] },
  { at: [420, 200], pts: [[0, 0], [36, 30], [10, 80]], links: [[0, 1], [1, 2]] },
  { at: [80, 760], pts: [[0, 0], [30, 24], [24, 70], [60, 96]], links: [[0, 1], [1, 2], [2, 3]] },
]

export function Night() {
  const pctRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const root = document.documentElement
    let raf = 0
    const update = () => {
      raf = 0
      const y = window.scrollY
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
      const night = Math.min(1, Math.max(0, (y - window.innerHeight * 0.15) / (window.innerHeight * 0.7)))
      const prog = Math.min(1, y / max)
      root.style.setProperty('--lp-night', night.toFixed(3))
      root.style.setProperty('--lp-prog', prog.toFixed(4))
      if (pctRef.current) pctRef.current.textContent = `${Math.round(prog * 100)}%`
    }
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update) }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      cancelAnimationFrame(raf)
      root.style.removeProperty('--lp-night')
      root.style.removeProperty('--lp-prog')
    }
  }, [])

  const dust = useMemo(() => {
    const r = rng(7)
    return Array.from({ length: 90 }, () => ({ x: r() * 1440, y: r() * 900, s: r() * 1.1 + 0.3, o: r() * 0.5 + 0.15 }))
  }, [])

  return (
    <>
      <div className="lp-night" aria-hidden="true">
        <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
          {dust.map((d, i) => <circle key={i} cx={d.x} cy={d.y} r={d.s} opacity={d.o} className="lp-dust" />)}
          {CONSTELLATIONS.map((c, ci) => (
            <g key={ci} transform={`translate(${c.at[0]} ${c.at[1]})`}>
              {c.links.map(([a, b], li) => (
                <line key={li} x1={c.pts[a][0]} y1={c.pts[a][1]} x2={c.pts[b][0]} y2={c.pts[b][1]} className="lp-link" />
              ))}
              {c.pts.map(([x, y], pi) => (
                <circle key={pi} cx={x} cy={y} r={pi === 0 ? 2.6 : 1.8} className={`lp-star ${(ci + pi) % 4 === 0 ? 'tw' : ''}`} style={{ animationDelay: `${(ci * 0.7 + pi * 0.4) % 4}s` }} />
              ))}
            </g>
          ))}
        </svg>
      </div>
      <div className="lp-rail" aria-hidden="true">
        <i className="lp-rail-fill" />
        <b className="lp-rail-dot"><span ref={pctRef}>0%</span></b>
      </div>
    </>
  )
}

/** Revela elementos [data-rv] quando entram na tela (uma só IntersectionObserver para a página). */
export function useReveal(root: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = root.current
    if (!el) return
    const items = el.querySelectorAll<HTMLElement>('[data-rv]')
    if (!('IntersectionObserver' in window)) { items.forEach((i) => i.classList.add('in')); return }
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target) }
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 })
    items.forEach((i) => io.observe(i))
    return () => io.disconnect()
  }, [root])
}
