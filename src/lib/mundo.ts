import type { Character, Entry, Place } from './db'
import { nameForms, STOP, strip, type ChapterText } from './guardian'
import { repos } from './repository'
import { lookup } from './thesaurus'

/**
 * Ponte entre o Manuscrito e o Universo: reconhece no texto tudo o que tem ficha
 * (personagens, locais, objetos, criaturas…) e encontra nomes próprios que ainda não têm.
 * O texto salvo continua limpo: nenhuma marca nem "@" é gravada nele.
 */
export type EntType = 'personagem' | 'local' | 'ficha'
export interface Ent {
  type: EntType
  id: string
  name: string
  /** O que aparece embaixo do nome: papel da personagem, tipo do local… */
  sub: string
  aliases: string[]
  image?: string | null
  color?: string
  text: string
  /** Formas do nome procuradas no texto. */
  forms: string[]
  char?: Character
}

export const ENTRY_KINDS = ['Objeto', 'Criatura', 'Povo', 'Divindade', 'Linhagem', 'Organização', 'Magia', 'Outro']
/** Opções de "Criar ficha": personagem, local ou uma das outras fichas do mundo. */
export const NEW_KINDS = ['Personagem', 'Local', ...ENTRY_KINDS]
export const TYPE_LABEL: Record<EntType, string> = { personagem: 'Personagem', local: 'Local', ficha: 'Ficha' }

const REALM = /^(?:o |a )?(?:reino|império|imperio|ducado|condado|cidade|vila|aldeia|província|provincia|ilha|ilhas|país|continente|planeta|porto|capital)\s+(?:de|da|do|das|dos)\s+(\p{Lu}[\p{L}'’-]{3,})$/iu

/** "Reino de Ashgard" também é citado como "Ashgard"; "A Torre de Vidro", como "Torre de Vidro". */
function placeForms(name: string, aliases: string[] = []): string[] {
  const out = new Set<string>()
  const full = name.trim()
  if (full) out.add(full)
  const bare = full.replace(/^(?:os?|as?)\s+(?=\p{Lu}[\p{L}'’-]+\s)/iu, '')
  if (bare) out.add(bare)
  const m = full.match(REALM)
  if (m && /^\p{Lu}/u.test(m[1])) out.add(m[1])
  for (const a of aliases) if (a.trim().length >= 2) out.add(a.trim())
  return [...out]
}

export function buildEnts(chars: Character[], places: Place[], entries: Entry[]): Ent[] {
  return [
    ...chars.map((c): Ent => ({ type: 'personagem', id: c.id, name: c.name, sub: c.role ?? '', aliases: c.aliases ?? [], image: c.portrait, color: c.color, text: c.bio || c.physical || '', forms: nameForms(c), char: c })),
    ...places.map((p): Ent => ({ type: 'local', id: p.id, name: p.name, sub: p.kind ?? '', aliases: p.aliases ?? [], image: p.image, color: '#3f6b5c', text: p.description ?? '', forms: placeForms(p.name, p.aliases) })),
    ...entries.map((e): Ent => ({ type: 'ficha', id: e.id, name: e.name, sub: e.kind, aliases: e.aliases ?? [], image: e.image, color: '#6a4c86', text: e.description ?? '', forms: placeForms(e.name, e.aliases) })),
  ]
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const flipFirst = (s: string) => { const l = s[0].toLowerCase(); return (l === s[0] ? s[0].toUpperCase() : l) + s.slice(1) }

export interface Matcher { find: (text: string) => { start: number; end: number; ents: Ent[] }[] }

/** Um único reconhecedor para o livro todo; o nome mais longo ganha ("Torre de Vidro" antes de "Torre"). */
export function buildMatcher(ents: Ent[]): Matcher {
  const map = new Map<string, Ent[]>()
  const add = (f: string, e: Ent) => {
    const l = map.get(f)
    if (!l) map.set(f, [e])
    else if (!l.includes(e)) { if (e.name === f) l.unshift(e); else l.push(e) }
  }
  for (const e of ents) for (const f of e.forms) {
    add(f, e)
    // no meio da frase costuma vir em minúscula: "a floresta das Sombras"
    if (/\s/.test(f) && /\s.*\p{Lu}/u.test(f)) add(flipFirst(f), e)
  }
  const keys = [...map.keys()].sort((a, b) => b.length - a.length)
  if (!keys.length) return { find: () => [] }
  const re = new RegExp(`(?<![\\p{L}\\p{N}])(?:${keys.map(esc).join('|')})(?![\\p{L}\\p{N}])`, 'gu')
  return { find: (text) => [...text.matchAll(re)].map((m) => ({ start: m.index!, end: m.index! + m[0].length, ents: map.get(m[0])! })) }
}

// ---------------- Nomes que ainda não têm ficha ----------------
const LINK = new Set(['de', 'da', 'do', 'das', 'dos'])
/** Palavras que vêm com maiúscula sem serem nomes do mundo da história. */
const COMMON = new Set(strip(`deus deusa deuses senhor senhora senhores senhoras dom dona majestade alteza vossa sua santidade excelencia mestre mestra
janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro segunda terça quarta quinta sexta sabado domingo
natal pascoa brasil portugal capitulo parte livro prologo epilogo
ontem hoje amanha logo talvez enfim afinal alias entretanto contudo todavia portanto assim apesar embora ninguem alguem algo cada aquele aquela
havia houve era eram foram estava estavam tinha tinham fora seria havendo voce voces ele ela eles elas obrigado obrigada adeus ola oi sim nao claro
mae pai filho filha irmao irma avo tio tia menino menina rapaz garota garoto homem mulher rei rainha principe princesa
cem cento duzentos duzentas trezentos quatrocentos quinhentos mil dois duas tres quatro cinco seis sete oito nove dez onze doze vinte trinta quarenta cinquenta
primeiro primeira segundo terceiro ultimo ultima durante perto longe dentro fora acima abaixo atras diante alem enquanto apenas somente ainda tambem
eis quase jamais tampouco porem conforme segundo caso senao tanto tal tais quanto quantos quanta outrora agora bom boa mal`).split(/\s+/))
const common = (w: string) => { const s = strip(w); return STOP.has(s) || COMMON.has(s) }
/** Terminações de verbo e advérbio, para não confundir começo de frase com nome. */
const VERBISH = /(?:ou|eu|iu|ava|avam|aram|eram|iram|ando|endo|indo|mente|ar|er|ir|ei|va)$/

interface Run { name: string; start: number; end: number; opening: boolean }
interface Scan { runs: Run[]; lower: Set<string> }

const scanCache = new Map<string, { text: string; scan: Scan }>()

function scanNames(id: string, text: string): Scan {
  const hit = scanCache.get(id)
  if (hit?.text === text) return hit.scan
  const words = [...text.matchAll(/[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu)].map((m) => ({ w: m[0], start: m.index!, end: m.index! + m[0].length }))
  const cap = (w: string) => /^\p{Lu}/u.test(w)
  const lower = new Set<string>()
  const runs: Run[] = []
  const gap = (i: number) => text.slice(words[i].end, words[i + 1]?.start ?? words[i].end + 1)
  for (let i = 0; i < words.length; i++) {
    const { w } = words[i]
    if (!cap(w)) { lower.add(strip(w)); continue }
    let j = i
    for (;;) {
      if (words[j + 1] && gap(j) === ' ' && cap(words[j + 1].w)) j++
      else if (words[j + 2] && gap(j) === ' ' && LINK.has(words[j + 1].w) && gap(j + 1) === ' ' && cap(words[j + 2].w)) j += 2
      else break
    }
    // começo de frase ou de fala: a maiúscula não prova que é nome
    const before = text.slice(Math.max(0, words[i].start - 6), words[i].start)
    let opening = words[i].start === 0 || /(?:^|[\n.!?…:—–“”"«‘*])[\s—–“"«‘*]*$/.test(before)
    let a = i
    while (a <= j && (common(words[a].w) || (opening && a < j && (VERBISH.test(strip(words[a].w)) || lookup(words[a].w)))) ) {
      a++
      while (a <= j && LINK.has(words[a].w)) a++
      opening = false
    }
    let b = j
    while (b > a && (common(words[b].w) || LINK.has(words[b].w))) b--
    if (a <= b) runs.push({ name: text.slice(words[a].start, words[b].end), start: words[a].start, end: words[b].end, opening })
    i = j
  }
  const scan = { runs, lower }
  scanCache.set(id, { text, scan })
  return scan
}

export interface Unknown { name: string; count: number; spots: { start: number; end: number }[] }

/**
 * Nomes próprios do capítulo atual sem ficha. `cited` são os que a autora citou com @ sem escolher ficha
 * (contam sempre); `ignored`, os que ela disse que não são nomes.
 */
export function findUnknown(texts: ChapterText[], currentId: string, ents: Ent[], known: { start: number; end: number }[], cited: string[], ignored: Set<string>): Unknown[] {
  const cur = texts.find((t) => t.id === currentId)
  if (!cur) return []
  const knownWords = new Set<string>()
  const knownForms = new Set<string>()
  for (const e of ents) for (const f of e.forms) {
    knownForms.add(strip(f))
    for (const w of f.split(/\s+/)) if (!LINK.has(w)) knownWords.add(strip(w))
  }
  const scans = texts.map((t) => scanNames(t.id, t.text))
  const count = new Map<string, number>()
  const middle = new Set<string>()
  for (const s of scans) for (const r of s.runs) {
    count.set(r.name, (count.get(r.name) ?? 0) + 1)
    if (!r.opening) middle.add(r.name)
  }
  const free = (a: number, b: number) => !known.some((k) => a < k.end && b > k.start)
  const out = new Map<string, Unknown>()
  const put = (name: string, start: number, end: number) => {
    const u = out.get(name) ?? { name, count: 0, spots: [] }
    if (u.spots.some((s) => start < s.end && end > s.start)) return
    u.count++; u.spots.push({ start, end }); out.set(name, u)
  }
  const taken: { start: number; end: number }[] = []
  for (const name of [...cited].sort((a, b) => b.length - a.length)) {
    if (!name || knownForms.has(strip(name)) || ignored.has(strip(name))) continue
    for (const m of cur.text.matchAll(new RegExp(`(?<![\\p{L}\\p{N}])${esc(name)}(?![\\p{L}\\p{N}])`, 'gu'))) {
      const s = m.index!, e = s + m[0].length
      if (free(s, e) && !taken.some((t) => s < t.end && e > t.start)) { put(name, s, e); taken.push({ start: s, end: e }) }
    }
  }
  for (const r of scanNames(cur.id, cur.text).runs) {
    const s = strip(r.name)
    const parts = r.name.split(/\s+/)
    if (!free(r.start, r.end) || taken.some((t) => r.start < t.end && r.end > t.start)) continue
    if (ignored.has(s) || knownForms.has(s) || (parts.length === 1 && knownWords.has(s))) continue
    if (r.name.length < 3 || /^[\p{Lu}\d]+$/u.test(r.name) || /^\d/.test(r.name)) continue
    if (parts.length === 1) {
      if (scans.some((x) => x.lower.has(s))) continue // também é palavra comum neste livro
      if (!middle.has(r.name)) {
        // só apareceu abrindo frases: precisa se repetir e não parecer verbo
        if ((count.get(r.name) ?? 0) < 2 || VERBISH.test(s) || lookup(r.name)) continue
      }
    }
    put(r.name, r.start, r.end)
  }
  return [...out.values()].sort((a, b) => b.count - a.count)
}

// ---------------- Fichas ----------------
export async function createFicha(ownerId: string, bookId: string, kind: string, name: string): Promise<{ type: EntType; id: string }> {
  if (kind === 'Personagem') {
    const c = await repos.characters.create(ownerId, { bookId, name, role: '', color: '#9b1c24', group: '', order: Date.now() })
    return { type: 'personagem', id: c.id }
  }
  if (kind === 'Local') {
    const p = await repos.places.create(ownerId, { bookId, name, kind: '', description: '', image: null })
    return { type: 'local', id: p.id }
  }
  const e = await repos.entries.create(ownerId, { bookId, name, kind, description: '', image: null })
  return { type: 'ficha', id: e.id }
}

/** Junta um nome do texto a uma ficha que já existe ("a Ruiva" é a Elyra). */
export async function addAlias(e: Ent, alias: string) {
  const aliases = [...new Set([...e.aliases, alias])]
  if (e.type === 'personagem') await repos.characters.update(e.id, { aliases })
  else if (e.type === 'local') await repos.places.update(e.id, { aliases })
  else await repos.entries.update(e.id, { aliases })
}

const OPEN_ITEM = 'cds:abrir-item'
/** Abre a ficha completa no Universo. */
export function openFicha(type: EntType, id: string) {
  try {
    if (type === 'personagem') sessionStorage.setItem('cds:abrir-ficha', id)
    else {
      sessionStorage.setItem(OPEN_ITEM, id)
      localStorage.setItem('cds:uni-aba', type === 'local' ? 'locais' : 'fichas')
    }
  } catch { /* */ }
  location.hash = 'universo'
}
/** Ficha pedida pelo Manuscrito, se for uma desta lista. */
export function takeOpenItem<T extends { id: string }>(list: T[]): T | undefined {
  try {
    const it = list.find((x) => x.id === sessionStorage.getItem(OPEN_ITEM))
    if (it) sessionStorage.removeItem(OPEN_ITEM)
    return it
  } catch { return undefined }
}

/** Busca por nome, apelido ou conteúdo; começo do nome vem primeiro. */
export function searchEnts(ents: Ent[], q: string): Ent[] {
  const s = strip(q.trim())
  if (!s) return ents
  const score = (e: Ent) => {
    const names = [e.name, ...e.aliases, ...e.forms].map(strip)
    if (names.some((n) => n === s)) return 0
    if (names.some((n) => n.startsWith(s))) return 1
    if (names.some((n) => n.split(/\s+/).some((w) => w.startsWith(s)))) return 2
    if (names.some((n) => n.includes(s))) return 3
    if (strip(`${e.sub} ${e.text}`).includes(s)) return 4
    return 9
  }
  return ents.map((e) => ({ e, n: score(e) })).filter((x) => x.n < 9).sort((a, b) => a.n - b.n || a.e.name.localeCompare(b.e.name, 'pt')).map((x) => x.e)
}
