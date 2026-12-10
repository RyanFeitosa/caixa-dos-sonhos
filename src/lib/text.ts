/**
 * Utilidades de texto literário: HTML restrito do manuscrito, formatação automática e importação .docx.
 * O manuscrito guarda só <p> (com classes "quebra" e "fala"), <em>, <strong> e <br>.
 */
const INLINE: Record<string, string> = { EM: 'em', I: 'em', STRONG: 'strong', B: 'strong', BR: 'br' }
export const SCENE_BREAK = /^(\*\s*){3}$|^#$|^~$|^❦$/

export const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')

function inlineHtml(node: Node): string {
  let out = ''
  node.childNodes.forEach((n) => {
    if (n.nodeType === Node.TEXT_NODE) out += escapeHtml(n.textContent ?? '')
    else if (n.nodeType === Node.ELEMENT_NODE) {
      const tag = INLINE[(n as Element).tagName]
      if (tag === 'br') out += '<br>'
      else if (tag) out += `<${tag}>${inlineHtml(n)}</${tag}>`
      else out += inlineHtml(n)
    }
  })
  return out
}

export function classify(text: string): string {
  const t = text.trim()
  if (SCENE_BREAK.test(t)) return 'quebra'
  if (/^[—–]/.test(t)) return 'fala'
  return ''
}

/** Limpa qualquer HTML para o formato do manuscrito. */
export function sanitize(html: string): string {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html')
  const root = doc.body.firstElementChild!
  const blocks: string[] = []
  const pushBlock = (el: Node) => {
    const inner = inlineHtml(el).trim()
    const text = el.textContent ?? ''
    if (!inner) return
    const cls = classify(text)
    blocks.push(cls ? `<p class="${cls}">${inner}</p>` : `<p>${inner}</p>`)
  }
  let loose: Node[] = []
  const flush = () => {
    if (!loose.length) return
    const tmp = doc.createElement('p')
    loose.forEach((n) => tmp.appendChild(n.cloneNode(true)))
    pushBlock(tmp)
    loose = []
  }
  root.childNodes.forEach((n) => {
    const tag = n.nodeType === Node.ELEMENT_NODE ? (n as Element).tagName : ''
    if (/^(P|DIV|H[1-6]|LI|BLOCKQUOTE)$/.test(tag)) {
      flush()
      if ((n as Element).querySelector('p,div,li')) {
        (n as Element).querySelectorAll('p,li').forEach(pushBlock)
      } else pushBlock(n)
    } else if (tag === 'UL' || tag === 'OL') {
      flush();
      (n as Element).querySelectorAll('li').forEach(pushBlock)
    } else loose.push(n)
  })
  flush()
  return blocks.join('')
}

export function plainToHtml(text: string): string {
  return text
    .split(/\r?\n+/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const cls = classify(l)
      return cls ? `<p class="${cls}">${escapeHtml(l)}</p>` : `<p>${escapeHtml(l)}</p>`
    })
    .join('')
}

export function htmlToParagraphs(html: string): { text: string; cls: string; html: string }[] {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html')
  return [...doc.body.firstElementChild!.querySelectorAll('p')].map((p) => ({ text: p.textContent ?? '', cls: p.className, html: p.innerHTML }))
}

/** Importa um .docx: cada Título 1/2 vira um capítulo; o resto vira parágrafos limpos. */
export async function importDocx(file: File): Promise<{ title: string; html: string }[]> {
  const mammoth = await import('mammoth')
  const buf = await file.arrayBuffer()
  const { value } = await mammoth.convertToHtml({ arrayBuffer: buf })
  const doc = new DOMParser().parseFromString(`<div>${value}</div>`, 'text/html')
  const root = doc.body.firstElementChild!
  const chapters: { title: string; html: string }[] = []
  let cur: { title: string; parts: string[] } | null = null
  root.childNodes.forEach((n) => {
    const el = n as Element
    if (el.tagName === 'H1' || el.tagName === 'H2') {
      if (cur) chapters.push({ title: cur.title, html: sanitize(cur.parts.join('')) })
      cur = { title: (el.textContent ?? '').trim() || 'Capítulo', parts: [] }
    } else {
      if (!cur) cur = { title: file.name.replace(/\.docx$/i, ''), parts: [] }
      cur.parts.push(el.outerHTML ?? escapeHtml(n.textContent ?? ''))
    }
  })
  const last = cur as { title: string; parts: string[] } | null
  if (last) chapters.push({ title: last.title, html: sanitize(last.parts.join('')) })
  return chapters.filter((c) => c.html || c.title)
}
