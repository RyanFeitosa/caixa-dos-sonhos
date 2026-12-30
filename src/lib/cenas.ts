/**
 * Cenários de fundo. Cada um traz a própria cor de destaque e a tinta dos painéis,
 * então trocar de cenário muda o clima do app inteiro. As artes são nossas: ver arte-src/cenarios.py.
 */
export type CenaId = 'paisagem' | 'torre' | 'outono' | 'enseada' | 'abismo' | 'aurora' | 'cristal' | 'catedral' | 'dunas' | 'campina'

export interface Cena {
  id: CenaId
  label: string
  /** Destaque sobre painéis escuros. */
  cor: string
  /** Destaque sobre o tema Pergaminho (precisa de contraste com papel claro). */
  corClara: string
  /** Base escura dos painéis. */
  tinta: string
}

export const CENAS: Cena[] = [
  { id: 'paisagem', label: 'Cidadela', cor: '#d6b062', corClara: '#8a6414', tinta: '#17120e' },
  { id: 'torre', label: 'Torre na bruma', cor: '#ecc05e', corClara: '#84600f', tinta: '#17150e' },
  { id: 'outono', label: 'Bosque de outono', cor: '#f2ae49', corClara: '#935309', tinta: '#1d140b' },
  { id: 'dunas', label: 'Mar de dunas', cor: '#ffb27a', corClara: '#a1471c', tinta: '#26121c' },
  { id: 'cristal', label: 'Vale de cristal', cor: '#ff9fd0', corClara: '#9b2f74', tinta: '#180f36' },
  { id: 'catedral', label: 'Noite carmesim', cor: '#ff8f7d', corClara: '#a5302a', tinta: '#0d1226' },
  { id: 'enseada', label: 'Enseada', cor: '#62dcec', corClara: '#0b6382', tinta: '#071d33' },
  { id: 'abismo', label: 'Reino submerso', cor: '#6fe9d3', corClara: '#0b6b62', tinta: '#04222b' },
  { id: 'aurora', label: 'Aurora', cor: '#84eeb4', corClara: '#146b48', tinta: '#0a1a2e' },
  { id: 'campina', label: 'Campina', cor: '#c3ea6c', corClara: '#466b12', tinta: '#10251c' },
]

export const cenaDe = (id: string) => CENAS.find((c) => c.id === id)

/** Troca visual com dissolução feita pelo navegador (só GPU); sem suporte, troca direto. */
export function dissolver(aplicar: () => void) {
  const d = document as Document & { startViewTransition?: (cb: () => void) => { finished: Promise<void>; ready: Promise<void> } }
  if (!d.startViewTransition || document.documentElement.classList.contains('leve') || document.hidden) return aplicar()
  const t = d.startViewTransition(aplicar)
  t.ready.catch(() => {})
  t.finished.catch(() => {})
}

/** Espera a pintura estar pronta, para o fundo não piscar durante a troca. */
export async function carregarCena(id: string) {
  if (!cenaDe(id)) return
  const img = new Image()
  img.srcset = srcSetDaCena(id as CenaId)
  img.sizes = '100vw'
  img.src = `./arte/${id}-960.webp`
  await Promise.race([img.decode().catch(() => {}), new Promise((r) => setTimeout(r, 1500))])
}

export const srcSetDaCena = (id: CenaId) =>
  id === 'paisagem' ? './arte/paisagem-960.webp 960w, ./arte/paisagem-1600.webp 1600w' : `./arte/${id}-960.webp 960w, ./arte/${id}.webp 1600w`
