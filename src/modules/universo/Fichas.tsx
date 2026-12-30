import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { repos } from '../../lib/repository'
import type { Entry } from '../../lib/db'
import { ENTRY_KINDS, takeOpenItem } from '../../lib/mundo'
import { Empty, Field, Pill, Sheet, readImage } from '../../components/ui'
import { IconPlus } from '../../components/icons'

/** Objetos, criaturas, povos, divindades… tudo o que não é personagem nem local. */
export function Fichas({ bookId, ownerId }: { bookId: string; ownerId: string }) {
  const list = useLiveQuery(() => repos.entries.listByBook(bookId), [bookId])
  const [edit, setEdit] = useState<Entry | null>(null)
  const [kind, setKind] = useState('')
  useEffect(() => { const it = list && takeOpenItem(list); if (it) setEdit(it) }, [list])
  if (!list) return null
  const kinds = [...new Set(list.map((e) => e.kind))].sort((a, b) => a.localeCompare(b, 'pt'))
  const shown = kind && kinds.includes(kind) ? list.filter((e) => e.kind === kind) : list
  const add = async () => setEdit(await repos.entries.create(ownerId, { bookId, name: 'Nova ficha', kind: kind || 'Objeto', description: '', image: null }))
  const save = async () => {
    if (!edit) return
    await repos.entries.update(edit.id, { name: edit.name.trim() || 'Sem nome', kind: edit.kind, description: edit.description, image: edit.image, aliases: (edit.aliases ?? []).map((a) => a.trim()).filter(Boolean) })
    setEdit(null)
  }
  return (
    <>
      <div className="spread" style={{ marginBottom: 16 }}>
        <p className="muted" style={{ margin: 0 }}>Objetos, criaturas, povos, divindades, linhagens…</p>
        <Pill variant="primary" size="small" onClick={add}><IconPlus width={16} /> Ficha</Pill>
      </div>
      {kinds.length > 1 && <div className="row" style={{ marginBottom: 14 }}>{['', ...kinds].map((k) => <button key={k} className={`chip ${k === kind ? 'on' : ''}`} onClick={() => setKind(k)}>{k || 'Todas'}</button>)}</div>}
      {list.length === 0 ? <Empty title="Nenhuma ficha ainda" action={<Pill onClick={add}>Criar a primeira</Pill>} /> : (
        <div className="cards">
          {shown.map((p) => (
            <button key={p.id} className="card glass place-card" onClick={() => setEdit(p)}>
              <div className="place-img" style={p.image ? { backgroundImage: `url(${p.image})` } : undefined} />
              <h3>{p.name}</h3>
              <small className="faint">{p.kind}</small>
              <p>{p.description}</p>
            </button>
          ))}
        </div>
      )}
      <Sheet open={!!edit} onClose={() => setEdit(null)} title={edit?.kind || 'Ficha'}>
        {edit && (
          <>
            <label className="place-img big" style={edit.image ? { backgroundImage: `url(${edit.image})` } : undefined}>
              <input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) setEdit({ ...edit, image: await readImage(f, 1200) }) }} />
              <span className="pill small">Escolher imagem</span>
            </label>
            <Field label="Nome"><input className="input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label="Tipo"><select className="select" value={edit.kind} onChange={(e) => setEdit({ ...edit, kind: e.target.value })}>{[...new Set([edit.kind, ...ENTRY_KINDS])].map((k) => <option key={k}>{k}</option>)}</select></Field>
            <Field label="Também citado como"><input className="input" value={(edit.aliases ?? []).join(',')} placeholder="Outros nomes, separados por vírgulas" onChange={(e) => setEdit({ ...edit, aliases: e.target.value.split(',') })} /></Field>
            <Field label="Descrição"><textarea className="textarea" rows={7} value={edit.description ?? ''} onChange={(e) => setEdit({ ...edit, description: e.target.value })} /></Field>
            <div className="spread"><Pill variant="primary" onClick={save}>Salvar</Pill><Pill variant="danger" size="small" onClick={async () => { await repos.entries.remove(edit.id); setEdit(null) }}>Excluir</Pill></div>
          </>
        )}
      </Sheet>
    </>
  )
}
