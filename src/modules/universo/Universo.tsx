import { motion } from 'framer-motion'
import { useLiveQuery } from 'dexie-react-hooks'
import { lazy, Suspense, useEffect, useState } from 'react'
import { useWorkspace } from '../../auth/session'
import { repos } from '../../lib/repository'
import type { Character } from '../../lib/db'
import { Empty, Field, ModuleHead, Pill, Sheet, Tabs, readImage, useToast } from '../../components/ui'
import { IconPlus } from '../../components/icons'
import { RelationsGraph } from './RelationsGraph'
import { Places, Rules, Timeline } from './World'
import { Maps } from './Maps'
const Cartografia = lazy(() => import('../mapas/Mapas'))

type Tab = 'personagens' | 'relacoes' | 'locais' | 'tempo' | 'mapas' | 'regras'

const FIELDS: { k: keyof Character; label: string; rows: number }[] = [
  { k: 'bio', label: 'Biografia', rows: 5 },
  { k: 'desires', label: 'Desejos', rows: 3 },
  { k: 'fears', label: 'Medos', rows: 3 },
  { k: 'traumas', label: 'Traumas', rows: 3 },
  { k: 'lore', label: 'Lore individual (origem, linhagem, poderes, segredos)', rows: 5 },
]

const ATTRS = [
  { k: 'idade', label: 'Idade', ph: '17 anos' }, { k: 'especie', label: 'Espécie / raça', ph: 'Humana, élfica…' },
  { k: 'pronome', label: 'Ele ou ela', ph: 'ela' }, { k: 'olhos', label: 'Olhos', ph: 'vermelhos' },
  { k: 'cabelo', label: 'Cabelo', ph: 'negro, cacheado' }, { k: 'pele', label: 'Pele', ph: 'negra' },
]

function Characters({ bookId, ownerId }: { bookId: string; ownerId: string }) {
  const toast = useToast()
  const list = useLiveQuery(() => repos.characters.listByBook(bookId), [bookId])
  const [edit, setEdit] = useState<Character | null>(null)
  // vindo do Manuscrito ("Abrir ficha"): abre direto a personagem
  useEffect(() => {
    if (!list) return
    let id: string | null = null
    try { id = sessionStorage.getItem('cds:abrir-ficha'); sessionStorage.removeItem('cds:abrir-ficha') } catch { /* */ }
    const c = id ? list.find((x) => x.id === id) : null
    if (c) setEdit(c)
  }, [list])
  if (!list) return null

  const add = async () => {
    const c = await repos.characters.create(ownerId, { bookId, name: 'Nova personagem', role: '', color: '#9b1c24', gx: 0.3 + Math.random() * 0.4, gy: 0.3 + Math.random() * 0.4 })
    setEdit(c)
  }
  const save = async () => {
    if (!edit) return
    const { id, name, role, portrait, bio, traumas, desires, fears, lore, color, aliases, attrs } = edit
    await repos.characters.update(id, { name: name.trim() || 'Sem nome', role, portrait, bio, traumas, desires, fears, lore, color, aliases: (aliases ?? []).map((a) => a.trim()).filter(Boolean), attrs })
    setEdit(null)
  }
  const remove = async () => { if (edit) { await repos.characters.remove(edit.id); toast(`${edit.name} saiu do elenco.`); setEdit(null) } }

  return (
    <>
      <div className="spread" style={{ marginBottom: 16 }}>
        <p className="muted" style={{ margin: 0 }}>{list.length} personagem(ns)</p>
        <Pill variant="primary" size="small" onClick={add}><IconPlus width={16} /> Personagem</Pill>
      </div>
      {list.length === 0 ? <Empty title="Seu elenco está vazio" action={<Pill onClick={add}>Criar a primeira ficha</Pill>} /> : (
        <div className="cards">
          {list.map((c, i) => (
            <motion.button key={c.id} className="card glass char-card" onClick={() => setEdit(c)} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
              <div className="portrait" style={{ background: c.portrait ? undefined : `linear-gradient(135deg, ${c.color ?? '#9b1c24'}, #0008)` }}>
                {c.portrait ? <img src={c.portrait} alt="" /> : <span className="display">{c.name.slice(0, 1)}</span>}
              </div>
              <h3>{c.name}</h3>
              <small className="faint">{c.role || 'Sem papel definido'}</small>
              <p>{c.bio || c.desires || 'Ficha em branco: toque para preencher.'}</p>
            </motion.button>
          ))}
        </div>
      )}
      <Sheet open={!!edit} onClose={() => setEdit(null)} title="Ficha da personagem">
        {edit && (
          <>
            <div className="row" style={{ alignItems: 'flex-start' }}>
              <label className="portrait big" style={{ cursor: 'pointer', background: edit.portrait ? undefined : `linear-gradient(135deg, ${edit.color ?? '#9b1c24'}, #0008)` }}>
                {edit.portrait ? <img src={edit.portrait} alt="Retrato" /> : <span className="display">{edit.name.slice(0, 1)}</span>}
                <input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) setEdit({ ...edit, portrait: await readImage(f, 600) }) }} />
                <small>Trocar retrato</small>
              </label>
              <div style={{ flex: 1, display: 'grid', gap: 10 }}>
                <Field label="Nome"><input className="input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
                <Field label="Papel na história"><input className="input" value={edit.role ?? ''} onChange={(e) => setEdit({ ...edit, role: e.target.value })} placeholder="Protagonista, mentora, antagonista…" /></Field>
                <label className="row"><input type="color" value={edit.color ?? '#9b1c24'} onChange={(e) => setEdit({ ...edit, color: e.target.value })} /><span className="muted">Cor no diagrama</span></label>
              </div>
            </div>
            <Field label="Apelidos e outros nomes (separe por vírgula)"><input className="input" value={(edit.aliases ?? []).join(', ')} onChange={(e) => setEdit({ ...edit, aliases: e.target.value.split(',') })} placeholder="Ely, a Herdeira…" /></Field>
            <div className="grid-3">
              {ATTRS.map((a) => (
                <Field key={a.k} label={a.label}><input className="input" value={edit.attrs?.[a.k] ?? ''} placeholder={a.ph} onChange={(e) => setEdit({ ...edit, attrs: { ...(edit.attrs ?? {}), [a.k]: e.target.value } })} /></Field>
              ))}
            </div>
            <small className="faint" style={{ marginTop: -4 }}>O Guardião usa idade, olhos, cabelo e pele para avisar quando o texto contradiz a ficha.</small>
            {FIELDS.map((f) => (
              <Field key={f.k} label={f.label}>
                <textarea className="textarea" rows={f.rows} value={(edit[f.k] as string) ?? ''} onChange={(e) => setEdit({ ...edit, [f.k]: e.target.value })} />
              </Field>
            ))}
            <div className="spread"><Pill variant="primary" onClick={save}>Salvar ficha</Pill><Pill variant="danger" size="small" onClick={remove}>Excluir</Pill></div>
          </>
        )}
      </Sheet>
    </>
  )
}

export default function Universo() {
  const { book, ownerId } = useWorkspace()
  const [tab, setTab] = useState<Tab>('personagens')
  if (!book) return null
  return (
    <>
      <ModuleHead title="Universo" sub="A base viva da sua história: quem vive nela, onde e sob quais leis." />
      <div style={{ marginBottom: 22 }}>
        <Tabs id="uni" value={tab} onChange={setTab} items={[
          { id: 'personagens', label: 'Personagens' }, { id: 'relacoes', label: 'Relações' }, { id: 'locais', label: 'Locais' },
          { id: 'tempo', label: 'Linha do tempo' }, { id: 'mapas', label: 'Mapas' }, { id: 'regras', label: 'Época e regras' },
        ]} />
      </div>
      <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
        {tab === 'personagens' && <Characters bookId={book.id} ownerId={ownerId} />}
        {tab === 'relacoes' && <RelationsGraph bookId={book.id} ownerId={ownerId} />}
        {tab === 'locais' && <Places bookId={book.id} ownerId={ownerId} />}
        {tab === 'tempo' && <Timeline bookId={book.id} ownerId={ownerId} />}
        {tab === 'mapas' && <MapsTab bookId={book.id} ownerId={ownerId} />}
        {tab === 'regras' && <Rules bookId={book.id} ownerId={ownerId} />}
      </motion.div>
    </>
  )
}

/** Aba Mapas: a Cartografia (pincéis) e, ao lado, os mapas enviados como imagem com marcos. */
function MapsTab({ bookId, ownerId }: { bookId: string; ownerId: string }) {
  const [sub, setSub] = useState<'desenhar' | 'imagens'>(() => (localStorage.getItem('cds:mapas-sub') as 'desenhar' | 'imagens') || 'desenhar')
  const pick = (v: 'desenhar' | 'imagens') => { setSub(v); try { localStorage.setItem('cds:mapas-sub', v) } catch { /* */ } }
  return (
    <div className="maps-tab">
      <div className="maps-sub">
        <Tabs id="uni-mapas" value={sub} onChange={pick} items={[{ id: 'desenhar', label: 'Cartografia (pincéis)' }, { id: 'imagens', label: 'Imagens e marcos' }]} />
      </div>
      {sub === 'desenhar'
        ? <Suspense fallback={<p className="muted">Abrindo a Cartografia…</p>}><Cartografia embedded /></Suspense>
        : <Maps bookId={bookId} ownerId={ownerId} />}
    </div>
  )
}
