import { motion, useMotionValue, useScroll, useSpring, useTransform, type MotionValue } from 'framer-motion'
import { useEffect, useMemo } from 'react'

/**
 * Céu pintado em camadas, inspirado em tetos renascentistas: luz dourada central,
 * raios, nuvens volumosas e uma cidadela distante. Tudo vetorial (funciona offline).
 * Parallax suave pelo ponteiro e pela rolagem.
 */
function Cloud({ x, y, s, o = 1, id }: { x: number; y: number; s: number; o?: number; id: string }) {
  // cúmulo feito de bolhas sobrepostas, com sombra na base
  const puffs = useMemo(() => {
    let seed = Math.abs([...id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7))
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    return Array.from({ length: 14 }, (_, i) => {
      const t = i / 13
      return {
        cx: (t - 0.5) * 300 + (rnd() - 0.5) * 30,
        cy: -Math.sin(t * Math.PI) * 46 + (rnd() - 0.5) * 22,
        r: 30 + Math.sin(t * Math.PI) * 42 + rnd() * 18,
      }
    })
  }, [id])
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} opacity={o} filter="url(#soft)">
      {puffs.map((p, i) => <circle key={i} cx={p.cx} cy={p.cy} r={p.r} fill="url(#cloudFill)" />)}
      <ellipse cx="0" cy="22" rx="170" ry="26" fill="var(--cloud-shade)" opacity="0.55" />
    </g>
  )
}

function Layer({ px, py, k, children, className = '' }: { px: MotionValue<number>; py: MotionValue<number>; k: number; children: React.ReactNode; className?: string }) {
  const x = useTransform(px, (v) => v * k)
  const y = useTransform(py, (v) => v * k)
  return <motion.div className={`sky-layer ${className}`} style={{ x, y }}>{children}</motion.div>
}

export function Sky({ dim = false, scrollParallax = false }: { dim?: boolean; scrollParallax?: boolean }) {
  const mx = useMotionValue(0)
  const my = useMotionValue(0)
  const px = useSpring(mx, { stiffness: 40, damping: 20 })
  const pyPointer = useSpring(my, { stiffness: 40, damping: 20 })
  const { scrollY } = useScroll()
  const scrollShift = useTransform(scrollY, (v) => (scrollParallax ? -v * 0.15 : 0))
  const py = useTransform([pyPointer, scrollShift] as MotionValue<number>[], ([a, b]: number[]) => a + b * 0.35)

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const onMove = (e: PointerEvent) => {
      mx.set((e.clientX / window.innerWidth - 0.5) * -40)
      my.set((e.clientY / window.innerHeight - 0.5) * -24)
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => window.removeEventListener('pointermove', onMove)
  }, [mx, my])

  return (
    <div className={`sky ${dim ? 'dim' : ''}`} aria-hidden="true">
      <svg width="0" height="0" style={{ position: 'absolute' }}>
        <defs>
          <radialGradient id="cloudFill" cx="45%" cy="30%" r="75%">
            <stop offset="0%" stopColor="#fffaf0" stopOpacity="0.95" />
            <stop offset="45%" stopColor="var(--cloud)" />
            <stop offset="100%" stopColor="var(--cloud-shade)" />
          </radialGradient>
          <linearGradient id="mountFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--mount)" stopOpacity="0.55" />
            <stop offset="100%" stopColor="var(--mount)" stopOpacity="0.95" />
          </linearGradient>
          <filter id="soft" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="11" /></filter>
        </defs>
      </svg>

      <Layer px={px} py={py} k={0.2}><div className="sky-sun" /><div className="sky-rays" /></Layer>

      <Layer px={px} py={py} k={0.35} className="drift slow">
        <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
          <Cloud id="a" x={180} y={220} s={0.9} o={0.55} />
          <Cloud id="b" x={1350} y={170} s={1.1} o={0.5} />
          <Cloud id="c" x={820} y={110} s={0.7} o={0.4} />
        </svg>
      </Layer>

      <Layer px={px} py={py} k={0.55}>
        <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice">
          {/* montanhas e cidadela */}
          <g transform="translate(330 40) scale(0.92)"><path d="M0 720 L140 640 L260 690 L420 590 L560 670 L700 610 L780 640 L800 520 L812 520 L815 480 L826 460 L838 480 L840 520 L858 520 L862 560 L880 560 L884 500 L896 485 L908 500 L912 560 L940 580 L1060 620 L1200 560 L1360 650 L1480 600 L1600 660 L1600 900 L0 900Z" fill="url(#mountFill)" />
          <path d="M826 460 l12 -26 l12 26z M884 500 l12 -22 l12 22z" fill="var(--mount)" />
          <circle cx="832" cy="505" r="3" fill="#ffd690" opacity="0.8" />
          <circle cx="896" cy="530" r="2.5" fill="#ffd690" opacity="0.7" /></g>
        </svg>
      </Layer>

      <Layer px={px} py={py} k={0.9} className="drift">
        <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice">
          <Cloud id="d" x={120} y={830} s={1.8} o={0.75} />
          <Cloud id="e" x={620} y={900} s={1.5} o={0.7} />
          <Cloud id="f" x={1100} y={870} s={1.9} o={0.75} />
          <Cloud id="g" x={1520} y={810} s={1.6} o={0.7} />
        </svg>
      </Layer>

      <div className="sky-veil" />
      <div className="sky-grain" />
    </div>
  )
}
