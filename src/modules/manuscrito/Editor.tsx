import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import { classify, escapeHtml, sanitize } from '../../lib/text'
import { usePrefs } from '../../lib/prefs'

export interface EditorHandle {
  el: HTMLDivElement | null
  /** Força salvar depois de uma alteração feita por fora (ex.: assistente). */
  commit: () => void
}

interface Props {
  initialHtml: string
  /** Avisa que houve alteração; o HTML só é serializado quando quem salva pedir (barato por tecla). */
  onChange: (getHtml: () => string) => void
  fontSize?: number
  placeholder?: string
  onSelectionChange?: (range: Range | null) => void
}

function classifyP(p: Element) {
  const cls = classify(p.textContent ?? '')
  if (p.className !== cls) {
    if (cls) p.className = cls
    else p.removeAttribute('class')
  }
  if (p.hasAttribute('style')) p.removeAttribute('style')
}

/** Versão rápida para cada tecla: só o parágrafo do cursor e vizinhos. */
function normalizeAtCaret(root: HTMLElement) {
  const first = root.firstChild, last = root.lastChild
  if ((first && first.nodeName !== 'P') || (last && last.nodeName !== 'P')) return normalize(root)
  const sel = window.getSelection()
  const node = sel?.anchorNode
  const p = (node?.nodeType === Node.ELEMENT_NODE ? (node as Element) : node?.parentElement)?.closest('p')
  if (!p || !root.contains(p)) return
  classifyP(p)
  if (p.previousElementSibling) classifyP(p.previousElementSibling)
  if (p.nextElementSibling) classifyP(p.nextElementSibling)
}

/** Garante que todo conteúdo esteja em <p> e marca falas e quebras de cena. */
function normalize(root: HTMLElement) {
  root.childNodes.forEach((node) => {
    if (node.nodeType === Node.TEXT_NODE && node.textContent?.trim()) {
      const p = document.createElement('p')
      root.insertBefore(p, node)
      p.appendChild(node)
    } else if (node.nodeName === 'DIV') {
      const p = document.createElement('p')
      while (node.firstChild) p.appendChild(node.firstChild)
      root.replaceChild(p, node)
    }
  })
  root.querySelectorAll('p').forEach(classifyP)
}

function placeCaret(node: Node, offset: number) {
  const sel = window.getSelection()
  if (!sel) return
  const r = document.createRange()
  r.setStart(node, offset)
  r.collapse(true)
  sel.removeAllRanges()
  sel.addRange(r)
}

/**
 * Motor de escrita: uma página contínua com formatação literária automática.
 *  - Enter cria parágrafo com recuo; o primeiro parágrafo e o que segue uma quebra não têm recuo.
 *  - "- " no início do parágrafo vira travessão (—); "--" vira travessão em qualquer lugar.
 *  - "***", "#" ou "~" sozinhos numa linha viram uma quebra de cena com ornamento.
 *  - Colar texto de outro lugar vira parágrafos limpos.
 */
export const Editor = forwardRef<EditorHandle, Props>(function Editor({ initialHtml, onChange, fontSize, placeholder, onSelectionChange }, ref) {
  const el = useRef<HTMLDivElement>(null)
  const changeRef = useRef(onChange)
  changeRef.current = onChange

  const emit = (full = false) => {
    const node = el.current
    if (!node) return
    if (full) normalize(node)
    else normalizeAtCaret(node)
    changeRef.current(() => node.innerHTML)
  }

  useImperativeHandle(ref, () => ({ get el() { return el.current }, commit: () => emit(true) }))

  useEffect(() => {
    if (!el.current) return
    el.current.innerHTML = initialHtml ? sanitize(initialHtml) : ''
    try { document.execCommand('defaultParagraphSeparator', false, 'p') } catch { /* navegador antigo */ }
    // só no primeiro render deste capítulo
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const { prefs } = usePrefs()
  const autoRef = useRef(prefs.autoFormat)
  autoRef.current = prefs.autoFormat

  useEffect(() => {
    if (!onSelectionChange) return
    const on = () => {
      const sel = window.getSelection()
      if (!sel || !sel.rangeCount || !el.current) return onSelectionChange(null)
      const r = sel.getRangeAt(0)
      if (r.collapsed || !el.current.contains(r.commonAncestorContainer)) return onSelectionChange(null)
      onSelectionChange(r.cloneRange())
    }
    document.addEventListener('selectionchange', on)
    return () => document.removeEventListener('selectionchange', on)
  }, [onSelectionChange])

  useEffect(() => {
    const node = el.current
    if (!node) return
    const onBefore = (e: InputEvent) => {
      if (!autoRef.current) return
      if (e.inputType !== 'insertText' || !e.data) return
      const sel = window.getSelection()
      if (!sel || !sel.rangeCount || !sel.isCollapsed) return
      const r = sel.getRangeAt(0)
      const tn = r.startContainer
      if (tn.nodeType !== Node.TEXT_NODE) return
      const text = tn.textContent ?? ''
      const off = r.startOffset
      // "--" → "—"
      if (e.data === '-' && text[off - 1] === '-') {
        e.preventDefault()
        tn.textContent = text.slice(0, off - 1) + '—' + text.slice(off)
        placeCaret(tn, off)
        emit()
        return
      }
      // "- " no início do parágrafo → "— "
      if (e.data === ' ') {
        const p = (tn.parentElement as HTMLElement | null)?.closest('p')
        if (p) {
          const pre = document.createRange()
          pre.selectNodeContents(p)
          pre.setEnd(tn, off)
          if (pre.toString() === '-' || pre.toString() === '–') {
            e.preventDefault()
            tn.textContent = text.slice(0, off - 1) + '—\u00a0' + text.slice(off)
            placeCaret(tn, off + 1)
            emit()
            return
          }
          // " - " dentro de uma fala ("— Vem — disse ela") → " — "
          const before = pre.toString()
          if (/^\s*—/.test(before) && /\s[-–]$/.test(before) && (text[off - 1] === '-' || text[off - 1] === '–')) {
            e.preventDefault()
            tn.textContent = text.slice(0, off - 1) + '—\u00a0' + text.slice(off)
            placeCaret(tn, off + 1)
            emit()
          }
        }
      }
    }
    node.addEventListener('beforeinput', onBefore as EventListener)
    return () => node.removeEventListener('beforeinput', onBefore as EventListener)
  }, [])

  const onFocus = () => {
    const node = el.current
    if (node && !node.innerHTML.trim()) {
      node.innerHTML = '<p><br></p>'
      placeCaret(node.firstChild!, 0)
    }
  }

  const onPaste = (e: React.ClipboardEvent) => {
    e.preventDefault()
    const text = e.clipboardData.getData('text/plain')
    const lines = text.split(/\r?\n+/).map((l) => l.trim()).filter(Boolean)
    if (lines.length <= 1) document.execCommand('insertText', false, text.trim())
    else document.execCommand('insertHTML', false, lines.map((l) => `<p>${escapeHtml(l)}</p>`).join(''))
    emit(true)
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    // Ctrl/Cmd+B e I já funcionam nativamente; Tab não deve sair da página
    if (e.key === 'Tab') { e.preventDefault(); document.execCommand('insertText', false, ' ') }
  }

  return (
    <div
      ref={el}
      className="manuscript"
      contentEditable
      suppressContentEditableWarning
      spellCheck
      lang="pt-BR"
      role="textbox"
      aria-multiline="true"
      aria-label="Texto do capítulo"
      data-placeholder={placeholder}
      style={fontSize ? { fontSize } : undefined}
      onInput={() => emit()}
      onFocus={onFocus}
      onPaste={onPaste}
      onKeyDown={onKeyDown}
    />
  )
})
