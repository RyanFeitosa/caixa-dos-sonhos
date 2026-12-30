import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { strip } from '../../lib/guardian'
import { searchEnts, TYPE_LABEL, type Ent } from '../../lib/mundo'
import { Portal } from '../../components/ui'
import { IconPlus } from '../../components/icons'
import type { EditorHandle } from './Editor'

const LINK = /^(?:de|da|do|das|dos)$/
const MAX = 48
interface Active { p: HTMLElement; at: number; q: string }
type Item = { kind: 'ent'; ent: Ent } | { kind: 'novo'; label: string; as: string }

const paraText = (p: HTMLElement) => (p.textContent ?? '').replace(/\u00a0/g, ' ')

function pointIn(p: HTMLElement, off: number): { node: Text; offset: number } | null {
  const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT)
  let last: Text | null = null
  for (let n = w.nextNode() as Text | null; n; n = w.nextNode() as Text | null) {
    if (off <= n.data.length) return { node: n, offset: off }
    off -= n.data.length
    last = n
  }
  return last ? { node: last, offset: last.data.length } : null
}
function rangeIn(p: HTMLElement, a: number, b: number): Range | null {
  const s = pointIn(p, a), e = pointIn(p, b)
  if (!s || !e) return null
  const r = document.createRange()
  r.setStart(s.node, s.offset); r.setEnd(e.node, e.offset)
  return r
}
/** Parágrafo e posição do cursor dentro do editor. */
function caretIn(root: HTMLElement): { p: HTMLElement; off: number } | null {
  const sel = window.getSelection()
  if (!sel?.rangeCount || !sel.isCollapsed || !root.contains(sel.anchorNode)) return null
  const n = sel.anchorNode!
  const p = (n.nodeType === Node.ELEMENT_NODE ? (n as Element) : n.parentElement)?.closest('p') as HTMLElement | null
  if (!p || !root.contains(p)) return null
  const r = document.createRange()
  r.selectNodeContents(p)
  r.setEnd(n, sel.anchorOffset)
  return { p, off: r.toString().length }
}

/**
 * Até onde vai o nome depois do @. `done` = já veio algo que não faz parte do nome.
 * Segue enquanto couber no nome de uma ficha, ou enquanto parecer nome próprio ("Torre de Vidro").
 */
export function mentionExtent(text: string, forms: string[]): { name: string; done: boolean } {
  const m = text.match(/^[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/u)
  if (!m) return { name: '', done: text.length > 0 }
  let end = m[0].length
  const proper = /^\p{Lu}/u.test(text)
  const fits = (s: string) => { const k = strip(s); return forms.some((f) => f.startsWith(k)) }
  let solid = end
  for (;;) {
    const rest = text.slice(end)
    if (!rest) break
    const next = rest.match(/^ ([\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*)/u)
    if (!next) {
      if (rest !== ' ') return { name: text.slice(0, solid), done: true }
      // espaço no fim: só espera a próxima palavra se o nome ainda puder continuar
      const name = text.slice(0, solid)
      const exact = forms.includes(strip(name))
      return { name, done: end === solid && (exact ? !fits(text) : !proper && !fits(text)) }
    }
    const to = end + next[0].length
    const known = fits(text.slice(0, to))
    const like = proper && (/^\p{Lu}/u.test(next[1]) || LINK.test(next[1]) || (to === text.length && next[1] === 'd'))
    if (!known && !like) return { name: text.slice(0, solid), done: true }
    end = to
    if (!LINK.test(next[1]) && next[1] !== 'd') solid = end
  }
  return { name: text.slice(0, solid), done: false }
}

/**
 * Citações com @: ao digitar "@" abre a lista de fichas. O @ some assim que a citação termina,
 * e o texto fica só com o nome (na tela, no arquivo salvo e na impressão).
 */
export function Mencoes({ editor, ents, onCite, onCreate }: {
  editor: React.RefObject<EditorHandle | null>
  ents: Ent[]
  /** Nome citado com @ que ainda não tem ficha. */
  onCite: (name: string) => void
  onCreate: (kind: string, name: string) => void
}) {
  const [view, setView] = useState<{ q: string; left: number; top: number; bottom: number } | null>(null)
  const [pick, setPick] = useState(0)
  const active = useRef<Active | null>(null)
  const busy = useRef(false)
  const list = useRef<HTMLDivElement>(null)

  const forms = useMemo(() => ents.flatMap((e) => e.forms.map((f) => ({ key: strip(f), f }))), [ents])
  const keys = useMemo(() => forms.map((f) => f.key), [forms])

  const q = view?.q.trim() ?? ''
  const items = useMemo<Item[]>(() => {
    if (!view) return []
    const s = strip(q)
    const byName = q ? searchEnts(ents, q).filter((e) => [e.name, ...e.forms].some((n) => strip(n).includes(s))) : ents
    const out: Item[] = byName.slice(0, 6).map((ent) => ({ kind: 'ent', ent }))
    if (q && !keys.includes(s)) {
      out.push({ kind: 'novo', label: 'Criar personagem', as: 'Personagem' }, { kind: 'novo', label: 'Criar local', as: 'Local' }, { kind: 'novo', label: 'Criar outra ficha', as: 'Objeto' })
    }
    return out
  }, [view, q, ents, keys])
  useEffect(() => { setPick(0) }, [q])

  const close = useCallback(() => { active.current = null; setView(null) }, [])

  /** Troca "@trecho" pelo nome limpo. Pelo comando do navegador, para o Ctrl+Z continuar valendo. */
  const replace = useCallback((a: Active, len: number, name: string) => {
    const el = editor.current?.el
    const r = rangeIn(a.p, a.at, a.at + 1 + len)
    if (!el || !r || !r.toString().startsWith('@')) return
    const caret = caretIn(el)
    busy.current = true
    const sel = window.getSelection()!
    sel.removeAllRanges(); sel.addRange(r)
    document.execCommand('insertText', false, name)
    if (caret) {
      const tail = a.at + 1 + len
      const same = caret.p === a.p
      const off = !same ? caret.off : caret.off >= tail ? caret.off - (1 + len) + name.length : a.at + name.length
      const pt = pointIn(caret.p, off)
      if (pt) sel.collapse(pt.node, pt.offset)
    }
    busy.current = false
  }, [editor])

  /** Fecha a citação: tira o @, acerta a grafia pela ficha ou guarda o nome como "sem ficha". */
  const finish = useCallback((a: Active) => {
    close()
    const text = paraText(a.p)
    if (!a.p.isConnected || text[a.at] !== '@') return
    const { name } = mentionExtent(text.slice(a.at + 1, a.at + 1 + MAX), keys)
    if (!name) return // um @ solto fica como está
    const known = forms.find((f) => f.f === name) ?? forms.find((f) => f.key === strip(name))
    replace(a, name.length, known?.f ?? name)
    if (!known && /^\p{Lu}/u.test(name)) onCite(name)
  }, [close, forms, keys, onCite, replace])

  const choose = useCallback((it: Item) => {
    const a = active.current
    if (!a) return
    const len = a.q.trimEnd().length
    const typed = a.q.trim()
    close()
    if (it.kind === 'ent') {
      // o nome sai na forma que ela começou a digitar: "@as" vira "Ashgard", e não "Reino de Ashgard"
      const k = strip(typed)
      const form = it.ent.forms.find((f) => strip(f) === k) ?? (k ? it.ent.forms.find((f) => strip(f).startsWith(k)) : undefined)
      replace(a, len, form ?? it.ent.name)
    } else {
      const name = typed[0].toUpperCase() + typed.slice(1)
      replace(a, len, name)
      onCreate(it.as, name)
    }
  }, [close, onCreate, replace])

  const live = useRef({ items, pick, choose, finish, keys })
  live.current = { items, pick, choose, finish, keys }

  useEffect(() => {
    const el = editor.current?.el
    if (!el) return
    const show = (a: Active) => {
      const r = rangeIn(a.p, a.at, a.at + 1)?.getBoundingClientRect()
      if (r) setView({ q: a.q, left: r.left, top: r.top, bottom: r.bottom })
    }
    const tick = (composing: boolean) => {
      const a = active.current
      if (!a || busy.current) return
      const c = caretIn(el)
      if (!c || c.p !== a.p || c.off <= a.at || paraText(a.p)[a.at] !== '@') {
        // saiu da citação sem terminar (clicou em outro lugar) ou apagou o @
        if (a.p.isConnected && paraText(a.p)[a.at] === '@' && a.q) live.current.finish(a)
        else close()
        return
      }
      a.q = paraText(a.p).slice(a.at + 1, c.off)
      const { name, done } = mentionExtent(a.q, live.current.keys)
      if (done && !composing) return name ? live.current.finish(a) : close()
      if (a.q.length > MAX) return close()
      show(a)
    }
    const onInput = (e: Event) => {
      if (busy.current) return
      const composing = (e as InputEvent).isComposing
      if (!active.current) {
        const c = caretIn(el)
        if (!c) return
        const t = paraText(c.p)
        // não confunde com e-mail: o @ precisa abrir a palavra
        if (t[c.off - 1] !== '@' || /[\p{L}\p{N}]/u.test(t[c.off - 2] ?? ' ')) return
        active.current = { p: c.p, at: c.off - 1, q: '' }
      }
      tick(composing)
    }
    const onEnd = () => tick(false)
    const onSel = () => { if (active.current && !busy.current) tick(true) }
    const onBlur = () => window.setTimeout(() => { const a = active.current; if (a && document.activeElement !== el) { if (a.q) live.current.finish(a); else close() } })
    const onKey = (e: KeyboardEvent) => {
      if (!active.current || e.isComposing) return
      const { items, pick, choose } = live.current
      const stop = () => { e.preventDefault(); e.stopPropagation() }
      if (e.key === 'Escape') { stop(); close() }
      else if (!items.length) return
      else if (e.key === 'ArrowDown') { stop(); setPick((pick + 1) % items.length) }
      else if (e.key === 'ArrowUp') { stop(); setPick((pick - 1 + items.length) % items.length) }
      else if (e.key === 'Enter' || e.key === 'Tab') { stop(); choose(items[Math.min(pick, items.length - 1)]) }
    }
    const onScroll = () => { if (active.current) show(active.current) }
    el.addEventListener('input', onInput)
    el.addEventListener('compositionend', onEnd)
    el.addEventListener('blur', onBlur)
    el.addEventListener('keydown', onKey, true)
    document.addEventListener('selectionchange', onSel)
    window.addEventListener('scroll', onScroll, true)
    return () => {
      el.removeEventListener('input', onInput)
      el.removeEventListener('compositionend', onEnd)
      el.removeEventListener('blur', onBlur)
      el.removeEventListener('keydown', onKey, true)
      document.removeEventListener('selectionchange', onSel)
      window.removeEventListener('scroll', onScroll, true)
    }
  }, [editor, close])

  useEffect(() => { list.current?.querySelector('.on')?.scrollIntoView({ block: 'nearest' }) }, [pick])

  if (!view) return null
  const up = view.bottom + 330 > window.innerHeight && view.top > window.innerHeight / 2
  const style: React.CSSProperties = {
    left: Math.max(12, Math.min(view.left - 12, window.innerWidth - 312)),
    ...(up ? { bottom: window.innerHeight - view.top + 6 } : { top: view.bottom + 6 }),
  }
  const firstNew = items.findIndex((i) => i.kind === 'novo')
  return (
    <Portal>
      <div className="mencoes glass glass-strong" style={style} role="listbox" aria-label="Citar do seu mundo" ref={list} onMouseDown={(e) => e.preventDefault()}>
        {!items.length && <p className="faint wp-small">Digite um nome para citar ou criar a ficha.</p>}
        {items.map((it, i) => (
          <div key={it.kind === 'ent' ? it.ent.id : it.as}>
            {i === firstNew && <small className="eyebrow mn-sec">Sem ficha: “{q}”</small>}
            <button role="option" aria-selected={i === pick} className={i === pick ? 'on' : ''} onMouseEnter={() => setPick(i)} onClick={() => choose(it)}>
              {it.kind === 'ent'
                ? <><EntDot ent={it.ent} /><span><b>{it.ent.name}</b><small>{[TYPE_LABEL[it.ent.type], it.ent.sub].filter(Boolean).slice(it.ent.type === 'ficha' && it.ent.sub ? 1 : 0).join(' · ')}</small></span></>
                : <><i className="mn-dot plus"><IconPlus width={13} /></i><span><b>{it.label}</b></span></>}
            </button>
          </div>
        ))}
      </div>
    </Portal>
  )
}

export function EntDot({ ent, size }: { ent: Ent; size?: 'big' }) {
  return (
    <i className={`mn-dot ${ent.type} ${size ?? ''}`} style={{ background: ent.image ? undefined : `linear-gradient(135deg, ${ent.color ?? '#9b1c24'}, #0008)` }}>
      {ent.image ? <img src={ent.image} alt="" /> : ent.name.slice(0, 1)}
    </i>
  )
}
