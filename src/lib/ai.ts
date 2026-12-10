import { db } from './db'
import { getSetting } from './repository'

/**
 * Assistente de IA. Dois modos:
 *  - Revisão: só ortografia, gramática e pontuação; a voz da autora fica intacta.
 *  - Coautor: sugestões criativas usando a base do Universo como contexto.
 *
 * Funciona offline com regras locais. Com uma chave da API da Anthropic configurada
 * (guardada só neste aparelho), usa o Claude. A chamada sai direto do navegador.
 */
export interface AIConfig { apiKey: string; model: string }
export const DEFAULT_MODEL = 'claude-sonnet-5-5'

export async function getAIConfig(ownerId: string): Promise<AIConfig> {
  return getSetting<AIConfig>(ownerId, 'ai', { apiKey: '', model: DEFAULT_MODEL })
}

async function callClaude(cfg: AIConfig, system: string, user: string, maxTokens = 1500): Promise<string> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': cfg.apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({ model: cfg.model || DEFAULT_MODEL, max_tokens: maxTokens, system, messages: [{ role: 'user', content: user }] }),
  })
  if (!res.ok) {
    const body = await res.text().catch(() => '')
    throw new Error(res.status === 401 ? 'Chave da API inválida.' : `A IA não respondeu (${res.status}). ${body.slice(0, 140)}`)
  }
  const data = await res.json()
  return (data.content ?? []).map((c: { type: string; text?: string }) => (c.type === 'text' ? c.text : '')).join('')
}

function parseJSON<T>(raw: string): T | null {
  const m = raw.match(/\{[\s\S]*\}/)
  if (!m) return null
  try { return JSON.parse(m[0]) as T } catch { return null }
}

/** Revisão por IA: devolve os parágrafos corrigidos, um para um. */
export async function aiReview(cfg: AIConfig, paragraphs: string[]): Promise<string[]> {
  const system = `Você é um revisor literário de português brasileiro. Corrija APENAS ortografia, acentuação, concordância, regência e pontuação.
Nunca troque palavras por sinônimos, nunca reescreva frases, nunca mude o estilo, o ritmo, os nomes próprios ou a voz da autora.
Diálogos usam travessão (—). Responda só com JSON: {"paragrafos": ["...", "..."]}, na mesma quantidade e ordem recebidas.`
  const out = await callClaude(cfg, system, JSON.stringify({ paragrafos: paragraphs }), 4000)
  const j = parseJSON<{ paragrafos: string[] }>(out)
  if (!j || !Array.isArray(j.paragrafos) || j.paragrafos.length !== paragraphs.length) throw new Error('A revisão voltou num formato inesperado. Tente um trecho menor.')
  return j.paragrafos
}

export interface Suggestion { titulo: string; texto: string }

/** Resumo do Universo do livro, usado como contexto pelo modo Coautor. */
export async function universeContext(bookId: string): Promise<string> {
  const [book, chars, places, rules, events] = await Promise.all([
    db.books.get(bookId),
    db.characters.where('bookId').equals(bookId).toArray(),
    db.places.where('bookId').equals(bookId).toArray(),
    db.rules.where('bookId').equals(bookId).toArray(),
    db.timeline.where('bookId').equals(bookId).toArray(),
  ])
  const live = <T extends { deletedAt?: number | null }>(a: T[]) => a.filter((x) => !x.deletedAt)
  const lines: string[] = []
  if (book) lines.push(`Livro: ${book.title}${book.genre ? ` (${book.genre})` : ''}. ${book.synopsis ?? ''}`)
  for (const c of live(chars)) lines.push(`Personagem ${c.name}${c.role ? ` — ${c.role}` : ''}. ${[c.bio, c.desires && `Deseja: ${c.desires}`, c.fears && `Teme: ${c.fears}`, c.traumas && `Traumas: ${c.traumas}`].filter(Boolean).join(' ')}`)
  for (const p of live(places)) lines.push(`Local ${p.name}: ${p.description ?? ''}`)
  for (const r of live(rules)) lines.push(`Regra (${r.category}) ${r.title}: ${r.description ?? ''}`)
  for (const e of live(events).sort((a, b) => a.order - b.order)) lines.push(`Linha do tempo — ${e.when}: ${e.title}`)
  return lines.join('\n').slice(0, 9000)
}

export async function aiCoauthor(cfg: AIConfig, bookId: string, passage: string, ask: string): Promise<Suggestion[]> {
  const ctx = await universeContext(bookId)
  const system = `Você é um coautor criativo e gentil para uma escritora de fantasia/romance em português brasileiro.
Use o universo da história abaixo para manter coerência. Ofereça possibilidades, nunca imponha. Escreva no tom e no tempo verbal do trecho.
Responda só com JSON: {"sugestoes":[{"titulo":"...","texto":"..."}]} com 3 sugestões curtas (até 90 palavras cada).

UNIVERSO:
${ctx}`
  const out = await callClaude(cfg, system, `Trecho atual:\n${passage}\n\nPedido da autora: ${ask || 'Me ajude a destravar esta cena.'}`, 1800)
  const j = parseJSON<{ sugestoes: Suggestion[] }>(out)
  if (!j?.sugestoes?.length) return [{ titulo: 'Sugestão', texto: out.trim() }]
  return j.sugestoes
}

/** Coautor offline: faíscas criativas montadas a partir das fichas do Universo. */
export async function offlineSparks(bookId: string): Promise<Suggestion[]> {
  const chars = (await db.characters.where('bookId').equals(bookId).toArray()).filter((c) => !c.deletedAt)
  const places = (await db.places.where('bookId').equals(bookId).toArray()).filter((c) => !c.deletedAt)
  const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]
  const out: Suggestion[] = []
  const c = chars.length ? pick(chars) : null
  const c2 = chars.length > 1 ? pick(chars.filter((x) => x !== c)) : null
  if (c?.fears) out.push({ titulo: `O medo de ${c.name}`, texto: `E se a cena colocasse ${c.name} diante daquilo que mais teme (${c.fears.trim()}), sem aviso?` })
  if (c?.desires) out.push({ titulo: `O desejo de ${c.name}`, texto: `O que ${c.name} estaria disposta(o) a sacrificar agora para chegar mais perto de: ${c.desires.trim()}?` })
  if (c && c2) out.push({ titulo: 'Um segredo no diálogo', texto: `${c.name} e ${c2.name} conversam, mas um dos dois esconde algo. Escreva o diálogo só com o que é dito; deixe o segredo aparecer nos gestos.` })
  if (places.length) { const p = pick(places); out.push({ titulo: `O lugar fala`, texto: `Descreva ${p.name} pelos sentidos de quem chega: um cheiro, um som e algo fora do lugar.` }) }
  const generic: Suggestion[] = [
    { titulo: 'Mude a pressão', texto: 'Adicione um relógio: algo precisa acontecer antes do anoitecer, do sino, da maré. O que acontece se falharem?' },
    { titulo: 'Corte para o depois', texto: 'Pule a parte travada e comece a próxima cena já no meio da ação. Volte aqui depois.' },
    { titulo: 'O objeto da cena', texto: 'Escolha um objeto pequeno (um anel, uma carta, uma lâmina) e faça a cena girar em torno de quem o segura.' },
  ]
  while (out.length < 3) out.push(generic[out.length % generic.length])
  return out.slice(0, 4)
}
