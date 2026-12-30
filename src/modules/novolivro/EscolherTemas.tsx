import { motion } from 'framer-motion'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { IconPlus } from '../../components/icons'
import { lowPower } from '../../lib/perf'
import { Icone, MAX_TEMAS, TEMAS, TODOS, fraseResumo, semAcento, temaDe, type Tema } from './temas'

export const IconDado = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="4" y="4" width="16" height="16" rx="3.500" /><path d="M8.500 8.500v.1M15.500 8.500v.1M12 12v.1M8.500 15.500v.1M15.500 15.500v.1" strokeWidth="2.200" />
  </svg>
)

const LARG = 130

/** Leque de cartas: toque para escolher; a primeira escolhida é o tema principal. */
export function EscolherTemas({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  // Cartas que não estão na mesa inicial (da busca ou escritas pela autora) entram no fim do leque e lá ficam.
  const [naMesa, setNaMesa] = useState<string[]>(() => value.filter((v) => !TEMAS.some((t) => t.id === v)))
  const mesa = useMemo(() => [...TEMAS, ...naMesa.map(temaDe)], [naMesa])
  const ref = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(0)
  const [ativa, setAtiva] = useState<string | null>(null)
  const leve = lowPower()
  const [cheio, setCheio] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => setW(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const alternar = (id: string) => {
    setCheio(false)
    if (value.includes(id)) return onChange(value.filter((v) => v !== id))
    if (value.length >= MAX_TEMAS) return setCheio(true)
    onChange([...value, id])
  }
  const adicionar = (id: string) => {
    if (value.length < MAX_TEMAS && !mesa.some((t) => t.id === id)) setNaMesa((m) => [...m, id])
    if (!value.includes(id)) alternar(id)
  }
  const sortear = () => {
    const pool = [...TEMAS].sort(() => Math.random() - 0.5)
    setCheio(false)
    onChange(pool.slice(0, 1 + Math.floor(Math.random() * 3)).map((t) => t.id))
  }

  const leque = w >= 720
  const n = mesa.length
  const passo = Math.min(LARG * 0.86, (w - LARG - 40) / Math.max(1, n - 1))

  return (
    <div className="nl-escolha">
      <div className="nl-busca-linha">
        <Busca value={value} onPick={adicionar} />
        <button type="button" className="iconbtn nl-dado" onClick={sortear} aria-label="Sortear temas" title="Sortear temas"><IconDado /></button>
      </div>

      <div ref={ref} className={leque ? 'nl-leque' : 'nl-grade'} role="group" aria-label="Cartas de tema">
        {w > 0 && mesa.map((t, i) => {
          const k = n > 1 ? (i / (n - 1)) * 2 - 1 : 0
          const ordem = value.indexOf(t.id)
          const on = ordem >= 0
          const pos = leque
            ? { x: (i - (n - 1) / 2) * passo - LARG / 2, y: k * k * 52 - (on ? 46 : ativa === t.id ? 14 : 0), rotate: k * 9, opacity: 1 }
            : { x: 0, y: 0, rotate: 0, opacity: 1 }
          return (
            <motion.div
              key={t.id}
              className={`nl-carta ${on ? 'on' : ''}`}
              style={{ ['--tc' as string]: t.cor, ['--tf' as string]: t.fundo, zIndex: ativa === t.id ? 40 : on ? 20 + i : i }}
              initial={leve || !leque ? false : { x: -LARG / 2, y: 160, rotate: 0, opacity: 0 }}
              animate={pos}
              transition={leve ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 26, delay: ativa || value.length ? 0 : i * 0.03 }}
              onPointerEnter={(e) => e.pointerType === 'mouse' && setAtiva(t.id)}
              onPointerLeave={() => setAtiva((a) => (a === t.id ? null : a))}
            >
              <button type="button" className="nl-carta-face" aria-pressed={on} onClick={() => alternar(t.id)} onFocus={(e) => e.currentTarget.matches(':focus-visible') && setAtiva(t.id)} onBlur={() => setAtiva(null)}>
                <span className="nl-carta-icone"><Icone tema={t} size={46} /></span>
                <b className={`nl-carta-nome f-${t.fonte ?? 'cinzel'}`}>{t.nome}</b>
                <i className="nl-carta-frase">{t.frase}</i>
              </button>
              {ordem === 0 && <span className="nl-selo principal">Principal</span>}
              {ordem > 0 && <button type="button" className="nl-selo" onClick={() => onChange([t.id, ...value.filter((v) => v !== t.id)])} aria-label={`Tornar ${t.nome} o tema principal`} title="Tornar principal">+{ordem}</button>}
            </motion.div>
          )
        })}
      </div>

      <p className="nl-resumo serif" aria-live="polite">{fraseResumo(value)}</p>
      <p className={`nl-dica ${cheio ? 'error' : 'faint'}`} aria-live="polite">{cheio ? `Dá para escolher até ${MAX_TEMAS} temas. Tire um para trocar.` : value.length > 1 ? 'Toque no número de uma carta para torná-la a principal.' : 'A primeira carta escolhida é o tema principal.'}</p>
    </div>
  )
}

function Busca({ value, onPick }: { value: string[]; onPick: (id: string) => void }) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const alvo = semAcento(q)
  const itens: Tema[] = TODOS.filter((t) => !value.includes(t.id) && semAcento(t.nome).includes(alvo))
  const existe = TODOS.some((t) => semAcento(t.nome) === alvo) || value.some((v) => semAcento(v) === alvo)
  const novo = q.trim().replace(/,/g, '').slice(0, 28)

  useEffect(() => {
    if (!open) return
    const fora = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', fora)
    return () => document.removeEventListener('pointerdown', fora)
  }, [open])

  const pick = (id: string) => { onPick(id); setQ(''); setOpen(false) }
  const teclas = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && open) { e.preventDefault(); e.stopPropagation(); setOpen(false) }
    if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') {
      e.preventDefault()
      if (!alvo) return
      if (itens.length) pick(itens[0].id)
      else if (!existe && novo) pick(novo)
    }
  }

  return (
    <div className="nl-busca" ref={box} onKeyDown={teclas} onBlur={(e) => { if (e.relatedTarget && !box.current?.contains(e.relatedTarget as Node)) setOpen(false) }}>
      <input className="input" value={q} placeholder="Buscar ou criar um tema" aria-label="Buscar ou criar um tema" aria-expanded={open} onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onChange={(e) => { setQ(e.target.value); setOpen(true) }} />
      {open && (
        <div className="nl-opcoes">
          {itens.map((t) => <button type="button" key={t.id} onClick={() => pick(t.id)} style={{ ['--tc' as string]: t.cor }}><Icone tema={t} size={20} /><span>{t.nome}</span></button>)}
          {novo && !existe && <button type="button" onClick={() => pick(novo)}><IconPlus width={20} /><span>Criar o tema “{novo}”</span></button>}
          {!itens.length && (!novo || existe) && <p className="faint">Esse tema já está escolhido.</p>}
        </div>
      )}
    </div>
  )
}
