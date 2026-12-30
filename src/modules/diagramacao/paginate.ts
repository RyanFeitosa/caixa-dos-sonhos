import type { Book, Chapter, LayoutSettings } from '../../lib/db'
import { escapeHtml } from '../../lib/text'

export const DEFAULT_LAYOUT: LayoutSettings = {
  trim: '14x21', font: 'EB Garamond', fontSize: 11.5, leading: 1.45, indent: 6,
  marginTop: 18, marginBottom: 20, marginInner: 20, marginOuter: 15,
  header: 'title-chapter', pageNumbers: 'bottom-center', dropCap: true, chapterOrnament: true, paragraphSpacing: 0,
}

export const TRIMS: Record<LayoutSettings['trim'], { w: number; h: number; label: string }> = {
  '14x21': { w: 140, h: 210, label: '14 × 21 cm (padrão de romance)' },
  a5: { w: 148, h: 210, label: 'A5 · 14,8 × 21 cm' },
  '16x23': { w: 160, h: 230, label: '16 × 23 cm' },
  pocket: { w: 110, h: 180, label: 'Bolso · 11 × 18 cm' },
}

export const FONTS = ['EB Garamond', 'Cormorant Garamond', 'Georgia', 'Cinzel']

export const MM = 96 / 25.4 // px por mm em 96 dpi

export interface Page {
  kind: 'title' | 'blank' | 'body' | 'copyright' | 'plate'
  html: string
  chapterTitle?: string
  opening?: boolean
  /** Capítulo a que a página pertence. */
  chapterId?: string
  n: number
}

/** CSS que vale igual na prévia, na impressão e no PDF. */
export function pageCss(s: LayoutSettings, scope = '.bp') {
  return `
${scope}{position:relative;box-sizing:border-box;background:#fbf7ee;color:#1d140c;overflow:hidden;font-family:'${s.font}','EB Garamond',Georgia,serif;font-size:${s.fontSize}pt;line-height:${s.leading}}
${scope} .bp-body{position:absolute;overflow:hidden}
${scope} .bp-body p{margin:0 0 ${s.paragraphSpacing}em;text-indent:${s.indent}mm;text-align:justify;hyphens:auto;-webkit-hyphens:auto;orphans:1;widows:1}
${scope} .bp-body p:first-child,${scope} .bp-body p.quebra+p,${scope} .bp-body p.cont,${scope} .bp-body p.drop,${scope} .bp-open+p{text-indent:0}
${scope} .bp-body p.quebra{text-align:center;text-indent:0;margin:.6em 0;letter-spacing:.5em;color:#7a5a2a}
${scope} .bp-body p.quebra::before{content:'❦';letter-spacing:0}
${scope} .bp-body p.quebra>*,${scope} .bp-body p.quebra{font-size:0}
${scope} .bp-body p.quebra::before{font-size:${s.fontSize}pt}
${scope} .bp-open{text-align:center;padding-top:22%;margin-bottom:2.2em}
${scope} .bp-open small{display:block;font-family:Cinzel,serif;letter-spacing:.2em;font-size:.72em;color:#7a5a2a;margin-bottom:.6em}
${scope} .bp-open h2{font-family:Cinzel,serif;font-weight:500;font-size:1.65em;line-height:1.2;margin:0}
${scope} .bp-open em{display:block;font-size:1.05em;margin-top:.5em}
${scope} .bp-body p.corta{text-align-last:justify}
${scope} .bp-plate{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;max-width:none}
${scope} .bp-open i{display:block;color:#7a5a2a;margin-top:.5em;font-style:normal}
${scope} .bp-body .drop::first-letter{float:left;font-family:Cinzel,serif;font-size:3.3em;line-height:.85;padding:.06em .08em 0 0;color:#6e1118}
${scope} .bp-head,${scope} .bp-foot{position:absolute;left:0;right:0;font-size:.72em;letter-spacing:.12em;color:#6a5640;font-family:Cinzel,serif;text-transform:uppercase}
${scope} .bp-title{display:grid;place-items:center;text-align:center;height:100%;align-content:center;gap:.6em;padding:0 12%}
${scope} .bp-title h1{font-family:Cinzel,serif;font-weight:500;font-size:2.1em;line-height:1.15;margin:0}
${scope} .bp-title p{margin:0;font-style:italic}
${scope} .bp-title b{font-family:Cinzel,serif;font-weight:500;letter-spacing:.15em;font-size:.85em;margin-top:2.4em}
`
}

/** Recorta um parágrafo por palavras, mantendo a formatação de cada pedaço. */
function cutter(src: HTMLElement) {
  const nodes: { node: Text; start: number }[] = []
  let text = ''
  const walk = document.createTreeWalker(src, NodeFilter.SHOW_TEXT)
  for (let n = walk.nextNode() as Text | null; n; n = walk.nextNode() as Text | null) { nodes.push({ node: n, start: text.length }); text += n.data }
  const words = [...text.matchAll(/\S+/g)].map((m) => [m.index, m.index + m[0].length] as const)
  const place = (off: number, end: boolean) => {
    let i = nodes.length - 1
    while (i > 0 && (end ? nodes[i].start >= off : nodes[i].start > off)) i--
    return { node: nodes[i].node, offset: off - nodes[i].start }
  }
  return {
    count: words.length,
    slice(a: number, b: number): Node {
      const r = document.createRange()
      const s = place(words[a][0], false), e = place(words[b - 1][1], true)
      r.setStart(s.node, s.offset); r.setEnd(e.node, e.offset)
      let out: Node = r.cloneContents()
      // trecho inteiro dentro de um itálico: o recorte não traz a marca, então ela é refeita
      let up: Node | null = r.commonAncestorContainer
      if (up.nodeType === Node.TEXT_NODE) up = up.parentNode
      for (; up && up !== src; up = up.parentNode) { const w = up.cloneNode(false); w.appendChild(out); out = w }
      return out
    },
  }
}

/**
 * Pagina o livro medindo o texto de verdade numa caixa invisível do tamanho do miolo.
 * Capítulos começam sempre em página ímpar (à direita), como nos livros impressos.
 */
export function paginate(book: Book, chapters: Chapter[], s: LayoutSettings, maxPages = Infinity): Page[] {
  const trim = TRIMS[s.trim]
  const bodyW = (trim.w - s.marginInner - s.marginOuter) * MM
  const bodyH = (trim.h - s.marginTop - s.marginBottom) * MM

  const host = document.createElement('div')
  host.className = 'bp measure'
  host.style.cssText = `position:fixed;left:-99999px;top:0;width:${trim.w * MM}px;height:${trim.h * MM}px;visibility:hidden`
  const style = document.createElement('style')
  style.textContent = pageCss(s, '.measure')
  const body = document.createElement('div')
  body.className = 'bp-body'
  body.style.cssText = `width:${bodyW}px;height:${bodyH}px;left:0;top:0`
  host.append(style, body)
  document.body.appendChild(host)

  const pages: Page[] = []
  const push = (p: Omit<Page, 'n'>) => { pages.push({ ...p, n: pages.length + 1 }) }
  const fits = () => body.scrollHeight <= bodyH + 0.5

  try {
    push({ kind: 'title', html: `<div class="bp-title"><h1>${escapeHtml(book.title)}</h1>${book.subtitle ? `<p>${escapeHtml(book.subtitle)}</p>` : ''}<b>${escapeHtml(book.author)}</b></div>` })
    push({ kind: 'copyright', html: '' })

    chapters.forEach((ch, ci) => {
      if (pages.length >= maxPages) return
      if (ch.plate) {
        // a ilustração ocupa a página par, de frente para a abertura do capítulo
        if (pages.length % 2 === 0) push({ kind: 'blank', html: '' })
        push({ kind: 'plate', html: `<img class="bp-plate" src="${escapeHtml(ch.plate)}" alt="">`, chapterTitle: ch.title, chapterId: ch.id })
      }
      if (pages.length % 2 === 1) push({ kind: 'blank', html: '' })
      const doc = new DOMParser().parseFromString(`<div>${ch.content}</div>`, 'text/html')
      const paras = [...doc.body.firstElementChild!.querySelectorAll('p')].filter((p) => (p.textContent ?? '').trim())
      const opening = `<div class="bp-open">${s.chapterOrnament ? `<small>${ci + 1}</small>` : ''}<h2>${escapeHtml(ch.title)}</h2>${ch.subtitle ? `<em>${escapeHtml(ch.subtitle)}</em>` : ''}${s.chapterOrnament ? '<i>❦</i>' : ''}</div>`
      body.innerHTML = opening
      let isOpening = true
      let first = true

      const flushPage = () => {
        push({ kind: 'body', html: body.innerHTML, chapterTitle: ch.title, chapterId: ch.id, opening: isOpening })
        isOpening = false
        body.innerHTML = ''
      }

      /** Distribui um parágrafo pelas páginas, quebrando entre palavras sem perder itálico e negrito. */
      const spill = (src: HTMLElement, cls: string) => {
        const cut = cutter(src)
        let at = 0
        while (at < cut.count && pages.length < maxPages) {
          const q = document.createElement('p')
          const c = at ? 'cont' : cls
          if (c) q.className = c
          body.appendChild(q)
          let a = 0, b = cut.count - at
          while (a < b) {
            const m = Math.ceil((a + b) / 2)
            q.replaceChildren(cut.slice(at, at + m))
            if (fits()) a = m; else b = m - 1
          }
          if (a === 0) {
            q.remove()
            if (body.childElementCount === 0) a = 1 // palavra maior que a página: força
            else { flushPage(); continue }
            body.appendChild(q)
          }
          q.replaceChildren(cut.slice(at, at + a))
          at += a
          if (at < cut.count) { q.classList.add('corta'); flushPage() }
        }
      }

      for (const src of paras) {
        if (pages.length >= maxPages) break
        const p = document.createElement('p')
        if (src.className) p.className = src.className
        if (first && s.dropCap && !p.className) p.className = 'drop'
        first = false
        p.innerHTML = src.innerHTML
        body.appendChild(p)
        if (fits()) continue
        p.remove()
        spill(p, p.className)
      }
      if (body.innerHTML || isOpening) flushPage()
    })
  } finally {
    host.remove()
  }
  return pages.slice(0, maxPages)
}

/** Monta o HTML de uma página (cabeçalho, miolo e número) em px reais. */
export function pageInner(pg: Page, book: Book, s: LayoutSettings): string {
  const trim = TRIMS[s.trim]
  const recto = pg.n % 2 === 1
  const inner = s.marginInner * MM, outer = s.marginOuter * MM
  const left = recto ? inner : outer
  const bodyStyle = `left:${left}px;top:${s.marginTop * MM}px;width:${(trim.w - s.marginInner - s.marginOuter) * MM}px;height:${(trim.h - s.marginTop - s.marginBottom) * MM}px`
  if (pg.kind === 'title' || pg.kind === 'plate') return pg.html
  if (pg.kind !== 'body') return ''
  let head = ''
  if (s.header !== 'none' && !pg.opening) {
    const text = s.header === 'title-chapter' ? (recto ? pg.chapterTitle ?? '' : book.title) : (recto ? book.title : book.author)
    head = `<div class="bp-head" style="top:${(s.marginTop * MM) / 2 - 6}px;padding:0 ${recto ? outer : inner}px 0 ${left}px;text-align:center">${escapeHtml(text)}</div>`
  }
  let num = ''
  if (s.pageNumbers !== 'none') {
    const outerAlign = recto ? 'right' : 'left'
    const align = s.pageNumbers === 'bottom-center' ? 'center' : outerAlign
    const top = s.pageNumbers === 'top-outer' ? `top:${(s.marginTop * MM) / 2 - 6}px` : `bottom:${(s.marginBottom * MM) / 2 - 6}px`
    num = `<div class="bp-foot" style="${top};padding:0 ${recto ? outer : inner}px 0 ${left}px;text-align:${align}">${pg.n}</div>`
  }
  return `${head}<div class="bp-body" style="${bodyStyle}">${pg.html}</div>${num}`
}
