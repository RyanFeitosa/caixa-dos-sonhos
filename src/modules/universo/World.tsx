import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { takeOpenItem } from '../../lib/mundo'
import { repos } from '../../lib/repository'
import type { Place, WorldRule } from '../../lib/db'
import { Empty, Field, Pill, Sheet, readImage } from '../../components/ui'
import { IconPlus, IconTrash } from '../../components/icons'

type P = { bookId: string; ownerId: string }

export function Places({ bookId, ownerId, openId, onOpened }: P & { openId?: string | null; onOpened?: () => void }) {
  const list = useLiveQuery(() => repos.places.listByBook(bookId), [bookId])
  const [edit, setEdit] = useState<Place | null>(null)
  // vindo do mapa interativo ("Abrir ficha")
  useEffect(() => {
    const p = openId && list?.find((x) => x.id === openId)
    if (p) { setEdit(p); onOpened?.() }
  }, [openId, list, onOpened])
  // vindo do Manuscrito ("Abrir ficha")
  useEffect(() => { const it = list && takeOpenItem(list); if (it) setEdit(it) }, [list])
  if (!list) return null
  const add = async () => setEdit(await repos.places.create(ownerId, { bookId, name: 'Novo local', kind: '', description: '', image: null }))
  const save = async () => {
    if (!edit) return
    await repos.places.update(edit.id, { name: edit.name.trim() || 'Sem nome', kind: edit.kind, description: edit.description, image: edit.image, aliases: (edit.aliases ?? []).map((a) => a.trim()).filter(Boolean) })
    setEdit(null)
  }
  return (
    <>
      <div className="spread" style={{ marginBottom: 16 }}>
        <p className="muted" style={{ margin: 0 }}>Reinos, cidades, florestas, templos…</p>
        <Pill variant="primary" size="small" onClick={add}><IconPlus width={16} /> Local</Pill>
      </div>
      {list.length === 0 ? <Empty title="Nenhum lugar ainda" action={<Pill onClick={add}>Criar o primeiro lugar</Pill>} /> : (
        <div className="cards">
          {list.map((p) => (
            <button key={p.id} className="card glass place-card" onClick={() => setEdit(p)}>
              <div className="place-img" style={p.image ? { backgroundImage: `url(${p.image})` } : undefined} />
              <h3>{p.name}</h3>
              <small className="faint">{p.kind || 'Local'}</small>
              <p>{p.description}</p>
            </button>
          ))}
        </div>
      )}
      <Sheet open={!!edit} onClose={() => setEdit(null)} title="Local">
        {edit && (
          <>
            <label className="place-img big" style={edit.image ? { backgroundImage: `url(${edit.image})` } : undefined}>
              <input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) setEdit({ ...edit, image: await readImage(f, 1200) }) }} />
              <span className="pill small">Escolher imagem</span>
            </label>
            <Field label="Nome"><input className="input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label="Tipo"><input className="input" value={edit.kind ?? ''} onChange={(e) => setEdit({ ...edit, kind: e.target.value })} placeholder="Reino, cidade, floresta…" /></Field>
            <Field label="Também citado como"><input className="input" value={(edit.aliases ?? []).join(',')} onChange={(e) => setEdit({ ...edit, aliases: e.target.value.split(',') })} placeholder="Outros nomes, separados por vírgulas" /></Field>
            <Field label="Descrição"><textarea className="textarea" rows={7} value={edit.description ?? ''} onChange={(e) => setEdit({ ...edit, description: e.target.value })} /></Field>
            <div className="spread"><Pill variant="primary" onClick={save}>Salvar</Pill><Pill variant="danger" size="small" onClick={async () => { await repos.places.remove(edit.id); setEdit(null) }}>Excluir</Pill></div>
          </>
        )}
      </Sheet>
    </>
  )
}

const CATS: { id: WorldRule['category']; label: string; hint: string }[] = [
  { id: 'epoca', label: 'Época', hint: 'Era, tecnologia, costumes, vestimentas' },
  { id: 'social', label: 'Sociedade', hint: 'Classes, famílias, tradições, religião' },
  { id: 'politica', label: 'Política', hint: 'Reinos, leis, alianças, guerras' },
  { id: 'magia', label: 'Magia', hint: 'De onde vem, quem usa, o preço, os limites' },
]

export function Rules({ bookId, ownerId }: P) {
  const list = useLiveQuery(() => repos.rules.listByBook(bookId), [bookId])
  const [draft, setDraft] = useState<Record<string, string>>({})
  if (!list) return null
  const add = async (cat: WorldRule['category']) => {
    const t = (draft[cat] ?? '').trim()
    if (!t) return
    await repos.rules.create(ownerId, { bookId, category: cat, title: t, description: '' })
    setDraft({ ...draft, [cat]: '' })
  }
  return (
    <div className="rules">
      {CATS.map((c) => (
        <section key={c.id} className="panel glass">
          <h3>{c.label}</h3>
          <p className="faint" style={{ marginTop: -6 }}>{c.hint}</p>
          <ul className="plain">
            {list.filter((r) => r.category === c.id).map((r) => (
              <li key={r.id} className="rule">
                <input className="input" defaultValue={r.title} onBlur={(e) => e.target.value !== r.title && repos.rules.update(r.id, { title: e.target.value })} aria-label="Regra" />
                <textarea className="textarea" rows={2} defaultValue={r.description} placeholder="Detalhes…" onBlur={(e) => e.target.value !== r.description && repos.rules.update(r.id, { description: e.target.value })} />
                <button className="pill small icon ghost" onClick={() => repos.rules.remove(r.id)} aria-label="Excluir regra"><IconTrash width={14} /></button>
              </li>
            ))}
          </ul>
          <form className="row" onSubmit={(e) => { e.preventDefault(); void add(c.id) }}>
            <input className="input" style={{ flex: 1 }} value={draft[c.id] ?? ''} onChange={(e) => setDraft({ ...draft, [c.id]: e.target.value })} placeholder="Nova regra…" />
            <Pill size="small" type="submit" className="icon" aria-label="Adicionar"><IconPlus width={16} /></Pill>
          </form>
        </section>
      ))}
    </div>
  )
}
