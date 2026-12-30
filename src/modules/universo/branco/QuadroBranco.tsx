import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { repos } from '../../../lib/repository'
import type { WbItem } from '../../../lib/db'
import { Empty, Pill } from '../../../components/ui'
import { IconPlus, IconTrash } from '../../../components/icons'
import type { RefInfo } from './itens'
import { Tela } from './Tela'
import '../../../styles/branco.css'

const CAT = { epoca: 'Época', social: 'Sociedade', politica: 'Política', magia: 'Magia' }

/** Quadros brancos do livro: vários por livro, cada um com a sua tela livre. */
export default function QuadroBranco({ bookId, ownerId, onOpenRef }: { bookId: string; ownerId: string; onOpenRef: (r: NonNullable<WbItem['ref']>) => void }) {
  const KEY = `cds:branco:${bookId}`
  const boards = useLiveQuery(() => repos.whiteboards.listByBook(bookId).then((l) => l.sort((a, b) => a.createdAt - b.createdAt)), [bookId])
  const [curId, setCurId] = useState(() => localStorage.getItem(KEY))
  const [menu, setMenu] = useState(false)

  const refs = useLiveQuery(async () => {
    const [cs, ps, es, ts, rs, ms, ls] = await Promise.all([
      repos.characters.listByBook(bookId), repos.places.listByBook(bookId), repos.entries.listByBook(bookId), repos.timeline.listByBook(bookId),
      repos.rules.listByBook(bookId), repos.maps.listByBook(bookId), repos.languages.listByBook(bookId),
    ])
    const out: Omit<RefInfo, 'key'>[] = [
      ...cs.map((c) => ({ table: 'characters' as const, id: c.id, kind: 'Personagem', title: c.name, sub: c.role || c.bio, image: c.portrait, color: c.color })),
      ...ps.map((p) => ({ table: 'places' as const, id: p.id, kind: p.kind || 'Local', title: p.name, sub: p.description, image: p.image, color: '#3f7a5c' })),
      ...es.map((e) => ({ table: 'entries' as const, id: e.id, kind: e.kind || 'Ficha', title: e.name, sub: e.description, image: e.image, color: '#6a4c86' })),
      ...ts.sort((a, b) => a.order - b.order).map((t) => ({ table: 'timeline' as const, id: t.id, kind: t.when || 'Acontecimento', title: t.title, sub: t.description, color: '#5a6fb0' })),
      ...rs.map((r) => ({ table: 'rules' as const, id: r.id, kind: CAT[r.category] ?? 'Regra', title: r.title, sub: r.description, color: '#7a55a8' })),
      ...ms.map((m) => ({ table: 'maps' as const, id: m.id, kind: 'Mapa', title: m.name, image: m.image, color: '#8a6a35' })),
      ...ls.map((l) => ({ table: 'languages' as const, id: l.id, kind: 'Língua', title: l.name, sub: l.speakers, color: '#a0503c' })),
    ]
    return out.map((r) => ({ ...r, title: r.title || 'Sem nome', key: `${r.table}:${r.id}` }))
  }, [bookId])
  const refMap = useMemo(() => new Map((refs ?? []).map((r) => [r.key, r])), [refs])

  if (!boards || !refs) return <p className="muted">Abrindo o quadro branco…</p>
  const cur = boards.find((b) => b.id === curId) ?? boards[0]
  const pick = (id: string) => { setCurId(id); setMenu(false); try { localStorage.setItem(KEY, id) } catch { /* */ } }
  const create = async () => {
    const b = await repos.whiteboards.create(ownerId, { bookId, name: boards.length ? `Quadro ${boards.length + 1}` : 'Ideias', items: [] })
    pick(b.id)
  }
  const remove = async () => {
    if (!cur || !window.confirm(`Excluir o quadro “${cur.name}” e tudo o que está nele? As fichas do Universo continuam salvas.`)) return
    setMenu(false)
    await repos.whiteboards.remove(cur.id)
  }

  if (!cur) return (
    <Empty title="Sua tela em branco" action={<Pill variant="primary" onClick={create}><IconPlus width={16} /> Criar o primeiro quadro</Pill>}>
      Junte ideias soltas, fichas do Universo e imagens com notas adesivas, formas e setas. Bom para mapas mentais e para planejar a trama.
    </Empty>
  )

  return (
    <Tela
      key={cur.id} board={cur} refs={refs} refMap={refMap} onOpenRef={onOpenRef}
      head={
        <div className="qb-quadros">
          <input
            key={cur.id} className="qb-nome display" defaultValue={cur.name} aria-label="Nome do quadro" maxLength={60}
            onBlur={(e) => { const v = e.target.value.trim(); if (!v) e.target.value = cur.name; else if (v !== cur.name) void repos.whiteboards.update(cur.id, { name: v }) }}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          />
          <button className="qb-b" aria-expanded={menu} onClick={() => setMenu((m) => !m)} title="Trocar de quadro">▾</button>
          {menu && (
            <div className="qb-menu qb-menu-topo">
              {boards.map((b) => <button key={b.id} className={b.id === cur.id ? 'on' : ''} onClick={() => pick(b.id)}><span>{b.name}</span><small>{b.items.length}</small></button>)}
              <button onClick={create}><IconPlus width={14} /> Novo quadro</button>
              <button className="perigo" onClick={remove}><IconTrash width={14} /> Excluir este quadro</button>
            </div>
          )}
        </div>
      }
    />
  )
}
