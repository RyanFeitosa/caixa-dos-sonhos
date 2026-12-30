import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { IconMore } from '../components/icons'
import { MODULES, findModule, type ModuleDef } from './modules'

const GRUPOS = [
  ['biblioteca', 'manuscrito', 'universo', 'roteiro', 'reservado-8'],
  ['diagramacao', 'progresso', 'musica'],
  ['reservado-9', 'reservado-10', 'configuracoes'],
]
const NO_CELULAR = ['biblioteca', 'manuscrito', 'universo', 'roteiro']

const conhecidos = new Set(GRUPOS.flat())
const grupos = GRUPOS.map((g) => g.map(findModule).filter((m): m is ModuleDef => !!m))
// módulo novo que ninguém colocou em um grupo ainda aparece junto do último
grupos[2].unshift(...MODULES.filter((m) => !conhecidos.has(m.id)))

function Item({ m, ativo, go }: { m: ModuleDef; ativo: boolean; go: (id: string) => void }) {
  return (
    <button
      type="button"
      className={`dock-item ${m.reserved ? 'reserved' : ''}`}
      aria-current={ativo ? 'page' : undefined}
      aria-label={m.reserved ? `${m.title} (em breve)` : m.title}
      onClick={() => go(m.id)}
    >
      {ativo && <motion.i layoutId="dock-ativo" className="dock-ativo" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
      <span className="dock-icone"><m.Icon /></span>
      <span className="dock-nome">{m.label}</span>
      <span className="dock-dica" aria-hidden="true">{m.label}{m.reserved && <small>em breve</small>}</span>
    </button>
  )
}

/** Navegação: um dock flutuante embaixo da tela. No celular, quatro atalhos e "Mais". */
export function Dock({ active, go }: { active: string; go: (id: string) => void }) {
  const [mais, setMais] = useState(false)
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!mais) return
    const fora = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setMais(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setMais(false) }
    window.addEventListener('pointerdown', fora)
    window.addEventListener('keydown', esc)
    return () => { window.removeEventListener('pointerdown', fora); window.removeEventListener('keydown', esc) }
  }, [mais])
  const ir = (id: string) => { setMais(false); go(id) }
  const resto = grupos.flat().filter((m) => !NO_CELULAR.includes(m.id))
  const noResto = resto.some((m) => m.id === active)
  return (
    <nav ref={ref} className="sidenav dock" aria-label="Módulos">
      <AnimatePresence>
        {mais && (
          <motion.div className="dock-mais glass glass-strong" initial={{ opacity: 0, y: 16, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10, scale: 0.98 }} transition={{ duration: 0.2 }}>
            {resto.map((m) => (
              <button key={m.id} type="button" className={m.reserved ? 'reserved' : ''} aria-current={active === m.id ? 'page' : undefined} onClick={() => ir(m.id)}>
                <m.Icon /><span>{m.label}</span>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
      <div className="dock-barra glass glass-strong">
        {grupos.map((g, i) => (
          <div key={i} className="dock-grupo">
            {g.map((m) => <div key={m.id} className={NO_CELULAR.includes(m.id) ? 'dock-cel' : 'dock-desk'}><Item m={m} ativo={active === m.id} go={ir} /></div>)}
          </div>
        ))}
        <button type="button" className={`dock-item dock-botao-mais ${noResto ? 'on' : ''}`} aria-expanded={mais} onClick={() => setMais((v) => !v)}>
          <span className="dock-icone"><IconMore /></span><span className="dock-nome">Mais</span>
        </button>
      </div>
    </nav>
  )
}
