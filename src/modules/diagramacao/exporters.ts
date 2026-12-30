import type { Book, Chapter, LayoutSettings } from '../../lib/db'
import { zip } from '../../lib/zip'
import { escapeHtml } from '../../lib/text'
import { pageCss, pageInner, TRIMS, type Page } from './paginate'

/** Regras @font-face já carregadas no app, para o documento de impressão usar as mesmas fontes offline. */
function fontFaceCss(): string {
  const out: string[] = []
  for (const sheet of [...document.styleSheets]) {
    let rules: CSSRuleList
    try { rules = sheet.cssRules } catch { continue }
    for (const r of [...rules]) {
      if (r instanceof CSSFontFaceRule) {
        // torna as URLs absolutas
        out.push(r.cssText.replace(/url\(["']?([^"')]+)["']?\)/g, (_m, u) => `url("${new URL(u, sheet.href ?? document.baseURI).href}")`))
      }
    }
  }
  return out.join('\n')
}

/** Abre a impressão do navegador com páginas no tamanho exato (salvar como PDF de gráfica). */
export async function printDocument(htmlPages: string, css: string, w: number, h: number): Promise<void> {
  const iframe = document.createElement('iframe')
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'
  document.body.appendChild(iframe)
  const doc = iframe.contentDocument!
  doc.open()
  doc.write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Impressão</title><style>
${fontFaceCss()}
@page{size:${w}mm ${h}mm;margin:0}
html,body{margin:0;padding:0}
.sheet{width:${w}mm;height:${h}mm;page-break-after:always;break-after:page;position:relative;overflow:hidden}
${css}
</style></head><body>${htmlPages}</body></html>`)
  doc.close()
  await doc.fonts?.ready
  await new Promise((r) => setTimeout(r, 300))
  try {
    iframe.contentWindow!.focus()
    iframe.contentWindow!.print()
  } finally {
    setTimeout(() => iframe.remove(), 60_000)
  }
}

export async function exportPdf(book: Book, pages: Page[], s: LayoutSettings) {
  const t = TRIMS[s.trim]
  const html = pages.map((p) => `<div class="sheet bp" style="width:${t.w}mm;height:${t.h}mm">${pageInner(p, book, s)}</div>`).join('')
  await printDocument(html, pageCss(s, '.bp'), t.w, t.h)
}

const xml = (s: string) => escapeHtml(s)
const xhtml = (title: string, body: string) => `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="pt-BR" xml:lang="pt-BR">
<head><meta charset="utf-8"/><title>${xml(title)}</title><link rel="stylesheet" type="text/css" href="estilo.css"/></head>
<body>${body}</body></html>`

/** Gera um EPUB 3 válido, com sumário, a partir dos capítulos. */
export function buildEpub(book: Book, chapters: Chapter[], s: LayoutSettings, coverSrc?: string | null): Blob {
  const id = `urn:uuid:${book.id}`
  const modified = new Date().toISOString().replace(/\.\d+Z$/, 'Z')
  const css = `body{font-family:"${s.font}",Georgia,serif;line-height:${s.leading};margin:0 5%}
p{margin:0;text-indent:1.5em;text-align:justify}
p:first-of-type,p.quebra+p{text-indent:0}
p.quebra{text-align:center;text-indent:0;margin:1em 0}
h1{font-variant:small-caps;text-align:center;font-weight:normal;margin:3em 0 2em}
.titulo{text-align:center;margin-top:30%}
.arte{text-align:center;page-break-after:always}
.arte img{max-width:100%;max-height:100%}
p.sub{text-align:center;text-indent:0;font-style:italic;margin:-1em 0 2em}`
  const files: { name: string; data: string | Uint8Array }[] = []
  const media: string[] = []
  /** Guarda uma imagem (data URL) no pacote e devolve o caminho; null se não for um formato aceito em e-books. */
  const image = (src: string | null | undefined, name: string, extra = ''): string | null => {
    const m = src?.match(/^data:(image\/(jpeg|png|gif|webp|svg\+xml));base64,(.+)$/s)
    if (!m) return null
    const path = `img/${name}.${m[2] === 'jpeg' ? 'jpg' : m[2] === 'svg+xml' ? 'svg' : m[2]}`
    files.push({ name: `OEBPS/${path}`, data: Uint8Array.from(atob(m[3]), (c) => c.charCodeAt(0)) })
    media.push(`<item id="${name}" href="${path}" media-type="${m[1]}"${extra}/>`)
    return path
  }
  files.push(
    { name: 'mimetype', data: 'application/epub+zip' },
    { name: 'META-INF/container.xml', data: `<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>` },
    { name: 'OEBPS/estilo.css', data: css },
    { name: 'OEBPS/rosto.xhtml', data: xhtml(book.title, `<div class="titulo"><h1>${xml(book.title)}</h1>${book.subtitle ? `<p style="text-align:center"><em>${xml(book.subtitle)}</em></p>` : ''}<p style="text-align:center">${xml(book.author)}</p></div>`) },
  )
  const cover = image(coverSrc, 'capa', ' properties="cover-image"')
  if (cover) files.push({ name: 'OEBPS/capa.xhtml', data: xhtml('Capa', `<div class="arte"><img src="${cover}" alt="${xml(`Capa de ${book.title}`)}"/></div>`) })
  chapters.forEach((c, i) => {
    const plate = image(c.plate, `ilustracao-${i + 1}`)
    const body = c.content
      .replace(/<br>/g, '<br/>')
      .replace(/&nbsp;/g, '&#160;')
      .replace(/<p class="quebra">.*?<\/p>/g, '<p class="quebra">❦</p>')
    files.push({ name: `OEBPS/cap-${i + 1}.xhtml`, data: xhtml(c.title, `<section epub:type="chapter">${plate ? `<div class="arte"><img src="${plate}" alt=""/></div>` : ''}<h1>${xml(c.title)}</h1>${c.subtitle ? `<p class="sub">${xml(c.subtitle)}</p>` : ''}${body}</section>`) })
  })
  const nav = xhtml('Sumário', `<nav epub:type="toc" id="toc"><h1>Sumário</h1><ol>${chapters.map((c, i) => `<li><a href="cap-${i + 1}.xhtml">${xml(c.title)}</a></li>`).join('')}</ol></nav>`)
  files.push({ name: 'OEBPS/nav.xhtml', data: nav })
  files.push({ name: 'OEBPS/content.opf', data: `<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid" xml:lang="pt-BR">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
<dc:identifier id="bookid">${id}</dc:identifier><dc:title>${xml(book.title)}</dc:title><dc:creator>${xml(book.author)}</dc:creator><dc:language>pt-BR</dc:language>
<meta property="dcterms:modified">${modified}</meta></metadata>
<manifest>
<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
<item id="css" href="estilo.css" media-type="text/css"/>
<item id="rosto" href="rosto.xhtml" media-type="application/xhtml+xml"/>
${chapters.map((_, i) => `<item id="c${i + 1}" href="cap-${i + 1}.xhtml" media-type="application/xhtml+xml"/>`).join('\n')}
${cover ? '<item id="pcapa" href="capa.xhtml" media-type="application/xhtml+xml"/>' : ''}
${media.join('\n')}
</manifest>
<spine>${cover ? '<itemref idref="pcapa"/>' : ''}<itemref idref="rosto"/><itemref idref="nav"/>${chapters.map((_, i) => `<itemref idref="c${i + 1}"/>`).join('')}</spine>
</package>` })
  return new Blob([zip(files)], { type: 'application/epub+zip' })
}
