import { AnimatePresence, motion } from 'framer-motion'
import { lazy, Suspense, useState } from 'react'
import { useWorkspace } from '../../auth/session'
import { openFicha } from '../../lib/mundo'
import { ModuleHead, Tabs } from '../../components/ui'
import Cenas from './Cenas'
import { QuadrosDeEnredo } from './QuadroEnredo'
import '../../styles/enredo.css'

const LinhasDoTempo = lazy(() => import('../universo/tempo/LinhasDoTempo'))
const Arvores = lazy(() => import('../universo/arvores/Arvores'))

type Aba = 'quadro' | 'tempo' | 'familia' | 'cenas' | 'mural'
const ABAS: { id: Aba; label: string }[] = [
  { id: 'quadro', label: 'Quadro' }, { id: 'tempo', label: 'Linha do tempo' }, { id: 'familia', label: 'Família' }, { id: 'cenas', label: 'Cenas' }, { id: 'mural', label: 'Mural' },
]
const KEY = 'cds:enredo-aba'

/** Enredo: a história vista de cima. O tempo e a família são os mesmos do Universo, abertos aqui ao lado do quadro. */
export default function Enredo() {
  const { book, ownerId, setActiveChapterId } = useWorkspace()
  const [aba, setAbaRaw] = useState<Aba>(() => { const v = localStorage.getItem(KEY) as Aba; return ABAS.some((a) => a.id === v) ? v : 'quadro' })
  const setAba = (a: Aba) => { setAbaRaw(a); try { localStorage.setItem(KEY, a) } catch { /* */ } }
  if (!book) return null
  const universo = (tab: string) => { try { localStorage.setItem('cds:uni-aba', tab) } catch { /* */ } location.hash = 'universo' }
  const chapter = (id: string) => { setActiveChapterId(id); location.hash = 'manuscrito' }

  return (
    <div className="en">
      <ModuleHead title="Enredo"><Tabs id="enredo" value={aba} onChange={setAba} items={ABAS} /></ModuleHead>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={aba} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transitionEnd: { transform: 'none' } }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
          <Suspense fallback={<p className="muted">Abrindo…</p>}>
            {aba === 'quadro' && <QuadrosDeEnredo key={book.id} bookId={book.id} ownerId={ownerId} />}
            {aba === 'tempo' && <LinhasDoTempo bookId={book.id} ownerId={ownerId} onOpenChar={(id) => openFicha('personagem', id)} onOpenPlaces={() => universo('locais')} onOpenChapter={chapter} />}
            {aba === 'familia' && <Arvores bookId={book.id} ownerId={ownerId} only="genealogica" onOpenRef={(r) => (r.type === 'char' ? openFicha('personagem', r.id) : r.type === 'place' ? openFicha('local', r.id) : universo('regras'))} />}
            {(aba === 'cenas' || aba === 'mural') && <Cenas view={aba} />}
          </Suspense>
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
