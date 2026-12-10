/**
 * Revisão local (offline): ortografia comum do português, pontuação e espaçamento.
 * Nunca muda estilo nem vocabulário da autora: só sugere, e só aplica quando ela aceita.
 */
export interface Issue {
  kind: 'ortografia' | 'pontuação' | 'espaço' | 'repetição' | 'maiúscula' | 'diálogo'
  from: string
  to: string
  why: string
}

interface Rule {
  kind: Issue['kind']
  re: RegExp
  to: string | ((...m: string[]) => string)
  why: string
  startOnly?: boolean
}

const WORDS: [string, string][] = [
  ['concerteza', 'com certeza'], ['derrepente', 'de repente'], ['encima', 'em cima'], ['apartir', 'a partir'],
  ['ancioso', 'ansioso'], ['anciosa', 'ansiosa'], ['excessão', 'exceção'], ['previlégio', 'privilégio'],
  ['mendingo', 'mendigo'], ['beneficiente', 'beneficente'], ['menas', 'menos'], ['seje', 'seja'], ['esteje', 'esteja'],
  ['atraz', 'atrás'], ['trousse', 'trouxe'], ['impecílio', 'empecilho'], ['advinhar', 'adivinhar'], ['metereologia', 'meteorologia'],
  ['cidadões', 'cidadãos'], ['asterístico', 'asterisco'], ['bicabornato', 'bicarbonato'], ['iorgute', 'iogurte'],
  ['mortandela', 'mortadela'], ['salchicha', 'salsicha'], ['previnir', 'prevenir'], ['indentificar', 'identificar'],
  ['enchergar', 'enxergar'], ['xingamento', 'xingamento'], ['paralisar', 'paralisar'], ['analizar', 'analisar'],
  ['pesquizar', 'pesquisar'], ['concerto de carro', 'conserto de carro'], ['agente vai', 'a gente vai'], ['agente foi', 'a gente foi'],
  ['de mais', 'demais'], ['porisso', 'por isso'], ['afim de', 'a fim de'], ['naum', 'não'], ['tbm', 'também'],
  ['mal-criado', 'malcriado'], ['auto-estima', 'autoestima'], ['anti-inflamatorio', 'anti-inflamatório'],
  ['ítens', 'itens'], ['hífens', 'hifens'], ['rúbrica', 'rubrica'], ['gratuíto', 'gratuito'], ['récorde', 'recorde'],
  ['fizestes', 'fizeste'], ['houveram', 'houve'], ['fazem anos', 'faz anos'], ['a nível de', 'em nível de'],
]

const keepCase = (src: string, dst: string) => (src[0] === src[0].toUpperCase() ? dst[0].toUpperCase() + dst.slice(1) : dst)

const RULES: Rule[] = [
  ...WORDS.filter(([a, b]) => a !== b && a !== 'de mais' && a !== 'a nível de').map(([a, b]): Rule => ({
    kind: 'ortografia', re: new RegExp(`(?<![\\p{L}])(${a})(?![\\p{L}])`, 'giu'), to: (_m, w) => keepCase(w, b), why: `“${a}” → “${b}”`,
  })),
  { kind: 'espaço', re: /[ \u00a0]{2,}/g, to: ' ', why: 'Espaço duplo' },
  { kind: 'pontuação', re: /[ \u00a0]+([,.;:!?…])/g, to: '$1', why: 'Espaço antes da pontuação' },
  { kind: 'pontuação', re: /([,;:])(?=[\p{L}])/gu, to: '$1 ', why: 'Falta espaço depois da pontuação' },
  { kind: 'pontuação', re: /([.!?])(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ])/g, to: '$1 ', why: 'Falta espaço depois do ponto' },
  { kind: 'pontuação', re: /,{2,}/g, to: ',', why: 'Vírgula repetida' },
  { kind: 'pontuação', re: /(?<!\.)\.\.(?!\.)/g, to: '.', why: 'Ponto duplicado' },
  { kind: 'repetição', re: /(?<![\p{L}])([\p{L}]{2,})\s+\1(?![\p{L}])/giu, to: '$1', why: 'Palavra repetida' },
  { kind: 'maiúscula', re: /([.!?…]\s+)([a-záéíóúâêôãõç])/g, to: (_m, a, b) => a + b.toUpperCase(), why: 'Maiúscula no início da frase' },
  { kind: 'maiúscula', re: /^(\s*)([a-záéíóúâêôãõç])/g, to: (_m, a, b) => a + b.toUpperCase(), why: 'Maiúscula no início do parágrafo', startOnly: true },
  { kind: 'diálogo', re: /^(\s*)(?:[-–]\s*|—(?=\S))/g, to: '$1—\u00a0', why: 'Travessão de diálogo', startOnly: true },
]

/** Lista os problemas encontrados num trecho (para mostrar à autora). */
export function findIssues(text: string): Issue[] {
  const out: Issue[] = []
  for (const r of RULES) {
    r.re.lastIndex = 0
    let m: RegExpExecArray | null
    while ((m = r.re.exec(text))) {
      const from = m[0]
      const to = typeof r.to === 'string' ? r.to.replace(/\$(\d)/g, (_x, i) => m![Number(i)] ?? '') : r.to(...(m as unknown as string[]))
      if (from !== to) out.push({ kind: r.kind, from, to, why: r.why })
      if (m[0].length === 0) r.re.lastIndex++
    }
  }
  return out
}

/** Aplica todas as regras num texto. */
export function fixText(text: string, atStart = true): string {
  let t = text
  for (const r of RULES) {
    if (r.startOnly && !atStart) continue
    r.re.lastIndex = 0
    t = typeof r.to === 'string' ? t.replace(r.re, r.to) : t.replace(r.re, r.to as (...a: string[]) => string)
  }
  return t
}

/** Aplica a revisão nos nós de texto de um parágrafo, preservando itálicos e negritos. */
export function fixParagraphNodes(p: HTMLElement) {
  const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT)
  let first = true
  let n: Node | null
  while ((n = walker.nextNode())) {
    const before = n.textContent ?? ''
    // regras de início de parágrafo só valem para o primeiro nó
    const after = fixText(before, first)
    if (after !== before) n.textContent = after
    first = false
  }
}
