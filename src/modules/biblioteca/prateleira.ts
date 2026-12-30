import type { Book } from '../../lib/db'

/** Configuração da prateleira, guardada em settings (`<perfil>:estante`). */
export interface ItemDaPrateleira { k: string; a: number }
export interface Prateleira {
  madeira: string
  textura: string
  filete: string
  fundo: string
  /** Quantos andares ela montou. Se não couber, o app abre mais um sozinho. */
  andares: number
  /** 'livro:<id>' ou 'enfeite:<tipo>:<n>', na ordem em que aparecem; `a` é o andar. */
  itens: ItemDaPrateleira[]
  /** Livros que ela tirou da prateleira (continuam em Recentes). */
  fora: string[]
  /** Livro exposto de capa para a frente. */
  frente: string | null
}

export const MADEIRAS = [
  { id: 'padrao', label: 'Padrão', c: '#8a5a35' }, { id: 'nogueira', label: 'Nogueira', c: '#5b3a24' },
  { id: 'carvalho', label: 'Carvalho', c: '#a97c4f' }, { id: 'ebano', label: 'Ébano', c: '#2f2623' },
  { id: 'cerejeira', label: 'Cerejeira', c: '#8e3b2e' }, { id: 'pinho', label: 'Pinho claro', c: '#cfae7d' },
  { id: 'pintada', label: 'Pintada', c: '#3f6f66' },
]
export const TEXTURAS = [
  { id: 'veio', label: 'Veio da madeira' }, { id: 'rustica', label: 'Rústica' }, { id: 'marmore', label: 'Mármore' },
  { id: 'metal', label: 'Metal escovado' }, { id: 'pedra', label: 'Pedra' }, { id: 'laca', label: 'Laca lisa' },
]
export const FILETES = [
  { id: 'nenhum', label: 'Nenhum', c: 'transparent' }, { id: 'ouro', label: 'Ouro', c: '#e2bd6b' },
  { id: 'prata', label: 'Prata', c: '#d5dae2' }, { id: 'cobre', label: 'Cobre', c: '#cf8556' },
]
export const FUNDOS_PRATELEIRA = [
  { id: 'nenhum', label: 'Sem fundo' }, { id: 'madeira', label: 'Madeira' }, { id: 'veludo', label: 'Veludo vinho' }, { id: 'noite', label: 'Noite' },
]
export const MAX_ANDARES = 4

export const PADRAO: Prateleira = { madeira: 'padrao', textura: 'veio', filete: 'ouro', fundo: 'nenhum', andares: 1, itens: [], fora: [], frente: null }

export const chaveDoLivro = (id: string) => `livro:${id}`
export const idDoLivro = (k: string) => (k.startsWith('livro:') ? k.slice(6) : null)
export const tipoDoEnfeite = (k: string) => (k.startsWith('enfeite:') ? k.split(':')[1] : null)

/**
 * Junta o que foi salvo com os livros que existem hoje: some com livros excluídos,
 * põe livros novos no fim do primeiro andar e converte a estante antiga (que só tinha um aparador).
 */
export function arrumada(salvo: (Partial<Prateleira> & { aparador?: boolean }) | undefined, livros: Book[]): Prateleira {
  const p: Prateleira = { ...PADRAO, ...salvo }
  p.andares = Math.min(MAX_ANDARES, Math.max(1, p.andares || 1))
  const existe = new Set(livros.map((b) => b.id))
  const vistos = new Set<string>()
  const itens = (salvo?.itens ?? []).filter(({ k }) => {
    const id = idDoLivro(k)
    if (vistos.has(k) || (id && (!existe.has(id) || p.fora.includes(id)))) return false
    vistos.add(k)
    return true
  }).map((i) => ({ k: i.k, a: Math.min(p.andares - 1, Math.max(0, i.a)) }))
  const novos = livros.filter((b) => !vistos.has(chaveDoLivro(b.id)) && !p.fora.includes(b.id)).map((b) => ({ k: chaveDoLivro(b.id), a: 0 }))
  const nuncaMontou = !salvo?.itens
  // os livros novos entram antes dos enfeites que fecham o primeiro andar
  const corte = itens.reduce((n, it, i) => (it.a === 0 && idDoLivro(it.k) ? i + 1 : n), 0)
  p.itens = [...itens.slice(0, corte), ...novos, ...itens.slice(corte)]
  if (nuncaMontou && salvo?.aparador !== false) p.itens.push({ k: 'enfeite:aparador:0', a: 0 })
  if (p.frente && !p.itens.some((i) => i.k === chaveDoLivro(p.frente!))) p.frente = null
  return p
}

export interface Linha { a: number; ks: string[] }
/** Reparte os itens em tábuas: um andar cheio continua em uma tábua logo abaixo. */
export function repartir(p: Prateleira, largura: number, larg: (k: string) => number): Linha[] {
  const linhas: Linha[] = []
  for (let a = 0; a < p.andares; a++) {
    let atual: Linha = { a, ks: [] }, soma = 0
    linhas.push(atual)
    for (const { k } of p.itens.filter((i) => i.a === a)) {
      const w = larg(k)
      if (soma + w > largura && atual.ks.length) { atual = { a, ks: [] }; linhas.push(atual); soma = 0 }
      atual.ks.push(k)
      soma += w
    }
  }
  return linhas
}

/** Tira `k` de onde está e coloca no andar `a`, antes de `antesDe` (ou no fim). */
export function mover(p: Prateleira, k: string, a: number, antesDe: string | null): Prateleira {
  if (k === antesDe) return p
  const itens = p.itens.filter((i) => i.k !== k)
  const i = antesDe ? itens.findIndex((x) => x.k === antesDe) : -1
  itens.splice(i < 0 ? itens.length : i, 0, { k, a })
  return { ...p, itens }
}

/** Passo pelas setas: esquerda/direita na mesma tábua, cima/baixo entre andares. */
export function passo(p: Prateleira, k: string, dir: 'esq' | 'dir' | 'cima' | 'baixo'): Prateleira {
  const eu = p.itens.find((i) => i.k === k)
  if (!eu) return p
  if (dir === 'cima') return eu.a > 0 ? mover(p, k, eu.a - 1, null) : p
  if (dir === 'baixo') return eu.a < p.andares - 1 ? mover(p, k, eu.a + 1, null) : p
  const vizinhos = p.itens.filter((i) => i.a === eu.a).map((i) => i.k)
  const n = vizinhos.indexOf(k)
  if (dir === 'esq') return n > 0 ? mover(p, k, eu.a, vizinhos[n - 1]) : p
  return n < vizinhos.length - 1 ? mover(p, k, eu.a, vizinhos[n + 2] ?? null) : p
}

export type Ordem = 'recentes' | 'titulo' | 'cor' | 'tamanho'
function matiz(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const mx = Math.max(r, g, b), d = mx - Math.min(r, g, b)
  if (d < 0.06) return 400 + mx
  return ((mx === r ? (g - b) / d : mx === g ? 2 + (b - r) / d : 4 + (r - g) / d) * 60 + 360) % 360
}
/** Arruma os livros; cada enfeite fica no lugar em que estava. */
export function arrumar(p: Prateleira, livros: Book[], palavras: Record<string, number>, por: Ordem): Prateleira {
  const comparar: Record<Ordem, (a: Book, b: Book) => number> = {
    recentes: (a, b) => b.updatedAt - a.updatedAt,
    titulo: (a, b) => a.title.localeCompare(b.title, 'pt'),
    cor: (a, b) => matiz(a.coverColor) - matiz(b.coverColor),
    tamanho: (a, b) => (palavras[b.id] ?? 0) - (palavras[a.id] ?? 0),
  }
  const fila = livros.filter((b) => p.itens.some((i) => i.k === chaveDoLivro(b.id))).sort(comparar[por])
  return { ...p, itens: p.itens.map((i) => (idDoLivro(i.k) ? { ...i, k: chaveDoLivro(fila.shift()!.id) } : i)) }
}
