import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { addAlias, ENTRY_KINDS, NEW_KINDS, openFicha, searchEnts, TYPE_LABEL, type Ent, type EntType, type Unknown } from '../../lib/mundo'
import { repos } from '../../lib/repository'
import type { Character } from '../../lib/db'
import { readImage } from '../../components/ui'
import { IconChevron, IconImage } from '../../components/icons'
import { EntDot } from './Mencoes'

export interface EntCount { here: number; chapters: number; total: number }

/** Opções para um nome que o texto cita e ainda não tem ficha. */
export function CriarFicha({ name, ents, onCreate, onAlias, onIgnore }: {
  name: string
  ents: Ent[]
  onCreate: (kind: string, name: string) => void
  onAlias: (e: Ent, name: string) => void
  onIgnore: (name: string) => void
}) {
  const [join, setJoin] = useState(false)
  return (
    <>
      <div className="wp-chips cf-kinds">{NEW_KINDS.map((k) => <button key={k} onClick={() => onCreate(k, name)}>{k}</button>)}</div>
      {join && (
        <select className="select cf-join" autoFocus defaultValue="" aria-label={`De quem é o nome ${name}`} onChange={(e) => { const x = ents.find((y) => y.id === e.target.value); if (x) onAlias(x, name) }}>
          <option value="" disabled>Escolha a ficha…</option>
          {[...ents].sort((a, b) => a.name.localeCompare(b.name, 'pt')).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
      )}
      <div className="cf-foot">
        {ents.length > 0 && !join && <button className="linkish" onClick={() => setJoin(true)}>É outro nome de alguém</button>}
        <button className="linkish" onClick={() => onIgnore(name)}>Não é um nome</button>
      </div>
    </>
  )
}

/** Aba Mundo: consulta e atualiza as fichas sem sair do capítulo. */
export function Mundo({ ents, counts, unknown, openId, setOpenId, onCreate, onIgnore, onShow }: {
  ents: Ent[]
  counts: Map<string, EntCount>
  unknown: Unknown[]
  openId: string | null
  setOpenId: (id: string | null) => void
  onCreate: (kind: string, name: string) => void
  onIgnore: (name: string) => void
  onShow: (name: Ent | Unknown) => void
}) {
  const [q, setQ] = useState('')
  const [asking, setAsking] = useState<string | null>(null)
  const ent = openId ? ents.find((e) => e.id === openId) : undefined
  if (ent) return <FichaRapida key={ent.id} ent={ent} count={counts.get(ent.id)} onBack={() => setOpenId(null)} onShow={() => onShow(ent)} />

  const row = (e: Ent) => (
    <li key={e.id}><button className="mu-row" onClick={() => setOpenId(e.id)}>
      <EntDot ent={e} /><span><b>{e.name}</b><small>{e.sub || TYPE_LABEL[e.type]}</small></span>
      {counts.get(e.id)?.here ? <em title="Citações neste capítulo">{counts.get(e.id)!.here}×</em> : null}
    </button></li>
  )
  const here = ents.filter((e) => counts.get(e.id)?.here).sort((a, b) => counts.get(b.id)!.here - counts.get(a.id)!.here)
  const found = q.trim() ? searchEnts(ents, q) : []
  return (
    <div className="mundo">
      <input className="input mu-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Procurar no seu mundo…" aria-label="Procurar no seu mundo" />
      {q.trim() ? (
        found.length ? <ul className="plain mu-list">{found.slice(0, 30).map(row)}</ul> : (
          <>
            <p className="muted wp-small">Nada com “{q.trim()}”. Criar a ficha?</p>
            <div className="wp-chips cf-kinds">{NEW_KINDS.map((k) => <button key={k} onClick={() => { onCreate(k, q.trim()); setQ('') }}>{k}</button>)}</div>
          </>
        )
      ) : (
        <>
          <small className="eyebrow">Citados neste capítulo</small>
          {here.length ? <ul className="plain mu-list">{here.map(row)}</ul> : <p className="muted wp-small">Ninguém do seu mundo apareceu aqui ainda. Escreva um nome ou use @ para citar.</p>}
          {unknown.length > 0 && (
            <>
              <small className="eyebrow mu-sec">Citados sem ficha</small>
              <ul className="plain mu-list">{unknown.map((u) => (
                <li key={u.name} className={asking === u.name ? 'mu-ask' : ''}>
                  <span className="mu-new">
                    <button className="linkish mu-name" title="Mostrar no texto" onClick={() => onShow(u)}>{u.name}</button>
                    <button className="wp-btn ghost" aria-expanded={asking === u.name} onClick={() => setAsking(asking === u.name ? null : u.name)}>Criar ficha</button>
                  </span>
                  {asking === u.name && <CriarFicha name={u.name} ents={ents} onCreate={onCreate} onAlias={(e, n) => { void addAlias(e, n); setAsking(null) }} onIgnore={onIgnore} />}
                </li>
              ))}</ul>
            </>
          )}
        </>
      )}
    </div>
  )
}

/** Campos da ficha completa que também aparecem no cartão sobre o texto. */
type Extra = Partial<Pick<Character, 'group' | 'quote' | 'physical' | 'personality' | 'arc'>>
const LONG = [['quote', 'Frase marcante'], ['physical', 'Descrição física'], ['personality', 'Personalidade'], ['arc', 'Arco da personagem']] as const

interface Draft { name: string; sub: string; text: string; aliases: string }
const PEEK = [['idade', 'Idade'], ['especie', 'Espécie'], ['olhos', 'Olhos'], ['cabelo', 'Cabelo'], ['pele', 'Pele'], ['origem', 'Origem']] as const

/** Ficha ao lado do texto, já editável; salva sozinha. */
export function FichaRapida({ ent, count, onBack, onShow, voltar = 'Mundo', completa = false }: { ent: Ent; count?: EntCount; onBack: () => void; onShow?: () => void; voltar?: string; completa?: boolean }) {
  const isChar = ent.type === 'personagem'
  const [d, setD] = useState<Draft>({ name: ent.name, sub: ent.sub, text: isChar ? ent.char?.bio ?? '' : ent.text, aliases: ent.aliases.join(', ') })
  const [attrs, setAttrs] = useState<Record<string, string>>({})
  const [extra, setExtra] = useState<Extra>({})
  const [saved, setSaved] = useState(true)
  const timer = useRef<number | undefined>(undefined)
  const pending = useRef<(() => Promise<void>) | null>(null)
  const flush = () => {
    window.clearTimeout(timer.current)
    const go = pending.current
    pending.current = null
    if (go) void go().then(() => setSaved(true))
  }
  useEffect(() => {
    window.addEventListener('pagehide', flush)
    return () => { window.removeEventListener('pagehide', flush); flush() }
  }, [])
  const touched = useRef<{ d: Partial<Draft>; attrs: Record<string, string>; extra: Extra }>({ d: {}, attrs: {}, extra: {} })
  const queue = (patch: Partial<Draft>, at: Record<string, string> = {}, ex: Extra = {}) => {
    Object.assign(touched.current.d, patch); Object.assign(touched.current.attrs, at); Object.assign(touched.current.extra, ex)
    setD((x) => ({ ...x, ...patch })); setAttrs((x) => ({ ...x, ...at })); setExtra((x) => ({ ...x, ...ex })); setSaved(false)
    // só grava os campos mexidos aqui, para não desfazer uma mudança feita na ficha completa
    pending.current = () => {
      const t = touched.current
      touched.current = { d: {}, attrs: {}, extra: {} }
      return save(ent.type, ent.id, t.d, t.attrs, t.extra)
    }
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(flush, 500)
  }
  const setImage = async (f?: File) => {
    if (!f) return
    const img = await readImage(f, 900)
    if (isChar) await repos.characters.update(ent.id, { portrait: img })
    else if (ent.type === 'local') await repos.places.update(ent.id, { image: img })
    else await repos.entries.update(ent.id, { image: img })
  }
  const rels = useLiveQuery(async () => {
    if (!isChar || !ent.char) return []
    const [rs, cs] = await Promise.all([repos.relations.listByBook(ent.char.bookId), repos.characters.listByBook(ent.char.bookId)])
    return rs.filter((r) => r.fromId === ent.id || r.toId === ent.id)
      .map((r) => ({ id: r.id, label: r.note || r.kind, other: cs.find((c) => c.id === (r.fromId === ent.id ? r.toId : r.fromId))?.name }))
      .filter((r) => r.other)
  }, [ent.id]) ?? []

  return (
    <div className="mundo fr">
      <div className="spread">
        <button className="linkish fr-back" onClick={onBack}><IconChevron width={13} style={{ transform: 'rotate(180deg)' }} /> {voltar}</button>
        <small className="faint" aria-live="polite">{saved ? 'Salvo' : 'Salvando…'}</small>
      </div>
      <div className="fr-head">
        <label className="fr-img" title="Escolher imagem"><EntDot ent={ent} size="big" /><i className="fr-cam"><IconImage width={12} /></i>
          <input type="file" accept="image/*" hidden onChange={(e) => { void setImage(e.target.files?.[0]); e.target.value = '' }} /></label>
        <span>
          <small className="eyebrow">{TYPE_LABEL[ent.type]}</small>
          <input className="fr-name serif" value={d.name} aria-label="Nome" onChange={(e) => queue({ name: e.target.value })} />
        </span>
      </div>
      {onShow && <button className="linkish" onClick={onShow} disabled={!count?.here}>
        {count?.total ? `${count.here}× neste capítulo · em ${count.chapters} ${count.chapters === 1 ? 'capítulo' : 'capítulos'}` : 'Ainda não citado no texto'}
      </button>}
      <label className="fr-f"><span>{isChar ? 'Papel' : 'Tipo'}</span>
        {ent.type === 'ficha'
          ? <select className="select" value={d.sub} onChange={(e) => queue({ sub: e.target.value })}>{[...new Set([d.sub, ...ENTRY_KINDS])].filter(Boolean).map((k) => <option key={k}>{k}</option>)}</select>
          : <input className="input" value={d.sub} placeholder={isChar ? 'Protagonista, mentora…' : 'Reino, cidade, floresta…'} onChange={(e) => queue({ sub: e.target.value })} />}
      </label>
      {isChar && (
        <div className="fr-attrs">{PEEK.map(([k, label]) => (
          <label key={k} className="fr-f"><span>{label}</span><input className="input" value={attrs[k] ?? ent.char?.attrs?.[k] ?? ''} onChange={(e) => queue({}, { [k]: e.target.value })} /></label>
        ))}</div>
      )}
      {isChar && completa && <label className="fr-f"><span>Grupo ou subdivisão</span><input className="input" value={extra.group ?? ent.char?.group ?? ''} placeholder="Casa, ordem, povo…" onChange={(e) => queue({}, {}, { group: e.target.value })} /></label>}
      <label className="fr-f"><span>{isChar ? 'Biografia' : 'Descrição'}</span>
        <textarea className="textarea" rows={completa ? 4 : 7} value={d.text} placeholder="Escreva aqui; salva sozinho." onChange={(e) => queue({ text: e.target.value })} /></label>
      {isChar && completa && LONG.map(([k, label]) => (
        <label key={k} className="fr-f"><span>{label}</span><textarea className="textarea" rows={2} value={extra[k] ?? ent.char?.[k] ?? ''} onChange={(e) => queue({}, {}, { [k]: e.target.value })} /></label>
      ))}
      <label className="fr-f"><span>Também citado como</span>
        <input className="input" value={d.aliases} placeholder="Separe por vírgulas" onChange={(e) => queue({ aliases: e.target.value })} /></label>
      {rels.length > 0 && <p className="wp-small fr-rels">{rels.map((r) => <span key={r.id}><b>{r.other}</b> {r.label}</span>)}</p>}
      <button className="wp-btn" onClick={() => { flush(); openFicha(ent.type, ent.id) }}>Abrir ficha completa</button>
    </div>
  )
}

async function save(type: EntType, id: string, d: Partial<Draft>, attrs: Record<string, string>, extra: Extra = {}) {
  const name = d.name === undefined ? {} : d.name.trim() ? { name: d.name.trim() } : {}
  const aliases = d.aliases === undefined ? {} : { aliases: d.aliases.split(',').map((a) => a.trim()).filter(Boolean) }
  if (type === 'personagem') {
    const cur = await repos.characters.table.get(id)
    await repos.characters.update(id, {
      ...name, ...aliases, ...extra,
      ...(d.sub === undefined ? {} : { role: d.sub }), ...(d.text === undefined ? {} : { bio: d.text }),
      ...(Object.keys(attrs).length ? { attrs: { ...(cur?.attrs ?? {}), ...attrs } } : {}),
    })
    return
  }
  const patch = { ...name, ...aliases, ...(d.sub === undefined ? {} : { kind: d.sub }), ...(d.text === undefined ? {} : { description: d.text }) }
  if (type === 'local') await repos.places.update(id, patch)
  else await repos.entries.update(id, patch)
}

