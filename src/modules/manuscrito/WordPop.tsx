import { motion } from 'framer-motion'
import { useLayoutEffect, useRef, useState } from 'react'
import type { Issue } from '../../lib/guardian'
import { TYPE_LABEL, type Ent } from '../../lib/mundo'
import { describe, synonyms } from '../../lib/thesaurus'
import { Portal } from '../../components/ui'
import { IconX } from '../../components/icons'
import { CriarFicha } from './Mundo'

export type Pop =
  | { kind: 'rep'; word: string; count: number; key: string; rect: DOMRect; replace: (w: string) => void }
  | { kind: 'contra'; issue: Issue; rect: DOMRect }
  | { kind: 'nome'; ent: Ent; others: Ent[]; rect: DOMRect }
  | { kind: 'novo'; name: string; count: number; rect: DOMRect }

const ATTR_LABEL: Record<string, string> = { idade: 'Idade', especie: 'Espécie / raça', olhos: 'Olhos', cabelo: 'Cabelo', pele: 'Pele', altura: 'Altura', pronome: 'Ele ou ela' }

/** Cartão que abre ao clicar numa palavra marcada no texto. */
export function WordPop({ pop, onClose, onIgnoreWord, onDismissIssue, onOpenChar, onOpenEnt, onPeek, ents, onCreate, onAlias, onIgnoreName }: {
  pop: Pop
  onClose: () => void
  onIgnoreWord: (key: string) => void
  onDismissIssue: (id: string) => void
  onOpenChar: (id: string) => void
  onOpenEnt: (e: Ent) => void
  /** Abre a ficha no painel, ao lado do texto. */
  onPeek: (e: Ent) => void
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
  } else if (pop.kind === 'novo') {
    body = (
      <>
        <header className="wp-head"><b className="serif">{pop.name}</b><small>Sem ficha</small></header>
        <p className="wp-note calm">Citado {pop.count}× neste capítulo. Criar ficha como:</p>
        <CriarFicha name={pop.name} ents={ents} onCreate={(k, n) => { onCreate(k, n); onClose() }} onAlias={(e, n) => { onAlias(e, n); onClose() }} onIgnore={(n) => { onIgnoreName(n); onClose() }} />
      </>
    )
  } else {
    const c = pop.ent
    const attrs = Object.entries(c.char?.attrs ?? {}).filter(([, v]) => v)
    body = (
      <>
        <div className="wp-char">
          <span className="wp-portrait" style={{ background: c.image ? undefined : `linear-gradient(135deg, ${c.color ?? '#9b1c24'}, #0008)` }}>
            {c.image ? <img src={c.image} alt="" /> : c.name.slice(0, 1)}
          </span>
          <span><small className="eyebrow">{TYPE_LABEL[c.type]}</small><b className="serif" style={{ display: 'block', fontSize: 21 }}>{c.name}</b><small className="faint">{c.sub || (c.char ? 'Sem papel definido' : 'Sem tipo definido')}</small></span>
        </div>
        {c.text && <p className="wp-small" style={{ margin: '8px 0' }}>{c.text.length > 220 ? c.text.slice(0, 220) + '…' : c.text}</p>}
        {attrs.length > 0 && <dl className="wp-attrs">{attrs.map(([k, v]) => <div key={k}><dt>{ATTR_LABEL[k] ?? k}</dt><dd>{v}</dd></div>)}</dl>}
        {c.aliases.length > 0 && <p className="faint wp-small">Também citado como: {c.aliases.join(', ')}</p>}
        {pop.others.length > 0 && <p className="faint wp-small">O mesmo nome também é de: {pop.others.map((o) => <button key={o.id} className="linkish" onClick={() => { onPeek(o); onClose() }}>{o.name}</button>)}</p>}
        <footer className="wp-actions"><button className="wp-btn" onClick={() => { onPeek(c); onClose() }}>Ver ao lado do texto</button><button className="wp-btn ghost" onClick={() => { onOpenEnt(c); onClose() }}>Ficha completa</button></footer>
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
