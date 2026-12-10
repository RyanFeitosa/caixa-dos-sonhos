import { motion } from 'framer-motion'
import type { ModuleDef } from '../../workspace/modules'
import { ModuleHead } from '../../components/ui'

/** Posições 8, 9 e 10: rota e menu já existem; o módulo entra aqui quando for criado. */
export function Reserved({ mod }: { mod: ModuleDef }) {
  return (
    <>
      <ModuleHead title={mod.title} sub="Este espaço da Caixa ainda está guardado." />
      <motion.div className="empty glass" style={{ padding: '72px 20px' }} initial={{ scale: 0.98 }} animate={{ scale: 1 }}>
        <motion.div animate={{ y: [0, -8, 0] }} transition={{ duration: 4, repeat: Infinity }} style={{ color: 'var(--gold)' }}>
          <mod.Icon width={56} height={56} />
        </motion.div>
        <h3>Módulo {mod.n} · em breve</h3>
        <p className="muted" style={{ maxWidth: 460, margin: 0 }}>
          A rota <code>#{mod.id}</code> e o lugar no menu já estão prontos. Quando este módulo for construído, ele aparece aqui sem mudar o resto da Caixa.
        </p>
      </motion.div>
    </>
  )
}
