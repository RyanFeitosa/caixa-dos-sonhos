import { AnimatePresence, motion, useMotionValue, useSpring } from 'framer-motion'
import { createContext, useCallback, useContext, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { IconX } from './icons'

/** Botão pílula com brilho que segue o cursor e efeito magnético. */
export function Pill({ variant, size, magnetic = false, className = '', children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'gold' | 'ghost' | 'danger'; size?: 'small'; magnetic?: boolean
}) {
  const ref = useRef<HTMLButtonElement>(null)
  const x = useSpring(useMotionValue(0), { stiffness: 220, damping: 15 })
  const y = useSpring(useMotionValue(0), { stiffness: 220, damping: 15 })
  const onMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    el.style.setProperty('--mx', `${e.clientX - r.left}px`)
    el.style.setProperty('--my', `${e.clientY - r.top}px`)
    if (magnetic && e.pointerType === 'mouse') {
      x.set((e.clientX - (r.left + r.width / 2)) * 0.25)
      y.set((e.clientY - (r.top + r.height / 2)) * 0.35)
    }
  }
  const reset = () => { x.set(0); y.set(0) }
  const cls = ['pill', variant, size, className].filter(Boolean).join(' ')
  const { onDrag: _d, onDragStart: _ds, onDragEnd: _de, onAnimationStart: _as, ...safe } = rest as Record<string, unknown>
  void _d; void _ds; void _de; void _as
  return (
    <motion.button
      ref={ref}
      className={cls}
      style={{ x, y }}
      whileTap={{ scale: 0.96 }}
      onPointerMove={onMove}
      onPointerLeave={reset}
      {...(safe as object)}
    >
      {children}
    </motion.button>
  )
}

/** Cartão de vidro que inclina levemente em 3D ao passar o mouse. */
export function TiltCard({ children, className = '' }: { children: ReactNode; className?: string }) {
  const rx = useSpring(0, { stiffness: 120, damping: 14 })
  const ry = useSpring(0, { stiffness: 120, damping: 14 })
  return (
    <motion.div
      className={`glass ${className}`}
      style={{ rotateX: rx, rotateY: ry, transformPerspective: 900 }}
      onPointerMove={(e) => {
        if (e.pointerType !== 'mouse') return
        const r = e.currentTarget.getBoundingClientRect()
        ry.set(((e.clientX - r.left) / r.width - 0.5) * 10)
        rx.set(-((e.clientY - r.top) / r.height - 0.5) * 10)
      }}
      onPointerLeave={() => { rx.set(0); ry.set(0) }}
      whileHover={{ y: -6 }}
    >
      {children}
    </motion.div>
  )
}

export function Tabs<T extends string>({ value, onChange, items, id }: { value: T; onChange: (v: T) => void; items: { id: T; label: string }[]; id: string }) {
  return (
    <div className="tabs" role="tablist">
      {items.map((it) => (
        <button key={it.id} role="tab" aria-selected={value === it.id} onClick={() => onChange(it.id)}>
          {value === it.id && <motion.i layoutId={`tab-${id}`} className="tab-bg" transition={{ type: 'spring', stiffness: 400, damping: 34 }} />}
          <span>{it.label}</span>
        </button>
      ))}
    </div>
  )
}

export function Sheet({ open, onClose, title, children, actions }: { open: boolean; onClose: () => void; title: string; children: ReactNode; actions?: ReactNode }) {
  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          <motion.div className="overlay" style={{ zIndex: 55 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.aside
            className="sheet glass glass-strong"
            role="dialog" aria-label={title}
            initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 260, damping: 32 }}
          >
            <div className="spread">
              <h2 className="display">{title}</h2>
              <div className="row">{actions}<Pill size="small" className="icon" variant="ghost" onClick={onClose} aria-label="Fechar"><IconX /></Pill></div>
            </div>
            <div className="stack">{children}</div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>,
    document.body,
  )
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="field"><span>{label}</span>{children}</label>
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return <div className="empty"><h3>{title}</h3>{children && <div>{children}</div>}{action}</div>
}

export function ModuleHead({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <header className="module-head">
      <div><h1 className="display">{title}</h1>{sub && <p>{sub}</p>}</div>
      {children && <div className="row">{children}</div>}
    </header>
  )
}

/* ---------- Avisos ---------- */
const ToastCtx = createContext<(msg: string) => void>(() => {})
export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<string | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const show = useCallback((m: string) => {
    setMsg(m)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setMsg(null), 3600)
  }, [])
  return (
    <ToastCtx.Provider value={show}>
      {children}
      <AnimatePresence>
        {msg && (
          <motion.div className="toast glass glass-strong" role="status" initial={{ opacity: 0, y: 20, x: '-50%' }} animate={{ opacity: 1, y: 0, x: '-50%' }} exit={{ opacity: 0, y: 10, x: '-50%' }}>
            {msg}
          </motion.div>
        )}
      </AnimatePresence>
    </ToastCtx.Provider>
  )
}
export const useToast = () => useContext(ToastCtx)

/** Lê uma imagem, reduz para no máximo `max` px e devolve um data URL leve para guardar offline. */
export function readImage(file: File, max = 900): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * k)
      c.height = Math.round(img.height * k)
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(url)
      resolve(c.toDataURL('image/webp', 0.86))
    }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Imagem inválida')) }
    img.src = url
  })
}

/** Baixa um arquivo gerado no aparelho. */
export function downloadBlob(blob: Blob, name: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 4000)
}

export const timeAgo = (t: number) => {
  const s = Math.round((Date.now() - t) / 1000)
  if (s < 60) return 'agora'
  const m = Math.round(s / 60)
  if (m < 60) return `há ${m} min`
  const h = Math.round(m / 60)
  if (h < 24) return `há ${h} h`
  const d = Math.round(h / 24)
  return d === 1 ? 'ontem' : `há ${d} dias`
}

/** Renderiza fora da árvore animada (elementos `position: fixed` dentro de transform/filter perdem a referência da tela). */
export function Portal({ children }: { children: ReactNode }) {
  return createPortal(children, document.body)
}
