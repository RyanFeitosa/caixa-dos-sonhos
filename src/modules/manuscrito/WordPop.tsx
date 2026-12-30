import { motion } from 'framer-motion'
import { useLayoutEffect, useRef, useState } from 'react'
import type { Issue } from '../../lib/guardian'
import type { Ent } from '../../lib/mundo'
import { describe, synonyms } from '../../lib/thesaurus'
import { Portal } from '../../components/ui'
import { IconX } from '../../components/icons'
import { CriarFicha } from './Mundo'

export type Pop =
  | { kind: 'rep'; word: string; count: number; key: string; rect: DOMRect; replace: (w: string) => void }
  | { kind: 'contra'; issue: Issue; rect: DOMRect }
  | { kind: 'novo'; name: string; count: number; rect: DOMRect }

/** Cartão que abre ao clicar numa palavra marcada no texto. */
export function WordPop({ pop, onClose, onIgnoreWord, onDismissIssue, onOpenChar, ents, onCreate, onAlias, onIgnoreName }: {
  pop: Pop
  onClose: () => void
  onIgnoreWord: (key: string) => void
  onDismissIssue: (id: string) => void
  onOpenChar: (id: string) => void
  ents: Ent[]
  onCreate: (kind: string, name: string) => void
  onAlias: (e: Ent, name: string) => void
  onIgnoreName: (name: string) => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ left: pop.rect.left, top: pop.rect.bottom + 8 })
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const w = el.offsetWidth, h = el.offsetHeight
    let left = Math.min(Math.max(12, pop.rect.left - 20), window.innerWidth - w - 12)
    let top = pop.rect.bottom + 10
    if (top + h > window.innerHeight - 12) top = Math.max(12, pop.rect.top - h - 10)
    if (left < 12) left = 12
    setPos({ left, top })
  }, [pop])

  let body: React.ReactNode
  if (pop.kind === 'rep') {
    const syn = synonyms(pop.word)
    body = (
      <>
        <header className="wp-head"><b className="serif">{pop.word}</b>{syn && <small>{describe(syn.hit)}</small>}</header>
        <p className="wp-note">Você já usou “{syn?.hit.entry.lemma ?? pop.word.toLowerCase()}” <b>{pop.count}×</b> neste capítulo.{syn ? ' Que tal trocar por:' : ''}</p>
        {syn ? syn.groups.map((g) => (
          <div key={g.label} className="wp-group">
            <small>{g.label}</small>
            <div className="wp-chips">{g.words.map((w) => <button key={w} onClick={() => { pop.replace(w); onClose() }}>{w}</button>)}</div>
          </div>
        )) : <p className="faint wp-small">Esta palavra ainda não está no dicionário de sinônimos.</p>}
        <footer className="wp-foot"><button className="linkish" onClick={() => { onIgnoreWord(pop.key); onClose() }}>Não marcar mais esta palavra</button></footer>
      </>
    )
  } else if (pop.kind === 'contra') {
    const i = pop.issue
    body = (
      <>
        <header className="wp-head"><b className="serif">{i.title}</b></header>
        <p className="wp-note">{i.detail}</p>
        <p className="faint wp-small">Verifique se foi de propósito (uma mudança na história) ou um descuido.</p>
        <footer className="wp-actions">
          <button className="wp-btn" onClick={() => { onOpenChar(i.charId); onClose() }}>Abrir ficha</button>
          <button className="wp-btn ghost" onClick={() => { onDismissIssue(i.id); onClose() }}>É de propósito</button>
        </footer>
      </>
    )
  } else {
    body = (
      <>
        <header className="wp-head"><b className="serif">{pop.name}</b><small>Sem ficha</small></header>
        <p className="wp-note calm">Citado {pop.count}× neste capítulo. Criar ficha como:</p>
        <CriarFicha name={pop.name} ents={ents} onCreate={(k, n) => { onCreate(k, n); onClose() }} onAlias={(e, n) => { onAlias(e, n); onClose() }} onIgnore={(n) => { onIgnoreName(n); onClose() }} />
      </>
    )
  }

  return (
    <Portal>
      <div className="wp-scrim" onMouseDown={onClose} />
      <motion.div ref={box} className={`wordpop glass glass-strong wp-${pop.kind}`} style={pos} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} role="dialog">
        <button className="wp-x" onClick={onClose} aria-label="Fechar"><IconX width={14} /></button>
        {body}
      </motion.div>
    </Portal>
  )
}
