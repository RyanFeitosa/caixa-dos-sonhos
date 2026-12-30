import { useMemo, useState } from 'react'
import type { Character } from '../../lib/db'
import { Empty, Pill } from '../../components/ui'
import { IconPlus } from '../../components/icons'
import type { Citation } from './citations'

export type Sort = 'ordem' | 'nome' | 'mais' | 'menos' | 'recentes'
export const NO_GROUP = 'Sem grupo'
export const UNCITED = '§nao-citadas'

interface Props {
  list: Character[]
  cites: Map<string, Citation>
  chapters: number
  filter: string
  setFilter: (f: string) => void
  onOpen: (id: string) => void
  onAdd: () => void
}

/** Grade de cards com retrato, agrupada por subdivisão, com busca, ordem e citações no manuscrito. */
export function Enciclopedia({ list, cites, chapters, filter, setFilter, onOpen, onAdd }: Props) {
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<Sort>(() => (localStorage.getItem('cds:enc-sort') as Sort) || 'ordem')
  const [mode, setMode] = useState<'grade' | 'lista'>(() => (localStorage.getItem('cds:enc-modo') as 'grade' | 'lista') || 'grade')
  const [closed, setClosed] = useState<Set<string>>(new Set())
  const pickSort = (s: Sort) => { setSort(s); try { localStorage.setItem('cds:enc-sort', s) } catch { /* */ } }
  const pickMode = (m: 'grade' | 'lista') => { setMode(m); try { localStorage.setItem('cds:enc-modo', m) } catch { /* */ } }

  const groups = useMemo(() => {
    const term = q.trim().toLowerCase()
    let xs = list.filter((c) => !term || [c.name, c.role, c.group, ...(c.aliases ?? [])].some((s) => s?.toLowerCase().includes(term)))
    if (filter === UNCITED) xs = xs.filter((c) => !cites.get(c.id)?.chapters)
    else if (filter) xs = xs.filter((c) => (c.group || NO_GROUP) === filter)
    const n = (c: Character) => cites.get(c.id)?.total ?? 0
    xs.sort((a, b) =>
      sort === 'nome' ? a.name.localeCompare(b.name, 'pt')
        : sort === 'mais' ? n(b) - n(a)
          : sort === 'menos' ? n(a) - n(b)
            : sort === 'recentes' ? b.updatedAt - a.updatedAt
              : (a.order ?? a.createdAt) - (b.order ?? b.createdAt))
    const m = new Map<string, Character[]>()
    for (const c of xs) { const g = c.group || NO_GROUP; m.set(g, [...(m.get(g) ?? []), c]) }
    return [...m.entries()].sort((a, b) => (a[0] === NO_GROUP ? 1 : b[0] === NO_GROUP ? -1 : a[0].localeCompare(b[0], 'pt')))
  }, [list, q, sort, filter, cites])

  const total = groups.reduce((s, [, xs]) => s + xs.length, 0)
  const allClosed = groups.length > 0 && groups.every(([g]) => closed.has(g))

  return (
    <div className="enc">
      <div className="enc-bar">
        <input className="input enc-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nome, apelido, grupo…" aria-label="Buscar personagens" />
        <select className="select" value={sort} onChange={(e) => pickSort(e.target.value as Sort)} aria-label="Ordenar">
          <option value="ordem">A sua ordem</option><option value="nome">Nome (A–Z)</option><option value="mais">Mais citadas</option><option value="menos">Menos citadas</option><option value="recentes">Mexidas por último</option>
        </select>
        <div className="seg" role="radiogroup" aria-label="Modo de ver">
          <button role="radio" aria-checked={mode === 'grade'} className={mode === 'grade' ? 'on' : ''} onClick={() => pickMode('grade')}>Grade</button>
          <button role="radio" aria-checked={mode === 'lista'} className={mode === 'lista' ? 'on' : ''} onClick={() => pickMode('lista')}>Lista</button>
        </div>
        <button className="chip" onClick={() => setClosed(allClosed ? new Set() : new Set(groups.map(([g]) => g)))}>{allClosed ? 'Abrir tudo' : 'Recolher tudo'}</button>
        <Pill variant="primary" size="small" onClick={onAdd}><IconPlus width={16} /> Personagem</Pill>
      </div>
      {filter && <p className="enc-filter">Mostrando: <b>{filter === UNCITED ? 'fichas que não aparecem em nenhum capítulo' : filter}</b> <button className="chip" onClick={() => setFilter('')}>Mostrar todas</button></p>}

      {list.length === 0 ? <Empty title="Seu elenco está vazio" action={<Pill onClick={onAdd}>Criar a primeira ficha</Pill>}>Cada ficha vira um card com retrato, e o app conta em quantos capítulos ela aparece.</Empty>
        : total === 0 ? <Empty title="Nada encontrado">Tente outro nome ou limpe o filtro.</Empty>
          : groups.map(([g, xs]) => (
            <section key={g} className="enc-group">
              {!(groups.length === 1 && g === NO_GROUP) && <button className="enc-group-head" onClick={() => setClosed((s) => { const n = new Set(s); if (n.has(g)) n.delete(g); else n.add(g); return n })} aria-expanded={!closed.has(g)}>
                <span className="display">{g}</span><small>{xs.length}</small><i>{closed.has(g) ? '+' : '−'}</i>
              </button>}
              {!closed.has(g) && (
                <div className={mode === 'grade' ? 'enc-grid' : 'enc-list'}>
                  {xs.map((c) => {
                    const ct = cites.get(c.id)
                    return (
                      <button key={c.id} className="enc-card" onClick={() => onOpen(c.id)}>
                        <div className="enc-portrait" style={{ background: c.portrait ? undefined : `linear-gradient(160deg, ${c.color ?? '#9b1c24'}, #0009)` }}>
                          {c.portrait ? <img src={c.portrait} alt="" loading="lazy" /> : <span className="display">{c.name.slice(0, 1)}</span>}
                        </div>
                        <div className="enc-info">
                          <b className="display">{c.name}</b>
                          <small>{c.role || c.attrs?.especie || 'Sem papel definido'}</small>
                          {chapters > 0 && (
                            <span className="enc-badge" title={`Citada em ${ct?.chapters ?? 0} de ${chapters} capítulos`}>
                              <i style={{ width: `${((ct?.chapters ?? 0) / chapters) * 100}%` }} />
                              <em>{ct?.chapters ?? 0}/{chapters}</em>
                            </span>
                          )}
                        </div>
                      </button>
                    )
                  })}
                </div>
              )}
            </section>
          ))}
    </div>
  )
}

/** "O mundo em um olhar": números do universo e quem ainda não entrou na história. */
export function Glance({ list, cites, chapters, counts, onShowUncited, onOpen }: {
  list: Character[]; cites: Map<string, Citation>; chapters: number; counts: { label: string; n: number }[]; onShowUncited: () => void; onOpen: (id: string) => void
}) {
  const uncited = list.filter((c) => !cites.get(c.id)?.chapters)
  const top = [...list].sort((a, b) => (cites.get(b.id)?.total ?? 0) - (cites.get(a.id)?.total ?? 0)).filter((c) => cites.get(c.id)?.total).slice(0, 3)
  return (
    <aside className="glance glass">
      <p className="eyebrow">O mundo em um olhar</p>
      <div className="glance-nums">{counts.map((c) => <div key={c.label}><b className="display">{c.n}</b><small>{c.label}</small></div>)}</div>
      {chapters > 0 && uncited.length > 0 && (
        <div className="glance-box">
          <p><b>{uncited.length} {uncited.length === 1 ? 'ficha não aparece' : 'fichas não aparecem'}</b> em nenhum capítulo.</p>
          <div className="glance-chips">{uncited.slice(0, 8).map((c) => <button key={c.id} className="chip" onClick={() => onOpen(c.id)}>{c.name}</button>)}{uncited.length > 8 && <span className="faint">+{uncited.length - 8}</span>}</div>
          <button className="chip on" onClick={onShowUncited}>Mostrar só estas</button>
        </div>
      )}
      {top.map((c, i) => {
        const ct = cites.get(c.id)!
        return (
          <button key={c.id} className="glance-top" onClick={() => onOpen(c.id)}>
            <span className="glance-av" style={{ background: c.portrait ? `center/cover url(${c.portrait})` : c.color }} />
            <span>{i === 0 ? <><b>{c.name}</b> é quem mais aparece: </> : <b>{c.name}</b>} em {ct.chapters} de {chapters} capítulos ({ct.total} {ct.total === 1 ? 'vez' : 'vezes'})</span>
          </button>
        )
      })}
      {chapters === 0 && <p className="muted">Quando você escrever capítulos, aqui aparece quem está em cada um.</p>}
    </aside>
  )
}
