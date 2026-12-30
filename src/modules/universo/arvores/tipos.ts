import type { Character, Place, TreeKind, TreeNode, TreeRef, WorldRule } from '../../../lib/db'

export interface KindDef { id: TreeKind; label: string; hint: string; name: string; root: string; tag: string; tagHint: string; child: string }
export const KINDS: KindDef[] = [
  { id: 'tecnologica', label: 'Tecnológica', hint: 'Descobertas que abrem caminho para outras.', name: 'Árvore tecnológica', root: 'Primeira descoberta', tag: 'Época', tagHint: 'Era do Bronze, ano 312…', child: 'Descoberta' },
  { id: 'magica', label: 'Sistema mágico', hint: 'Fontes, escolas, feitiços e o preço de cada um.', name: 'Sistema mágico', root: 'Fonte da magia', tag: 'Custo ou limite', tagHint: 'Um ano de vida, só na lua cheia…', child: 'Ramo' },
  { id: 'genealogica', label: 'Genealógica', hint: 'Famílias e linhagens, com casais e descendentes.', name: 'Árvore genealógica', root: 'Ancestral', tag: 'Nascimento e morte', tagHint: '290 – 341', child: 'Descendente' },
  { id: 'livre', label: 'Livre', hint: 'Espécies, exércitos, religiões, qualquer hierarquia.', name: 'Nova árvore', root: 'Topo da árvore', tag: 'Rótulo', tagHint: 'Posto, ordem, reino…', child: 'Item' },
]
export const kindOf = (k: TreeKind) => KINDS.find((x) => x.id === k) ?? KINDS[3]

export const COLORS = ['#8a6a2f', '#9b1c24', '#2f6b4f', '#2f4f8a', '#6a4296', '#a3562a', '#54606e']
export const REF_LABEL: Record<TreeRef['type'], string> = { char: 'Personagem', place: 'Local', rule: 'Regra do mundo' }

/** Uma ficha do Universo que pode virar item da árvore. */
export interface Sheet { ref: TreeRef; name: string; text?: string; image?: string | null; color?: string; sub?: string }
export function sheetsOf(chars: Character[], places: Place[], rules: WorldRule[]): Sheet[] {
  return [
    ...chars.map((c): Sheet => ({ ref: { type: 'char', id: c.id }, name: c.name, text: c.bio || c.personality, image: c.portrait, color: c.color, sub: c.role || c.group })),
    ...places.map((p): Sheet => ({ ref: { type: 'place', id: p.id }, name: p.name, text: p.description, image: p.image, sub: p.kind })),
    ...rules.map((r): Sheet => ({ ref: { type: 'rule', id: r.id }, name: r.title, text: r.description })),
  ]
}

/** O que mostrar de um item: a ficha ligada manda; sem ela (ou se foi excluída), vale o que está na árvore. */
export function faceOf(n: TreeNode, sheets: Map<string, Sheet>) {
  const s = n.ref ? sheets.get(n.ref.id) : undefined
  return { title: s?.name || n.title || 'Sem nome', text: n.text || s?.text || '', image: n.image || s?.image || null, color: n.color ?? s?.color ?? COLORS[0], sheet: s }
}
