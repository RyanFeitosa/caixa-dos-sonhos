import type { ContentTree, TreeNode } from '../../../lib/db'

/** Posição de cada item e linhas de ligação. Tudo é calculado: a autora nunca precisa alinhar nada à mão. */
export interface Placed { node: TreeNode; x: number; y: number; w: number; h: number; kids: number }
export interface Edge { key: string; d: string; from: string; to: string; kind: 'ramo' | 'par' | 'extra' }
export interface TreeLayout { items: Placed[]; edges: Edge[]; w: number; h: number }

const SIZE = { cartoes: { w: 176, h: 116 }, blocos: { w: 172, h: 50 }, lista: { w: 172, h: 50 } }
const GAP = 24, MATE_GAP = 38, LEVEL_GAP = 66

export const matesOf = (nodes: TreeNode[], id: string) => nodes.filter((n) => n.mateOf === id)
export const kidsOf = (nodes: TreeNode[], id: string | null) => nodes.filter((n) => !n.mateOf && n.parentId === id)
export const rootsOf = (nodes: TreeNode[]) => {
  const ids = new Set(nodes.map((n) => n.id))
  return nodes.filter((n) => !n.mateOf && (!n.parentId || !ids.has(n.parentId)))
}

/** O item e tudo que nasce dele (pares incluídos). */
export function subtree(nodes: TreeNode[], id: string): Set<string> {
  const out = new Set<string>([id]), queue = [id]
  while (queue.length) {
    const cur = queue.pop()!
    for (const n of nodes) if ((n.parentId === cur || n.mateOf === cur) && !out.has(n.id)) { out.add(n.id); queue.push(n.id) }
  }
  return out
}

/** O caminho até a raiz, pelo item de cima e pelos pré-requisitos extras. */
export function ancestors(nodes: TreeNode[], id: string): Set<string> {
  const byId = new Map(nodes.map((n) => [n.id, n])), out = new Set<string>(), queue = [id]
  while (queue.length) {
    const n = byId.get(queue.pop()!)
    for (const up of [n?.parentId, n?.coParent, ...(n?.also ?? [])]) if (up && byId.has(up) && !out.has(up)) { out.add(up); queue.push(up) }
  }
  return out
}

export function layoutTree(nodes: TreeNode[], dir: ContentTree['dir'], view: ContentTree['view']): TreeLayout {
  const size = SIZE[view], vert = dir === 'v'
  // "across" é o eixo dos irmãos; "down" é o eixo das gerações
  const across = vert ? size.w : size.h, down = vert ? size.h : size.w
  const spans = new Map<string, number>()
  const unit = (n: TreeNode) => { const m = matesOf(nodes, n.id).length; return across * (m + 1) + MATE_GAP * m }
  const shown = (n: TreeNode) => (n.collapsed ? [] : kidsOf(nodes, n.id))
  const span = (n: TreeNode): number => {
    const ks = shown(n)
    const s = Math.max(unit(n), ks.reduce((t, k) => t + span(k), 0) + GAP * Math.max(0, ks.length - 1))
    spans.set(n.id, s)
    return s
  }
  const items: Placed[] = [], edges: Edge[] = []
  const at = new Map<string, { a: number; b: number }>()
  const put = (node: TreeNode, a: number, b: number) => {
    at.set(node.id, { a, b })
    items.push({ node, x: vert ? a : b, y: vert ? b : a, w: size.w, h: size.h, kids: kidsOf(nodes, node.id).length })
  }
  const path = (pts: [number, number][]) => 'M' + pts.map(([a, b]) => (vert ? `${a},${b}` : `${b},${a}`)).join(' L')

  const place = (n: TreeNode, a0: number, level: number) => {
    const b = level * (down + LEVEL_GAP), s = spans.get(n.id)!, mates = matesOf(nodes, n.id)
    const ks = shown(n)
    let ka = a0 + (s - (ks.reduce((t, k) => t + spans.get(k.id)!, 0) + GAP * Math.max(0, ks.length - 1))) / 2
    for (const k of ks) { place(k, ka, level + 1); ka += spans.get(k.id)! + GAP }
    // centraliza sobre os ramos de fato (e não sobre o espaço que ocupam), para as linhas descerem retas
    const mid = ks.length ? (at.get(ks[0].id)!.a + at.get(ks[ks.length - 1].id)!.a + across) / 2 : a0 + s / 2
    const a = Math.min(a0 + s - unit(n), Math.max(a0, mid - unit(n) / 2))
    put(n, a, b)
    mates.forEach((m, i) => {
      const ma = a + (i + 1) * (across + MATE_GAP)
      put(m, ma, b)
      edges.push({ key: `p:${m.id}`, from: n.id, to: m.id, kind: 'par', d: path([[ma - MATE_GAP, b + down / 2], [ma, b + down / 2]]) })
    })
    for (const k of ks) {
      const mi = mates.findIndex((m) => m.id === k.coParent)
      const sa = mi >= 0 ? a + (mi + 1) * (across + MATE_GAP) - MATE_GAP / 2 : a + across / 2
      const sb = mi >= 0 ? b + down / 2 : b + down
      const bus = b + down + 24 + (mi + 1) * 9
      const ca = at.get(k.id)!.a + across / 2
      edges.push({ key: k.id, from: n.id, to: k.id, kind: 'ramo', d: path([[sa, sb], [sa, bus], [ca, bus], [ca, b + down + LEVEL_GAP]]) })
    }
  }
  let a = 0
  for (const r of rootsOf(nodes)) { a += span(r); place(r, a - spans.get(r.id)!, 0); a += GAP * 2 }

  // pré-requisitos extras: curva tracejada, da borda de um à borda do outro
  for (const { node } of [...items]) for (const up of node.also ?? []) {
    const p = at.get(up), c = at.get(node.id)
    if (!p || !c) continue
    const pa = p.a + across / 2, ca = c.a + across / 2 + 14
    const pb = p.b < c.b ? p.b + down : p.b, cb = p.b < c.b ? c.b : c.b + down
    const same = p.b === c.b, bend = same ? 46 : (cb - pb) / 2
    const y0 = same ? p.b + down : pb, y1 = same ? c.b + down : cb
    const pt = (u: number, v: number) => (vert ? `${u},${v}` : `${v},${u}`)
    edges.push({ key: `x:${up}:${node.id}`, from: up, to: node.id, kind: 'extra', d: `M${pt(pa, y0)} C${pt(pa, y0 + bend)} ${pt(ca, same ? y1 + bend : y1 - bend)} ${pt(ca, y1)}` })
  }
  return { items, edges, w: Math.max(0, ...items.map((i) => i.x + i.w)), h: Math.max(0, ...items.map((i) => i.y + i.h)) }
}
