import type { Character } from './db'
import { lemmaKey, lookup } from './thesaurus'

/**
 * "Olhos do Guardião": análise local do texto (nada sai do aparelho).
 *  - Repetições: a mesma palavra (em qualquer flexão) perto demais, ou usada demais no capítulo.
 *  - Contradições com as fichas: cor dos olhos/cabelo/pele, idade e nome escrito diferente.
 * Nunca altera o texto: só aponta. A autora decide se troca ou se "é de propósito".
 */

export interface Tok { w: string; start: number; end: number }
const WORD = /[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu
export const strip = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export function tokenize(text: string): Tok[] {
  const out: Tok[] = []
  for (const m of text.matchAll(WORD)) out.push({ w: m[0], start: m.index!, end: m.index! + m[0].length })
  return out
}

/** Texto plano de um capítulo salvo: um parágrafo por linha (igual ao que o editor gera). */
export function plainFromHtml(html: string): string {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html')
  return [...doc.body.firstElementChild!.querySelectorAll('p')].map((p) => p.textContent ?? '').join('\n')
}

export const STOP = new Set(strip(`a o as os um uma uns umas de da do das dos em na no nas nos por pela pelo pelas pelos para pra com sem sob sobre
entre ate até após apos ante contra desde que quem qual quais cujo cuja e ou mas nem se como quando onde porque porém porem pois
então entao também tambem já ja não nao sim só so mais menos muito muita muitos muitas pouco pouca tão tao tanto tanta todo toda todos todas
este esta estes estas esse essa esses essas aquele aquela aqueles aquelas isto isso aquilo ele ela eles elas eu tu você voce vocês voces nós nos vós
me te lhe lhes nos vos seu sua seus suas meu minha meus minhas teu tua nosso nossa dele dela deles delas ser era foi são sao estava estavam
está esta estar tinha tinham tem têm ter havia há ha haver foram fosse sido sendo estado ainda agora depois antes sempre nunca outra outro outros outras
mesmo mesma cada algum alguma alguns algumas nenhum nenhuma ali aqui lá la aí ai assim bem mal vez vezes coisa coisas lado
qualquer enquanto durante tudo nada alguém alguem ninguém ninguem disse fazer fez feito faz podia pode poderia ia vai vou iria`).split(/\s+/))

export interface RepMark { key: string; tok: Tok; count: number; close: boolean }

/**
 * Marca palavras repetidas: mesma palavra a menos de `window` palavras de distância,
 * ou palavras do dicionário usadas demais no capítulo.
 */
export function findRepetitions(text: string, names: Set<string>, ignored: Set<string>, window = 35): { marks: RepMark[]; counts: Map<string, number> } {
  const toks = tokenize(text)
  const keys = toks.map((t) => {
    const s = strip(t.w)
    if (s.length < 4 || STOP.has(s) || names.has(s) || /^\d+$/.test(s)) return null
    const k = lemmaKey(t.w)
    return ignored.has(k) ? null : k
  })
  const counts = new Map<string, number>()
  keys.forEach((k) => k && counts.set(k, (counts.get(k) ?? 0) + 1))
  const heavy = Math.max(8, Math.round(toks.length / 400))
  const last = new Map<string, number>()
  const flagged = new Set<number>()
  const close = new Set<number>()
  keys.forEach((k, i) => {
    if (!k) return
    const prev = last.get(k)
    if (prev !== undefined && i - prev <= window) { flagged.add(prev); flagged.add(i); close.add(prev); close.add(i) }
    last.set(k, i)
    if (k.includes(':') && (counts.get(k) ?? 0) >= heavy) flagged.add(i)
  })
  const marks = [...flagged].sort((a, b) => a - b).map((i) => ({ key: keys[i]!, tok: toks[i], count: counts.get(keys[i]!) ?? 0, close: close.has(i) }))
  return { marks, counts }
}

/** Repetições do capítulo, das mais usadas para as menos (para o painel). */
export function topRepeated(counts: Map<string, number>, min = 4) {
  return [...counts.entries()].filter(([k, n]) => n >= min && k.includes(':')).sort((a, b) => b[1] - a[1]).slice(0, 12)
    .map(([k, n]) => ({ key: k, word: k.split(':')[1], count: n }))
}

// ---------------- Contradições ----------------
type Part = 'olhos' | 'cabelo' | 'pele'
const PART_WORDS: Record<Part, string[]> = {
  olhos: ['olho', 'olhos', 'iris', 'olhar', 'pupilas'],
  cabelo: ['cabelo', 'cabelos', 'cachos', 'madeixas', 'mechas', 'fios', 'tranca', 'trancas', 'cabeleira', 'juba'],
  pele: ['pele', 'tez'],
}
const COLORS: Record<Part, Record<string, string[]>> = {
  olhos: {
    vermelho: ['vermelh', 'rubr', 'escarlate', 'carmesi', 'carmim', 'rubi'], azul: ['azu', 'anil', 'safira', 'celeste', 'cerule'],
    verde: ['verde', 'esmeralda', 'jade', 'oliva'], castanho: ['castanh', 'marro', 'chocolate', 'avela'], preto: ['negr', 'pret', 'ebano'],
    ambar: ['ambar', 'dourad', 'mel', 'ouro'], cinza: ['cinz', 'acinzentad', 'prateado', 'prata'], roxo: ['rox', 'violeta', 'lilas', 'purpura', 'ametista'],
    branco: ['branc', 'leitos'],
  },
  cabelo: {
    preto: ['negr', 'pret', 'ebano', 'escur', 'corvo'], loiro: ['loir', 'lour', 'dourad', 'trigo', 'mel'], ruivo: ['ruiv', 'acobread', 'cobre', 'fogo', 'vermelh', 'rubr'],
    castanho: ['castanh', 'marro', 'chocolate'], branco: ['branc', 'prateado', 'grisalh', 'platinad', 'nevad', 'prata'], azul: ['azu'], verde: ['verde', 'esmeralda'],
    roxo: ['rox', 'violeta', 'lilas', 'purpura'], rosa: ['rosa', 'rosad'], cinza: ['cinz', 'acinzentad'],
  },
  pele: {
    negra: ['negr', 'pret', 'retint', 'ebano'], morena: ['moren', 'parda', 'pardo', 'bronzead', 'jambo', 'cobre'], branca: ['branc', 'palid', 'alva', 'alvo', 'leitos', 'perola', 'clara', 'claro'],
    oliva: ['oliva', 'azeitonad'], dourada: ['dourad'], azul: ['azu'], verde: ['verde'], cinza: ['cinz'],
  },
}
const PART_LABEL: Record<Part, string> = { olhos: 'Olhos', cabelo: 'Cabelo', pele: 'Pele' }

function colorsIn(words: string[], part: Part): Set<string> {
  const out = new Set<string>()
  for (const w of words) {
    const s = strip(w)
    for (const [g, pre] of Object.entries(COLORS[part])) if (pre.some((p) => s.startsWith(p))) out.add(g)
  }
  return out
}

const NUM: Record<string, number> = {
  um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13,
  quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19, vinte: 20, trinta: 30, quarenta: 40,
  cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90, cem: 100, cento: 100, mil: 1000,
}
function parseAge(s: string): number | null {
  const d = s.match(/\d+/)
  if (d) return Number(d[0])
  let total = 0, any = false
  for (const w of strip(s).split(/[\s-]+/)) if (NUM[w] !== undefined) { total += NUM[w]; any = true }
  return any ? total : null
}

function lev(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 9
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0]; dp[0] = i
    for (let j = 1; j <= b.length; j++) { const t = dp[j]; dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = t }
  }
  return dp[b.length]
}

export interface Issue {
  id: string
  kind: 'cor' | 'idade' | 'nome'
  charId: string
  chapterId: string
  title: string
  detail: string
  /** Trecho com a palavra marcada: [antes, palavra, depois]. */
  snippet: [string, string, string]
  start: number
  end: number
}

export interface ChapterText { id: string; title: string; text: string }

/** Nomes e apelidos de cada personagem, para achar menções no texto. */
export function nameForms(c: Character): string[] {
  const out = new Set<string>()
  const full = c.name.trim()
  if (full) out.add(full)
  for (const part of full.split(/\s+/)) if (part.length >= 3 && !STOP.has(strip(part))) out.add(part)
  for (const a of c.aliases ?? []) if (a.trim().length >= 2) out.add(a.trim())
  return [...out]
}

function snippetAt(text: string, start: number, end: number): [string, string, string] {
  const a = Math.max(0, text.lastIndexOf('\n', start) + 1, start - 90)
  let b = text.indexOf('\n', end); if (b < 0) b = text.length
  b = Math.min(b, end + 90)
  return [(a > 0 && text[a - 1] !== '\n' ? '…' : '') + text.slice(a, start), text.slice(start, end), text.slice(end, b) + (b < text.length && text[b] !== '\n' ? '…' : '')]
}

/** Frases do texto com posição (separa por . ! ? … e quebra de linha). */
function sentences(text: string) {
  const out: { start: number; end: number; para: number }[] = []
  let para = 0, s = 0
  for (let i = 0; i <= text.length; i++) {
    const ch = text[i]
    if (i === text.length || ch === '\n' || ((ch === '.' || ch === '!' || ch === '?' || ch === '…') && /\s/.test(text[i + 1] ?? ' '))) {
      if (i > s) out.push({ start: s, end: i + (ch && ch !== '\n' ? 1 : 0), para })
      if (ch === '\n') para++
      s = i + 1
    }
  }
  return out
}

export function findContradictions(chapters: ChapterText[], chars: Character[], extraNames: string[] = []): Issue[] {
  const issues: Issue[] = []
  const forms = chars.map((c) => ({ c, forms: nameForms(c).map(strip) }))
  const known = new Set([...forms.flatMap((f) => f.forms.flatMap((x) => x.split(/\s+/))), ...extraNames.flatMap((n) => strip(n).split(/\s+/))])
  const variants = new Map<string, { c: Character; canon: string; ch: ChapterText; tok: Tok; n: number }>()

  for (const ch of chapters) {
    const toks = tokenize(ch.text)
    const sents = sentences(ch.text)
    let lastSubject: { para: number; c: Character } | null = null
    for (const se of sents) {
      const st = toks.filter((t) => t.start >= se.start && t.end <= se.end)
      const words = st.map((t) => strip(t.w))
      const present = forms.filter((f) => f.forms.some((nm) => {
        const parts = nm.split(/\s+/)
        return words.some((_, i) => parts.every((p, j) => words[i + j] === p))
      }))
      // sujeito da frase: personagem citada nela, ou a da frase anterior no mesmo parágrafo (ela/ele)
      const subject = present.length === 1 ? present[0].c : present.length === 0 && lastSubject?.para === se.para ? lastSubject.c : null
      if (present.length) lastSubject = present.length === 1 ? { para: se.para, c: present[0].c } : null
      if (subject) {
        const attrs = subject.attrs ?? {}
        for (const part of ['olhos', 'cabelo', 'pele'] as Part[]) {
          const ficha = attrs[part]
          if (!ficha) continue
          const want = colorsIn(ficha.split(/[\s,;/]+/), part)
          if (!want.size) continue
          words.forEach((w, i) => {
            if (!PART_WORDS[part].includes(w)) return
            if (part === 'olhos' && w === 'olhar' && lookup(st[i].w)?.entry.pos === 'v' && !/^(o|um|seu|sua|teu|meu)$/.test(words[i - 1] ?? '')) return
            for (let j = Math.max(0, i - 3); j <= Math.min(words.length - 1, i + 4); j++) {
              if (j === i) continue
              const got = colorsIn([words[j]], part)
              if (!got.size || [...got].some((g) => want.has(g))) continue
              const t = st[j]
              issues.push({
                id: `cor:${subject.id}:${ch.id}:${part}:${strip(t.w)}`, kind: 'cor', charId: subject.id, chapterId: ch.id,
                title: `${PART_LABEL[part]} de ${subject.name}`,
                detail: `A ficha diz “${ficha}”; o texto diz “${t.w}”.`,
                snippet: snippetAt(ch.text, t.start, t.end), start: t.start, end: t.end,
              })
              break
            }
          })
        }
        const idade = attrs.idade ? parseAge(attrs.idade) : null
        if (idade !== null) {
          const m = ch.text.slice(se.start, se.end).match(/\b(\d{1,4}|[a-zà-ú]+(?:[ -]e[ -][a-zà-ú]+)?)\s+anos\b/i)
          if (m) {
            const n = parseAge(m[1])
            if (n !== null && n !== idade && /\b(tinha|tem|fez|faz|completou|completara|aos|de)\b/i.test(ch.text.slice(se.start, se.start + m.index! + 1) + ' ' + m[0])) {
              const start = se.start + m.index!, end = start + m[0].length
              issues.push({
                id: `idade:${subject.id}:${ch.id}:${n}`, kind: 'idade', charId: subject.id, chapterId: ch.id,
                title: `Idade de ${subject.name}`, detail: `A ficha diz ${attrs.idade}; o texto diz ${m[0]}.`,
                snippet: snippetAt(ch.text, start, end), start, end,
              })
            }
          }
        }
      }
      // nomes escritos diferente (Elira × Elyra, Kairos × Kairós)
      for (const t of st) {
        if (!/^\p{Lu}/u.test(t.w) || t.w.length < 4) continue
        const s = strip(t.w)
        const exact = forms.some((f) => f.forms.some((x) => x.split(/\s+/).includes(s)))
        for (const f of forms) {
          for (const canonForm of nameForms(f.c)) {
            for (const part of canonForm.split(/\s+/)) {
              if (part.length < 4) continue
              const sp = strip(part)
              const accentOnly = sp === s && part !== t.w && part.toLowerCase() !== t.w.toLowerCase()
              const typo = !exact && !known.has(s) && sp !== s && lev(s, sp) <= (sp.length >= 8 ? 2 : 1) && s[0] === sp[0]
              if (!accentOnly && !typo) continue
              const key = `${f.c.id}:${t.w}`
              const v = variants.get(key)
              if (v) v.n++
              else variants.set(key, { c: f.c, canon: part, ch, tok: t, n: 1 })
            }
          }
        }
      }
    }
  }
  for (const v of variants.values()) {
    issues.push({
      id: `nome:${v.c.id}:${v.tok.w}`, kind: 'nome', charId: v.c.id, chapterId: v.ch.id,
      title: 'O nome escrito diferente', detail: `“${v.tok.w}” aparece ${v.n}× — a ficha é “${v.canon}”.`,
      snippet: snippetAt(v.ch.text, v.tok.start, v.tok.end), start: v.tok.start, end: v.tok.end,
    })
  }
  // uma marca por trecho
  const seen = new Set<string>()
  return issues.filter((i) => { const k = `${i.chapterId}:${i.start}`; if (seen.has(k)) return false; seen.add(k); return true })
}
