import { temaDe } from '../../modules/novolivro/temas'

/**
 * As faixas da tela inicial: uma cena por gênero, com nome e frase vindos dos temas do assistente de novo livro.
 * As imagens são geradas por scripts/cenas (nenhuma foto, nenhuma arte de terceiros).
 */
export type Clima = 'poeira' | 'brasas' | 'petalas' | 'chuva' | 'estrelas' | 'vagalumes' | 'maresia' | 'neon'
export interface Faixa { arte: string; tema: string; nome: string; frase: string; base: string; clima: Clima }

const f = (arte: string, tema: string, base: string, clima: Clima): Faixa => {
  const t = temaDe(tema)
  return { arte, tema, nome: t.nome, frase: t.frase, base, clima }
}

export const FAIXAS: Faixa[] = [
  f('fantasia', 'fantasia', '#2c7f86', 'poeira'),
  f('terror', 'terror', '#5e1a2c', 'brasas'),
  f('aventura', 'aventura', '#2a7fa0', 'maresia'),
  f('misterio', 'misterio', '#28345e', 'chuva'),
  f('romance', 'romance', '#b8659a', 'petalas'),
  f('ficcao', 'ficcao-cientifica', '#152a6e', 'estrelas'),
  f('fadas', 'contos-de-fadas', '#2f7d54', 'vagalumes'),
  f('cyber', 'cyberpunk', '#4a1070', 'neon'),
]

export const arteDe = (x: Faixa) => `./arte/cenas/${x.arte}.webp`
export const letrasDe = (x: Faixa) => `./arte/cenas/${x.arte}-letras.webp`

/** Pseudoaleatório determinístico: o rasgo é sempre o mesmo. */
export function rng(seed: number) {
  return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
}

/** Largura e posição de cada faixa para uma janela de largura `w`. Em telas estreitas o conjunto desliza para centralizar a ativa. */
export function medir(w: number, ativa: number) {
  const n = FAIXAS.length
  const larga = w >= 900
  const fina = larga ? (w * 0.64) / (n - 1) : Math.max(52, w * 0.13)
  const aberta = larga ? w * 0.36 : w - fina * 2
  const total = fina * (n - 1) + aberta
  const desvio = Math.min(Math.max(0, total - w), Math.max(0, ativa * fina + aberta / 2 - w / 2))
  return { larguras: FAIXAS.map((_, i) => (i === ativa ? aberta : fina)), desvio, aberta }
}

export interface Rasgo { y: number; tinta: number; papel: number }

/** Contorno rasgado entre duas faixas: `tinta` é onde a pintura acaba, `papel` é a borda crua que sobra. */
export function rasgar(seed: number): Rasgo[] {
  const r = rng(seed * 7919 + 13)
  const [a, b, c] = [r() * 6, r() * 6, r() * 6]
  const passos = 96
  let deriva = 0
  return Array.from({ length: passos + 1 }, (_, i) => {
    const y = i / passos
    deriva = deriva * 0.82 + (r() - 0.5) * 7
    const onda = Math.sin(y * 9 + a) * 9 + Math.sin(y * 21 + b) * 5 + Math.sin(y * 4 + c) * 8
    const tinta = onda + deriva + (r() - 0.5) * 3
    return { y, tinta, papel: tinta + 5 + r() * 5 + Math.max(0, Math.sin(y * 34 + b)) * 6 }
  })
}
