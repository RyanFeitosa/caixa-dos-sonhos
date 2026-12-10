import { AnimatePresence, motion } from 'framer-motion'
import { useEffect } from 'react'
import { useSession } from './auth/session'
import { Landing } from './auth/Landing'
import { AuthModal } from './auth/AuthModal'
import { Workspace } from './workspace/Workspace'
import { Sky } from './components/Sky'
import { useHash } from './lib/hash'

/**
 * Jornada: Landing → Acesso (modal de vidro) → Workspace.
 * Transições cinematográficas por dissolução com desfoque.
 */
export default function App() {
  const { profile } = useSession()
  const [hash, go] = useHash()
  const inWorkspace = !!profile

  useEffect(() => {
    if (inWorkspace && (hash === '' || hash === 'entrar')) go('manuscrito')
  }, [inWorkspace, hash, go])

  const showAuth = !inWorkspace && hash !== '' && hash !== 'recursos' && hash !== 'sobre'

  return (
    <>
      <Sky dim={inWorkspace} scrollParallax={!inWorkspace} />
      <AnimatePresence mode="wait">
        {inWorkspace ? (
          <motion.div key="ws" initial={{ opacity: 0, filter: 'blur(14px)' }} animate={{ opacity: 1, filter: 'blur(0px)', transitionEnd: { filter: 'none' } }} exit={{ opacity: 0, filter: 'blur(14px)' }} transition={{ duration: 0.9 }}>
            <Workspace route={hash} go={go} />
          </motion.div>
        ) : (
          <motion.div key="landing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 1.04, filter: 'blur(16px)' }} transition={{ duration: 0.9 }}>
            <Landing onEnter={() => go('entrar')} />
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>{showAuth && <AuthModal onClose={() => { history.replaceState(null, '', location.pathname + location.search); go('') ; window.dispatchEvent(new HashChangeEvent('hashchange')) }} />}</AnimatePresence>
    </>
  )
}
