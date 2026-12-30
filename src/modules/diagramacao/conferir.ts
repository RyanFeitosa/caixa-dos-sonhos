import type { Book, Chapter, Cover, LayoutSettings } from '../../lib/db'
import type { Page } from './paginate'

export type Etapa = 'texto' | 'estilo' | 'leitura' | 'grafica' | 'capa' | 'ebook'
export interface Aviso {
  id: string
  texto: string
  /** Explicação curta de por que importa ou do que fazer. */
  dica?: string
  capId?: string
  pagina?: number
  /** Correção automática no texto do capítulo. */
  corrige?: Conserto
}
export type Conserto = 'espacos' | 'aspas' | 'travessao' | 'reticencias' | 'pontuacao'

const plural = (n: number, um: string, mais: string) => `${n} ${n === 1 ? um : mais}`
interface Regra { id: Conserto; acha: RegExp; diz: (n: number) => string; dica: string }
const REGRAS: Regra[] = [
  { id: 'travessao', acha: /^\s*[-–](?=\s*[\p{L}¿¡"“])/u, diz: (n) => plural(n, 'fala começa', 'falas começam') + ' com hífen', dica: 'Fala de personagem usa travessão (—).' },
  { id: 'aspas', acha: /"/g, diz: (n) => plural(n, 'aspa reta', 'aspas retas'), dica: 'No livro impresso as aspas são curvas (“\u00a0”).' },
  { id: 'espacos', acha: /[ \u00a0]{2,}(?=\S)/g, diz: (n) => plural(n, 'espaço duplo', 'espaços duplos'), dica: 'Abrem buracos na linha justificada.' },
  { id: 'reticencias', acha: /\.{3,}/g, diz: (n) => plural(n, 'reticência feita', 'reticências feitas') + ' com três pontos', dica: 'O sinal único (…) não se quebra no fim da linha.' },
  { id: 'pontuacao', acha: /[ \u00a0]+(?=[,;:!?]|\.(?!\.))/g, diz: (n) => plural(n, 'espaço', 'espaços') + ' antes de pontuação', dica: 'A pontuação fica junto da palavra.' },
]
const paragrafos = (html: string) => {
  const d = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html').body.firstElementChild as HTMLElement
  return { d, ps: [...d.querySelectorAll('p')].filter((p) => !p.classList.contains('quebra')) }
}

const conferidos = new Map<string, { html: string; achados: [Conserto, number][] }>()
/** Procura erros de composição em cada capítulo. O resultado de um capítulo que não mudou é reaproveitado. */
export function conferirTexto(chapters: Chapter[]): Aviso[] {
  const out: Aviso[] = []
  for (const ch of chapters) {
    if (!ch.wordCount) { out.push({ id: `${ch.id}:vazio`, texto: `“${ch.title}” está vazio`, dica: 'Ele vai sair só com o título.', capId: ch.id }); continue }
    let c = conferidos.get(ch.id)
    if (c?.html !== ch.content) {
      const { ps } = paragrafos(ch.content)
      const textos = ps.map((p) => p.textContent ?? '')
      c = { html: ch.content, achados: REGRAS.map((r) => [r.id, textos.reduce((n, t) => n + (t.match(r.acha)?.length ?? 0), 0)] as [Conserto, number]).filter(([, n]) => n) }
      conferidos.set(ch.id, c)
    }
    for (const [id, n] of c.achados) { const r = REGRAS.find((x) => x.id === id)!; out.push({ id: `${ch.id}:${id}`, texto: `${r.diz(n)} em “${ch.title}”`, dica: r.dica, capId: ch.id, corrige: id }) }
  }
  return out
}

/** Aplica um conserto sem mexer na formatação (itálico, negrito, quebras de cena). */
export function consertar(html: string, tipo: Conserto): string {
  const { d, ps } = paragrafos(html)
  for (const p of ps) {
    const nos: Text[] = []
    const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT)
    for (let n = w.nextNode() as Text | null; n; n = w.nextNode() as Text | null) nos.push(n)
    let antes = '' // o que veio antes no parágrafo decide se a aspa abre ou fecha
    for (const [i, n] of nos.entries()) {
      const depois = nos.slice(i + 1).map((x) => x.data).join('').slice(0, 1)
      let t = n.data
      if (tipo === 'travessao') { if (!antes.trim()) t = t.replace(/^(\s*)[-–]\s*(?=[\p{L}¿¡"“])/u, '$1— ') }
      if (tipo === 'reticencias') t = t.replace(/\.{3,}/g, '…')
      if (tipo === 'espacos') { t = t.replace(/[ \u00a0]{2,}/g, ' '); if (/[ \u00a0]$/.test(antes)) t = t.replace(/^[ \u00a0]+/, '') }
      if (tipo === 'pontuacao') { t = t.replace(/[ \u00a0]+(?=[,;:!?]|\.(?!\.))/g, ''); if (/^[,;:!?]/.test(depois)) t = t.replace(/[ \u00a0]+$/, '') }
      if (tipo === 'aspas') t = t.replace(/"/g, (_m, at: number) => (/(^|[\s(\[—–“\u00a0])$/.test(antes + t.slice(0, at)) ? '“' : '”'))
      if (t !== n.data) n.data = t
      antes += t
    }
  }
  return d.innerHTML
}

/** Margem interna mínima (mm) para o texto não sumir na lombada: cresce com o número de páginas. */
export const margemMinima = (paginas: number) => (paginas <= 150 ? 9.6 : paginas <= 300 ? 12.7 : paginas <= 500 ? 15.9 : paginas <= 700 ? 19.1 : 22.3)
const mm = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })

export function conferirEstilo(s: LayoutSettings): Aviso[] {
  const out: Aviso[] = []
  if (s.fontSize < 10) out.push({ id: 'corpo', texto: `Corpo de ${mm(s.fontSize)} pt é pequeno para ler`, dica: 'Romances costumam usar de 10,5 a 12 pt.' })
  if (s.leading < 1.25) out.push({ id: 'entrelinha', texto: 'As linhas estão muito juntas', dica: 'Tente uma entrelinha a partir de 1,3.' })
  if (!s.indent && s.paragraphSpacing < 0.3) out.push({ id: 'recuo', texto: 'Não dá para ver onde começa cada parágrafo', dica: 'Use recuo ou espaço entre eles.' })
  return out
}
export function conferirLeitura(pages: Page[]): Aviso[] {
  const diz = { viuva: 'Última linha de um parágrafo sozinha no alto', orfa: 'Primeira linha de um parágrafo sozinha no pé', curta: 'Capítulo termina com poucas linhas na página' }
  return pages.flatMap((p) => (p.flags ?? []).map((f) => ({ id: `${f}:${p.n}`, texto: diz[f], pagina: p.n, dica: p.chapterTitle })))
}
export function conferirGrafica(s: LayoutSettings, paginas: number): Aviso[] {
  const out: Aviso[] = [], min = margemMinima(paginas)
  if (s.marginInner < min) out.push({ id: 'interna', texto: `Margem interna de ${mm(s.marginInner)} mm é pouca para ${paginas} páginas`, dica: `Use pelo menos ${mm(min)} mm, senão o texto entra na lombada.` })
  if (Math.min(s.marginOuter, s.marginTop, s.marginBottom) < 10) out.push({ id: 'externa', texto: 'Há margem com menos de 10 mm', dica: 'O corte da gráfica pode chegar perto do texto.' })
  if (paginas && paginas < 48) out.push({ id: 'poucas', texto: `O livro tem só ${paginas} páginas`, dica: 'Muitas gráficas só colam lombada a partir de 48. Abaixo disso, costuma ser grampeado.' })
  return out
}
export function conferirCapa(c: Cover | undefined, book: Book, dpi: { nome: string; dpi: number }[]): Aviso[] {
  const out: Aviso[] = []
  if (!book.synopsis?.trim()) out.push({ id: 'sinopse', texto: 'A contracapa está sem sinopse' })
  for (const d of dpi) if (d.dpi < 200) out.push({ id: `dpi:${d.nome}`, texto: `A imagem da ${d.nome} tem ${d.dpi} dpi`, dica: 'Vai sair borrada. A gráfica pede 300.' })
  if (c && !c.barcode) out.push({ id: 'isbn', texto: 'Não há espaço para o código de barras', dica: 'Livrarias pedem o ISBN na contracapa.' })
  return out
}
export function conferirEbook(book: Book, chapters: Chapter[], temCapa: boolean): Aviso[] {
  const out: Aviso[] = []
  if (!temCapa) out.push({ id: 'capa', texto: 'O e-book vai sair sem imagem de capa', dica: 'Ponha uma imagem na frente da capa ou na Biblioteca.' })
  if (!book.author.trim()) out.push({ id: 'autora', texto: 'Falta o nome de quem escreveu' })
  if (!chapters.length) out.push({ id: 'vazio', texto: 'O livro ainda não tem capítulos' })
  return out
}
