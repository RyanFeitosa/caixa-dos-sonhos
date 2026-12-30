/**
 * Motor das línguas inventadas: estilos sonoros, geração de palavras, glifos e tradutor.
 * Tudo é determinístico a partir da semente: a mesma língua sempre traduz a mesma palavra do mesmo jeito.
 */

export interface StyleDef {
  id: string
  label: string
  note: string
  consonants: string[]
  vowels: string[]
  /** Padrões de sílaba: C = consoante, V = vogal. */
  patterns: string[]
  /** Sílaba tônica: 'primeira' | 'penultima' | 'ultima'. */
  stress: 'primeira' | 'penultima' | 'ultima'
  glyph: 'curva' | 'angular' | 'runa' | 'sol' | 'gancho' | 'selo'
}

export const STYLES: StyleDef[] = [
  { id: 'lirica', label: 'Lírica', note: 'suave e cantada, de vogais abertas e líquidas', consonants: ['l', 'r', 'n', 'm', 's', 'v', 'th', 'y', 'f', 'lh'], vowels: ['a', 'e', 'i', 'o', 'ae', 'ia', 'ie'], patterns: ['CV', 'CV', 'CVC', 'V', 'CVV'], stress: 'penultima', glyph: 'curva' },
  { id: 'aspera', label: 'Áspera', note: 'dura e guerreira, cheia de oclusivas', consonants: ['k', 'g', 'r', 'kh', 'gr', 'dr', 't', 'z', 'x', 'd', 'b'], vowels: ['a', 'o', 'u', 'ú'], patterns: ['CVC', 'CVC', 'CCVC', 'CV'], stress: 'primeira', glyph: 'angular' },
  { id: 'solar', label: 'Solar', note: 'do deserto e do sol, de sons sibilantes e vogais longas', consonants: ['s', 'sh', 'h', 'm', 'n', 'r', 't', 'z', 'j', 'q'], vowels: ['a', 'aa', 'i', 'u', 'ai'], patterns: ['CV', 'CVV', 'CVC', 'CV'], stress: 'ultima', glyph: 'sol' },
  { id: 'boreal', label: 'Boreal', note: 'do norte, de encontros e ditongos frios', consonants: ['st', 'th', 'dh', 'v', 'k', 'g', 'r', 'l', 'n', 'm', 'br', 'tr', 'ld'], vowels: ['ei', 'ie', 'u', 'y', 'e', 'a'], patterns: ['CVC', 'CV', 'CVC', 'VC'], stress: 'primeira', glyph: 'runa' },
  { id: 'insular', label: 'Insular', note: 'das ilhas, leve, de sílabas simples', consonants: ['k', 'h', 'l', 'm', 'n', 'p', 'w', 't'], vowels: ['a', 'e', 'i', 'o', 'u'], patterns: ['CV'], stress: 'penultima', glyph: 'gancho' },
  { id: 'ritual', label: 'Ritual', note: 'antiga e sagrada, de pausas e ecos', consonants: ['m', 'n', 'r', 'th', 's', 'q', 'z', 'kh', 'v'], vowels: ['a', 'e', 'o', 'u', 'aa', 'oe'], patterns: ['CVC', 'V', 'CV', "CV'V"], stress: 'penultima', glyph: 'selo' },
]
export const styleOf = (id: string) => STYLES.find((s) => s.id === id) ?? STYLES[0]

/** PRNG pequeno e determinístico. */
export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export function hashStr(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) }
  return h >>> 0
}
const pick = <T,>(r: () => number, arr: T[]) => arr[Math.floor(r() * arr.length) % arr.length]

export interface LangCore { seed: number; style: string; consonants: string[]; vowels: string[] }

/** Inventário inicial a partir do estilo: sorteia um subconjunto, para cada língua soar diferente. */
export function inventoryFor(style: string, seed: number) {
  const st = styleOf(style)
  const r = rng(seed ^ 0x51ed)
  const cons = st.consonants.filter(() => r() > 0.22)
  const vows = st.vowels.filter(() => r() > 0.2)
  while (cons.length < Math.min(5, st.consonants.length)) { const c = pick(r, st.consonants); if (!cons.includes(c)) cons.push(c) }
  while (vows.length < Math.min(3, st.vowels.length)) { const v = pick(r, st.vowels); if (!vows.includes(v)) vows.push(v) }
  return { consonants: cons, vowels: vows }
}

/** Gera uma palavra (lista de sílabas). */
export function makeWord(lang: LangCore, key: string, sylls?: number): string[] {
  const st = styleOf(lang.style)
  const r = rng(lang.seed ^ hashStr(key))
  const n = sylls ?? (1 + Math.floor(r() * 2.6))
  const cons = lang.consonants.length ? lang.consonants : st.consonants
  const vows = lang.vowels.length ? lang.vowels : st.vowels
  const out: string[] = []
  for (let i = 0; i < n; i++) {
    const pat = pick(r, st.patterns)
    let s = ''
    for (const ch of pat) {
      if (ch === 'C') s += pick(r, cons)
      else if (ch === 'V') s += pick(r, vows)
      else s += ch
    }
    // evita três vogais iguais seguidas entre sílabas
    if (out.length && /[aeiouyú]$/.test(out[out.length - 1]) && /^[aeiouyú]/.test(s)) s = pick(r, cons) + s
    out.push(s)
  }
  return out
}

export function stressIndex(lang: LangCore, n: number) {
  const st = styleOf(lang.style)
  if (n <= 1) return 0
  return st.stress === 'primeira' ? 0 : st.stress === 'ultima' ? n - 1 : n - 2
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Nome da língua na própria língua. */
export function langName(lang: LangCore) {
  return cap(makeWord(lang, '§nome-da-lingua', 2).join(''))
}

/** Separa uma palavra em fonemas do inventário (dígrafos primeiro). */
export function phonemes(word: string, lang: LangCore): string[] {
  const inv = [...new Set([...lang.consonants, ...lang.vowels, ...styleOf(lang.style).consonants, ...styleOf(lang.style).vowels])].sort((a, b) => b.length - a.length)
  const out: string[] = []
  let i = 0
  const w = word.toLowerCase()
  while (i < w.length) {
    const hit = inv.find((p) => p && w.startsWith(p, i))
    if (hit) { out.push(hit); i += hit.length } else { out.push(w[i]); i++ }
  }
  return out
}

/* ---------- glifos ---------- */

/** Desenha o glifo de um fonema como um caminho SVG numa caixa 20×28. */
export function glyphPath(lang: LangCore, ph: string): string {
  const st = styleOf(lang.style)
  const r = rng(lang.seed ^ hashStr('g:' + ph))
  const isV = lang.vowels.includes(ph) || st.vowels.includes(ph)
  const P = (x: number, y: number) => `${x.toFixed(1)},${y.toFixed(1)}`
  const parts: string[] = []
  const strokes = 2 + Math.floor(r() * 2) + (ph.length > 1 ? 1 : 0)
  switch (st.glyph) {
    case 'runa': {
      parts.push(`M${P(10, 3)}L${P(10, 25)}`)
      for (let i = 0; i < strokes; i++) {
        const y = 4 + r() * 16, dir = r() > 0.5 ? 1 : -1
        parts.push(`M${P(10, y)}L${P(10 + dir * (5 + r() * 4), y + (r() > 0.5 ? 6 : -4))}`)
      }
      if (isV) parts.push(`M${P(5, 25)}L${P(15, 25)}`)
      break
    }
    case 'angular': {
      let x = 3 + r() * 4, y = 4 + r() * 4
      let d = `M${P(x, y)}`
      for (let i = 0; i < strokes + 1; i++) { x = 3 + r() * 14; y = 3 + r() * 22; d += `L${P(x, y)}` }
      parts.push(d)
      if (isV) parts.push(`M${P(4, 14)}L${P(16, 14)}`)
      break
    }
    case 'sol': {
      const cx = 10, cy = 8 + r() * 10, rr = 3 + r() * 3
      parts.push(`M${P(cx - rr, cy)}a${rr},${rr} 0 1,0 ${(rr * 2).toFixed(1)},0a${rr},${rr} 0 1,0 ${(-rr * 2).toFixed(1)},0`)
      for (let i = 0; i < strokes - 1; i++) { const a = r() * Math.PI * 2; parts.push(`M${P(cx + Math.cos(a) * (rr + 1.5), cy + Math.sin(a) * (rr + 1.5))}L${P(cx + Math.cos(a) * (rr + 6), cy + Math.sin(a) * (rr + 6))}`) }
      if (isV) parts.push(`M${P(10, 23)}m-1.2,0a1.2,1.2 0 1,0 2.4,0a1.2,1.2 0 1,0 -2.4,0`)
      break
    }
    case 'gancho': {
      const x = 5 + r() * 10
      parts.push(`M${P(x, 3)}L${P(x, 19)}Q${P(x, 25)} ${P(x + (r() > 0.5 ? 6 : -6), 23)}`)
      for (let i = 0; i < strokes - 1; i++) { const y = 5 + r() * 10; parts.push(`M${P(x, y)}Q${P(x + 8 * (r() > 0.5 ? 1 : -1), y - 3)} ${P(x + 5 * (r() > 0.5 ? 1 : -1), y + 5)}`) }
      if (isV) parts.push(`M${P(3, 26)}L${P(17, 26)}`)
      break
    }
    case 'selo': {
      parts.push(`M${P(4, 6)}L${P(16, 6)}`)
      parts.push(`M${P(10, 6)}L${P(10, 24)}`)
      for (let i = 0; i < strokes - 1; i++) {
        const y = 10 + r() * 12
        if (r() > 0.5) parts.push(`M${P(10, y)}m-2.5,0a2.5,2.5 0 1,0 5,0a2.5,2.5 0 1,0 -5,0`)
        else parts.push(`M${P(4 + r() * 3, y)}L${P(13 + r() * 3, y + 3)}`)
      }
      if (isV) parts.push(`M${P(10, 2.5)}m-1.2,0a1.2,1.2 0 1,0 2.4,0a1.2,1.2 0 1,0 -2.4,0`)
      break
    }
    default: { // curva
      let x = 4 + r() * 12, y = 4 + r() * 8
      let d = `M${P(x, y)}`
      for (let i = 0; i < strokes; i++) {
        const nx = 3 + r() * 14, ny = 4 + r() * 20
        d += `Q${P(3 + r() * 14, 3 + r() * 22)} ${P(nx, ny)}`
        x = nx; y = ny
      }
      parts.push(d)
      if (isV) parts.push(`M${P(x, y)}m-1.3,0a1.3,1.3 0 1,0 2.6,0a1.3,1.3 0 1,0 -2.6,0`)
    }
  }
  return parts.join(' ')
}

/** Traços desenhados à mão (pontos 0..1) viram caminho na mesma caixa 20×28. */
export function drawnPath(strokes: number[][][]): string {
  return strokes.map((s) => s.map(([x, y], i) => `${i ? 'L' : 'M'}${(2 + x * 16).toFixed(1)},${(2 + y * 24).toFixed(1)}`).join('')).join(' ')
}

/* ---------- tradutor ---------- */

const ARTIGOS = new Set(['o', 'a', 'os', 'as', 'um', 'uma', 'uns', 'umas'])
const IRREG: Record<string, [string, string]> = {
  viu: ['ver', 'PASS'], vê: ['ver', 'PRES'], vi: ['ver', 'PASS'], foi: ['ser', 'PASS'], era: ['ser', 'PASS'], é: ['ser', 'PRES'], são: ['ser', 'PRES'], sou: ['ser', 'PRES'],
  fez: ['fazer', 'PASS'], faz: ['fazer', 'PRES'], disse: ['dizer', 'PASS'], diz: ['dizer', 'PRES'], teve: ['ter', 'PASS'], tem: ['ter', 'PRES'], tinha: ['ter', 'PASS'],
  veio: ['vir', 'PASS'], vem: ['vir', 'PRES'], pôs: ['pôr', 'PASS'], deu: ['dar', 'PASS'], dá: ['dar', 'PRES'], quis: ['querer', 'PASS'], quer: ['querer', 'PRES'],
  sabe: ['saber', 'PRES'], soube: ['saber', 'PASS'], pode: ['poder', 'PRES'], pôde: ['poder', 'PASS'], está: ['estar', 'PRES'], estava: ['estar', 'PASS'], esteve: ['estar', 'PASS'],
  vai: ['ir', 'PRES'], vou: ['ir', 'PRES'], fui: ['ir', 'PASS'], ia: ['ir', 'PASS'], será: ['ser', 'FUT'], verá: ['ver', 'FUT'], irá: ['ir', 'FUT'],
}
const KEEP = new Set(['rei', 'mar', 'sol', 'lua', 'paz', 'luz', 'mãe', 'pai', 'mês', 'voz', 'cruz', 'flor', 'dor', 'amor', 'mulher', 'senhor', 'mês', 'país', 'deus', 'ser', 'lar', 'olhar'])

export interface Analysis { lemma: string; tag?: 'PASS' | 'PRES' | 'FUT' | 'PL' | 'ART' | 'INF' }

export function analyze(w: string): Analysis {
  const lw = w.toLowerCase()
  if (ARTIGOS.has(lw)) return { lemma: lw, tag: 'ART' }
  if (IRREG[lw]) return { lemma: IRREG[lw][0], tag: IRREG[lw][1] as Analysis['tag'] }
  if (KEEP.has(lw)) return { lemma: lw }
  if (lw.length > 4 && /(ar|er|ir)$/.test(lw)) return { lemma: lw, tag: 'INF' }
  if (lw.length > 4 && /(ou)$/.test(lw)) return { lemma: lw.slice(0, -2) + 'ar', tag: 'PASS' }
  if (lw.length > 4 && /(eu)$/.test(lw)) return { lemma: lw.slice(0, -2) + 'er', tag: 'PASS' }
  if (lw.length > 4 && /(iu)$/.test(lw)) return { lemma: lw.slice(0, -2) + 'ir', tag: 'PASS' }
  if (lw.length > 5 && /(aram|eram|iram)$/.test(lw)) return { lemma: lw.slice(0, -4) + lw.slice(-4, -3) + 'r', tag: 'PASS' }
  if (lw.length > 5 && /(ará|erá|irá)$/.test(lw)) return { lemma: lw.slice(0, -1), tag: 'FUT' }
  if (lw.length > 4 && /ões$/.test(lw)) return { lemma: lw.slice(0, -3) + 'ão', tag: 'PL' }
  if (lw.length > 4 && /ães$/.test(lw)) return { lemma: lw.slice(0, -3) + 'ão', tag: 'PL' }
  if (lw.length > 4 && /res$/.test(lw)) return { lemma: lw.slice(0, -2), tag: 'PL' }
  if (lw.length > 3 && /[aeiou]s$/.test(lw)) return { lemma: lw.slice(0, -1), tag: 'PL' }
  return { lemma: lw }
}

export type Variety = 'padrao' | 'antiga' | 'povo'
export const VARIETIES: { id: Variety; label: string }[] = [
  { id: 'padrao', label: 'Padrão' }, { id: 'antiga', label: 'Antiga (dos ritos)' }, { id: 'povo', label: 'Do povo (falada)' },
]

export interface Lang extends LangCore { lexicon?: Record<string, string> }

export interface WordOut {
  pt: string
  gloss: string
  isNew: boolean
  sylls: string[]
  stress: number
  word: string
}

/** Afixos gramaticais da língua (também gerados pela semente). */
export function affixes(lang: LangCore) {
  const mk = (k: string) => makeWord(lang, '§' + k, 1)[0]
  return { PASS: mk('pass'), PRES: '', FUT: mk('fut'), PL: mk('pl'), ART: mk('art') }
}

export function translateWord(lang: Lang, raw: string, variety: Variety = 'padrao'): WordOut | null {
  const a = analyze(raw)
  const fixed = lang.lexicon?.[a.lemma]
  let sylls = fixed ? [fixed] : makeWord(lang, a.lemma, Math.max(1, Math.min(3, Math.round(a.lemma.length / 3.2))))
  if (a.tag === 'ART') {
    if (variety === 'povo') return null // o povo engole os artigos
    sylls = [affixes(lang).ART]
  } else if (a.tag && a.tag !== 'INF') {
    const af = affixes(lang)[a.tag]
    if (af) sylls = [...sylls, af]
  }
  if (variety === 'antiga') sylls = sylls.map((s, i) => (i === sylls.length - 1 && /[^aeiouy]$/.test(s) ? s + (lang.vowels[0] ?? 'a') : s))
  if (variety === 'povo' && sylls.length > 2) sylls = sylls.slice(0, -1)
  const tagLabel = a.tag === 'ART' ? 'artigo' : a.tag && a.tag !== 'INF' ? `${a.lemma} · ${a.tag}` : a.lemma
  return { pt: raw, gloss: tagLabel, isNew: !fixed && a.tag !== 'ART', sylls, stress: stressIndex(lang, sylls.length), word: sylls.join('') }
}

export function translate(lang: Lang, sentence: string, variety: Variety = 'padrao'): WordOut[] {
  const words = sentence.match(/[\p{L}\p{M}'-]+/gu) ?? []
  return words.map((w) => translateWord(lang, w, variety)).filter((x): x is WordOut => !!x)
}

/** Frequência de cada fonema numa amostra de palavras da língua (para os chips). */
export function phonemeCounts(lang: LangCore) {
  const sample = ['água', 'fogo', 'terra', 'céu', 'rainha', 'rei', 'espada', 'lua', 'sol', 'mar', 'sangue', 'casa', 'povo', 'morte', 'vida', 'amor', 'guerra', 'paz', 'noite', 'dia', 'estrela', 'floresta', 'montanha', 'rio', 'lobo', 'corvo', 'dragão', 'fé', 'deus', 'sonho']
  const cnt = new Map<string, number>()
  for (const w of sample) for (const p of phonemes(makeWord(lang, w, Math.max(1, Math.min(3, Math.round(w.length / 3.2)))).join(''), lang)) cnt.set(p, (cnt.get(p) ?? 0) + 1)
  return cnt
}

/** Nomes com significado, para batizar personagens e lugares. */
export const NAME_SEEDS = ['luz', 'sombra', 'lobo', 'corvo', 'estrela', 'chama', 'rio', 'pedra', 'aurora', 'tempestade', 'espinho', 'coroa', 'lâmina', 'cinza', 'jardim', 'lua']
export function namesWithMeaning(lang: LangCore, n = 8, offset = 0) {
  const out: { name: string; meaning: string }[] = []
  for (let i = 0; i < n; i++) {
    const a = NAME_SEEDS[(i + offset) % NAME_SEEDS.length], b = NAME_SEEDS[(i * 7 + 3 + offset) % NAME_SEEDS.length]
    const one = i % 3 === 0
    const w = one ? makeWord(lang, a, 2) : [...makeWord(lang, a, 1), ...makeWord(lang, b, 1)]
    out.push({ name: cap(w.join('')), meaning: one ? a : `${a} + ${b}` })
  }
  return out
}
