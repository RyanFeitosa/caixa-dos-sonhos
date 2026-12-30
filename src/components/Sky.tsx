import { motion, useMotionValue, useScroll, useSpring, useTransform, type MotionValue } from 'framer-motion'
import { useEffect } from 'react'
import { lowPower } from '../lib/perf'
import { usePrefs } from '../lib/prefs'
import { cenaDe, srcSetDaCena } from '../lib/cenas'

/**
 * Fundo atmosférico: uma pintura de paisagem fantástica (public/arte) com véu na cor do tema.
 *
 * Desempenho: é uma única imagem estática. Na landing ela tem um parallax leve, que só move
 * a camada pronta pela GPU (sem repintar). No workspace fica parada e mais escura;
 * com `aberto` (Biblioteca) o véu é mais leve e a pintura aparece mais.
 */
export function Sky({ dim = false, aberto = false, scrollParallax = false }: { dim?: boolean; aberto?: boolean; scrollParallax?: boolean; theme?: string }) {
  const mx = useMotionValue(0)
  const my = useMotionValue(0)
  const px = useSpring(mx, { stiffness: 40, damping: 20 })
  const pyPointer = useSpring(my, { stiffness: 40, damping: 20 })
  const { scrollY } = useScroll()
  const py = useTransform([pyPointer, scrollY] as MotionValue<number>[], ([a, s]: number[]) => a + (scrollParallax ? -s * 0.06 : 0))
  const { prefs, customBg } = usePrefs()
  const still = dim || !scrollParallax || lowPower()
  const cena = cenaDe(prefs.fundo)
  const fundo = prefs.fundo === 'minha' && !customBg ? 'paisagem' : prefs.fundo

  useEffect(() => {
    if (still) { mx.set(0); my.set(0); return }
    let raf = 0
    let last: PointerEvent | null = null
    const onMove = (e: PointerEvent) => {
      last = e
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        if (!last) return
        mx.set((last.clientX / window.innerWidth - 0.5) * -24)
        my.set((last.clientY / window.innerHeight - 0.5) * -14)
      })
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => { window.removeEventListener('pointermove', onMove); cancelAnimationFrame(raf) }
  }, [mx, my, still])

  return (
    <div className={`sky ${dim ? 'dim' : ''} ${aberto ? 'aberto' : ''}`} aria-hidden="true">
      {fundo !== 'liso' && (
        <motion.div className={`sky-layer sky-art fundo-${fundo}`} style={still ? undefined : { x: px, y: py }}>
          {(cena || fundo === 'paisagem') && (
            <img
              key={cena?.id ?? 'paisagem'}
              src={cena && cena.id !== 'paisagem' ? `./arte/${cena.id}.webp` : './arte/paisagem-1600.webp'}
              srcSet={srcSetDaCena(cena?.id ?? 'paisagem')}
              sizes="100vw"
              alt=""
              decoding="async"
              fetchPriority="high"
            />
          )}
          {fundo === 'minha' && customBg && <img src={customBg} alt="" decoding="async" />}
        </motion.div>
      )}
      <div className="sky-sun" />
      <div className="sky-veil" />
    </div>
  )
}
