import type { Book, LayoutSettings } from '../../lib/db'
import { tokenize } from '../../lib/guardian'
import { paginate } from '../diagramacao/paginate'

/**
 * Ponte entre o texto plano (um parágrafo por linha) e o DOM do editor.
 * Permite marcar palavras com a API de destaques do CSS, sem tocar no HTML salvo.
 */
export interface TextIndex { text: string; segs: { node: Text; start: number }[]; paras: { el: HTMLElement; start: number; end: number }[] }

export function buildIndex(root: HTMLElement): TextIndex {
  let text = ''
  const segs: TextIndex['segs'] = []
  const paras: TextIndex['paras'] = []
  const ps = [...root.children].filter((e) => e.tagName === 'P') as HTMLElement[]
  ps.forEach((p, i) => {
    if (i) text += '\n'
    const start = text.length
    const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT)
    for (let n = w.nextNode() as Text | null; n; n = w.nextNode() as Text | null) { segs.push({ node: n, start: text.length }); text += n.data }
    paras.push({ el: p, start, end: text.length })
  })
  return { text, segs, paras }
}

function locate(idx: TextIndex, off: number): { node: Text; offset: number } | null {
  let lo = 0, hi = idx.segs.length - 1, best = -1
  while (lo <= hi) { const m = (lo + hi) >> 1; if (idx.segs[m].start <= off) { best = m; lo = m + 1 } else hi = m - 1 }
  if (best < 0) return null
  const s = idx.segs[best]
  return { node: s.node, offset: Math.min(off - s.start, s.node.data.length) }
}

export function rangeOf(idx: TextIndex, start: number, end: number): Range | null {
  const a = locate(idx, start), b = locate(idx, end)
  if (!a || !b) return null
  const r = document.createRange()
  try { r.setStart(a.node, a.offset); r.setEnd(b.node, b.offset) } catch { return null }
  return r
}

/** Posição no texto plano de um ponto do DOM (ex.: onde a autora clicou). */
export function offsetOf(idx: TextIndex, node: Node, offset: number): number | null {
  const s = idx.segs.find((x) => x.node === node)
  if (s) return s.start + offset
  const p = idx.paras.find((x) => x.el === node || x.el.contains(node))
  return p ? p.start : null
}

export function caretFromPoint(x: number, y: number): { node: Node; offset: number } | null {
  const d = document as Document & { caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null }
  if (d.caretPositionFromPoint) { const p = d.caretPositionFromPoint(x, y); return p ? { node: p.offsetNode, offset: p.offset } : null }
  const r = document.caretRangeFromPoint?.(x, y)
  return r ? { node: r.startContainer, offset: r.startOffset } : null
}

/** Pinta um conjunto de destaques (sem alterar o DOM). Sem suporte no navegador: simplesmente não marca. */
export function paint(name: string, ranges: Range[]) {
  const reg = (CSS as unknown as { highlights?: Map<string, unknown> }).highlights
  const H = (window as unknown as { Highlight?: new (...r: Range[]) => unknown }).Highlight
  if (!reg || !H) return
  if (ranges.length) reg.set(name, new H(...ranges)); else reg.delete(name)
}

/**
 * Onde começa cada página do capítulo na impressão: usa a MESMA paginação da Diagramação
 * e devolve o índice da palavra que abre cada página (a partir da 2ª).
 */
export function pageStarts(book: Book, title: string, html: string, s: LayoutSettings, subtitle?: string): number[] {
  const pages = paginate(book, [{ id: 'x', ownerId: '', bookId: book.id, title, subtitle, order: 1, content: html, wordCount: 0, createdAt: 0, updatedAt: 0 }], s)
    .filter((p) => p.kind === 'body')
  const starts: number[] = []
  let acc = 0
  pages.forEach((p, i) => {
    if (i) starts.push(acc)
    const d = document.createElement('div')
    d.innerHTML = p.html
    d.querySelector('.bp-open')?.remove()
    acc += tokenize(d.textContent ?? '').length
  })
  return starts
}
