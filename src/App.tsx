import { AnimatePresence, motion } from 'framer-motion'
import { useEffect } from 'react'
import { useSession } from './auth/session'
import { Landing } from './auth/Landing'
import { AuthModal } from './auth/AuthModal'
import { Workspace } from './workspace/Workspace'
import { Sky } from './components/Sky'
import { useHash } from './lib/hash'
import { usePrefs } from './lib/prefs'

/**
 * Jornada: Landing → Acesso (modal de vidro) → Workspace.
 * Transições cinematográficas por dissolução com desfoque.
 */
export default function App() {
  const { profile, theme } = useSession()
  const [hash, go] = useHash()
  const { prefs } = usePrefs()
  const inWorkspace = !!profile

  // Ao entrar ou sair do espaço de trabalho, a página volta ao topo.
  useEffect(() => { window.scrollTo(0, 0) }, [inWorkspace])

  useEffect(() => {
    if (inWorkspace && (hash === '' || hash === 'entrar')) go(prefs.inicio)
  }, [inWorkspace, hash, go, prefs.inicio])

  const showAuth = !inWorkspace && hash !== '' && !hash.startsWith('lp-')

  return (
    <>
      {/* A tela inicial cobre a pintura inteira, então ela fica parada até a Caixa abrir. */}
      <Sky dim={inWorkspace} aberto={inWorkspace && hash === 'biblioteca'} theme={theme} />
      <AnimatePresence mode="wait">
        {inWorkspace ? (
          <motion.div key="ws" initial={{ opacity: 0, scale: 1.02 }} animate={{ opacity: 1, scale: 1, transitionEnd: { transform: 'none' } }} exit={{ opacity: 0 }} transition={{ duration: 0.7 }}>
            <Workspace route={hash} go={go} />
          </motion.div>
        ) : (
          <motion.div key="landing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 1.04 }} transition={{ duration: 0.7 }}>
            <Landing onEnter={() => go('entrar')} />
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>{showAuth && <AuthModal onClose={() => { history.replaceState(null, '', location.pathname + location.search); go('') ; window.dispatchEvent(new HashChangeEvent('hashchange')) }} />}</AnimatePresence>
    </>
  )
}
