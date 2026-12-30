import { motion } from 'framer-motion'
import { useLiveQuery } from 'dexie-react-hooks'
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { useWorkspace } from '../../auth/session'
import { repos } from '../../lib/repository'
import { Empty, ModuleHead, Tabs } from '../../components/ui'
import { Fichas } from './Fichas'
import { Places, Rules } from './World'
import { Quadro } from './Quadro'
import { Ficha } from './Ficha'
import { Enciclopedia, Glance, NO_GROUP, UNCITED } from './Enciclopedia'
import { chapterTexts, citations } from './citations'
const Cartografia = lazy(() => import('../mapas/Mapas'))
const Interativo = lazy(() => import('../mapas/Interativo'))
const LinhasDoTempo = lazy(() => import('./tempo/LinhasDoTempo'))
const Linguas = lazy(() => import('./lingua/Linguas').then((m) => ({ default: m.Linguas })))

type Tab = 'personagens' | 'grupos' | 'locais' | 'fichas' | 'linguas' | 'relacoes' | 'ideias' | 'arvores' | 'tempo' | 'mapas' | 'regras'
const Arvores = lazy(() => import('./arvores/Arvores'))
const Linguas = lazy(() => import('./lingua/Linguas').then((m) => ({ default: m.Linguas })))

const QuadroBranco = lazy(() => import('./branco/QuadroBranco'))
const Linguas = lazy(() => import('./lingua/Linguas').then((m) => ({ default: m.Linguas })))

const TAB_KEY = 'cds:uni-aba'

export default function Universo() {
  const { book, ownerId, setActiveChapterId } = useWorkspace()
  const bookId = book?.id ?? ''
  const [tab, setTabRaw] = useState<Tab>(() => (localStorage.getItem(TAB_KEY) as Tab) || 'personagens')
  const [ficha, setFicha] = useState<string | null>(null)
  const [filter, setFilter] = useState('')
  const [placeId, setPlaceId] = useState<string | null>(null)
  const setTab = (t: Tab) => { setTabRaw(t); setFicha(null); try { localStorage.setItem(TAB_KEY, t) } catch { /* */ } }

  const chars = useLiveQuery(() => repos.characters.listByBook(bookId), [bookId])
  const chapters = useLiveQuery(() => repos.chapters.listByBook(bookId), [bookId])
  const nPlaces = useLiveQuery(() => repos.places.listByBook(bookId).then((x) => x.length), [bookId])
  const nEntries = useLiveQuery(() => repos.entries.listByBook(bookId).then((x) => x.length), [bookId])
  const nLangs = useLiveQuery(() => repos.languages.listByBook(bookId).then((x) => x.length), [bookId])
  const rels = useLiveQuery(() => repos.relations.listByBook(bookId), [bookId])
  const nEvents = useLiveQuery(() => repos.timeline.listByBook(bookId).then((x) => x.length), [bookId])
  const nWb = useLiveQuery(() => repos.whiteboards.listByBook(bookId).then((x) => x.length), [bookId])
  const nMaps = useLiveQuery(() => repos.maps.listByBook(bookId).then((x) => x.length), [bookId])
  const nTrees = useLiveQuery(() => repos.trees.listByBook(bookId).then((x) => x.length), [bookId])
  const nRules = useLiveQuery(() => repos.rules.listByBook(bookId).then((x) => x.length), [bookId])

  // vindo do Manuscrito ("Abrir ficha"): abre direto a personagem
  useEffect(() => {
    if (!chars) return
    let id: string | null = null
    try { id = sessionStorage.getItem('cds:abrir-ficha'); sessionStorage.removeItem('cds:abrir-ficha') } catch { /* */ }
    if (id && chars.some((c) => c.id === id)) { setTabRaw('personagens'); setFicha(id) }
  }, [chars])
  useEffect(() => { window.scrollTo({ top: 0 }) }, [ficha, tab])

  // texto dos capítulos só é recalculado quando eles mudam
  const texts = useMemo(() => chapterTexts(chapters ?? []), [chapters])
  const cites = useMemo(() => citations(chars ?? [], texts), [chars, texts])
  const ordered = useMemo(() => [...(chars ?? [])].sort((a, b) => (a.group || NO_GROUP).localeCompare(b.group || NO_GROUP, 'pt') || (a.order ?? a.createdAt) - (b.order ?? b.createdAt)), [chars])
  const groups = useMemo(() => [...new Set((chars ?? []).map((c) => c.group).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, 'pt')), [chars])

  if (!book || !chars || !rels) return null

  const add = async (group = filter && filter !== UNCITED && filter !== NO_GROUP ? filter : '') => {
    const c = await repos.characters.create(ownerId, { bookId, name: 'Nova personagem', role: '', color: '#9b1c24', group, order: Date.now() })
    setTabRaw('personagens'); setFicha(c.id)
  }
  const openChapter = (id: string) => { setActiveChapterId(id); location.hash = 'manuscrito' }
  const cur = ficha ? chars.find((c) => c.id === ficha) : undefined

  const NAV: { id: Tab; label: string; n?: number; sec?: string }[] = [
    { id: 'personagens', label: 'Personagens', n: chars.length, sec: 'Enciclopédia' },
    { id: 'grupos', label: 'Grupos', n: groups.length },
    { id: 'locais', label: 'Locais', n: nPlaces },
    { id: 'fichas', label: 'Objetos e criaturas', n: nEntries },
    { id: 'linguas', label: 'Línguas', n: nLangs },
    { id: 'relacoes', label: 'Relações', n: rels.length, sec: 'Mundo' },
    { id: 'tempo', label: 'Linhas do tempo', n: nEvents },
    { id: 'arvores', label: 'Árvores', n: nTrees },
    { id: 'ideias', label: 'Quadro branco', n: nWb },
    { id: 'mapas', label: 'Mapas', n: nMaps },
    { id: 'regras', label: 'Época e regras', n: nRules },
  ]
  const uncited = chars.filter((c) => !cites.get(c.id)?.chapters).length
  const glanceCounts = [{ label: 'personagens', n: chars.length }, { label: 'grupos', n: groups.length }, { label: 'locais', n: nPlaces ?? 0 }, { label: 'ligações', n: rels.length }]

  return (
    <>
      <ModuleHead title="Universo" sub="A base viva da sua história: quem vive nela, onde e sob quais leis." />
      <div className={`uni ${tab === 'personagens' && !cur ? 'with-glance' : ''} ${['relacoes', 'ideias', 'arvores', 'tempo', 'mapas'].includes(tab) ? 'wide' : ''}`}>
        <nav className="uni-nav" aria-label="Seções do Universo">
          {NAV.map((n) => (
            <div key={n.id} className="uni-nav-item">
              {n.sec && <p className="eyebrow uni-sec">{n.sec}</p>}
              <button className={tab === n.id ? 'on' : ''} aria-current={tab === n.id ? 'page' : undefined} onClick={() => setTab(n.id)}>
                <span>{n.label}</span>{n.n !== undefined && <small>{n.n}</small>}
              </button>
              {n.id === 'personagens' && tab === 'personagens' && !cur && (groups.length > 0 || uncited > 0) && (
                <div className="uni-sub">
                  <button className={!filter ? 'on' : ''} onClick={() => setFilter('')}>Todas</button>
                  {groups.map((g) => <button key={g} className={filter === g ? 'on' : ''} onClick={() => setFilter(g)}>{g}</button>)}
                  {chars.some((c) => !c.group) && groups.length > 0 && <button className={filter === NO_GROUP ? 'on' : ''} onClick={() => setFilter(NO_GROUP)}>{NO_GROUP}</button>}
                  {texts.length > 0 && uncited > 0 && <button className={filter === UNCITED ? 'on' : ''} onClick={() => setFilter(UNCITED)}>Não citadas <small>{uncited}</small></button>}
                </div>
              )}
            </div>
          ))}
        </nav>

        <motion.div className="uni-main" key={tab + (cur ? ':f' : '')} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
          {tab === 'personagens' && (cur
            ? <Ficha char={cur} list={ordered} groups={groups} texts={texts} cite={cites.get(cur.id)} rels={rels} bookTitle={book.title} onNav={setFicha} onOpenChapter={openChapter} onOpenBoard={() => setTab('relacoes')} />
            : <Enciclopedia list={chars} cites={cites} chapters={texts.length} filter={filter} setFilter={setFilter} onOpen={setFicha} onAdd={() => add()} />)}
          {tab === 'grupos' && <Groups chars={chars} groups={groups} onPick={(g) => { setTab('personagens'); setFilter(g) }} onAdd={(g) => add(g)} />}
          {tab === 'relacoes' && <Quadro bookId={bookId} ownerId={ownerId} bookTitle={book.title} onOpenChar={(id) => { setTabRaw('personagens'); setFicha(id) }} />}
          {tab === 'locais' && <Places bookId={bookId} ownerId={ownerId} openId={placeId} onOpened={() => setPlaceId(null)} />}
          {tab === 'fichas' && <Fichas bookId={bookId} ownerId={ownerId} />}
          {tab === 'arvores' && <Suspense fallback={<p className="muted">Abrindo as Árvores…</p>}><Arvores bookId={bookId} ownerId={ownerId} onOpenRef={(r) => {
            if (r.type === 'char') { setTabRaw('personagens'); setFicha(r.id) } else setTab(r.type === 'place' ? 'locais' : 'regras')
          }} /></Suspense>}
          {tab === 'ideias' && (
            <Suspense fallback={<p className="muted">Abrindo o quadro branco…</p>}>
              <QuadroBranco bookId={bookId} ownerId={ownerId} onOpenRef={(r) => {
                if (r.table === 'characters') { setTabRaw('personagens'); setFicha(r.id) }
                else setTab(({ places: 'locais', timeline: 'tempo', rules: 'regras', maps: 'mapas', languages: 'linguas' } as const)[r.table])
              }} />
            </Suspense>
          )}
          {tab === 'linguas' && <Suspense fallback={<p className="muted">Abrindo as Línguas…</p>}><Linguas bookId={bookId} ownerId={ownerId} /></Suspense>}
          {tab === 'mapas' && <MapsTab bookId={bookId} ownerId={ownerId} onOpenChar={(id) => { setTab('personagens'); setFicha(id) }} onOpenPlace={(id) => { setTab('locais'); setPlaceId(id) }} />}
          {tab === 'tempo' && <Suspense fallback={<p className="muted">Abrindo as linhas do tempo…</p>}><LinhasDoTempo bookId={bookId} ownerId={ownerId} onOpenChar={(id) => { setTabRaw('personagens'); setFicha(id) }} onOpenPlaces={() => setTab('locais')} onOpenChapter={openChapter} /></Suspense>}
          {tab === 'regras' && <Rules bookId={bookId} ownerId={ownerId} />}
        </motion.div>

        {tab === 'personagens' && !cur && <Glance list={chars} cites={cites} chapters={texts.length} counts={glanceCounts} onShowUncited={() => setFilter(UNCITED)} onOpen={setFicha} />}
      </div>
    </>
  )
}

/** Grupos: casas, ordens, povos. Nascem do campo "Grupo" das fichas. */
function Groups({ chars, groups, onPick, onAdd }: { chars: import('../../lib/db').Character[]; groups: string[]; onPick: (g: string) => void; onAdd: (g: string) => void }) {
  const [name, setName] = useState('')
  const [editing, setEditing] = useState<{ old: string; v: string } | null>(null)
  const rename = async () => {
    if (!editing) return
    const v = editing.v.trim()
    if (v && v !== editing.old) for (const c of chars.filter((c) => c.group === editing.old)) await repos.characters.update(c.id, { group: v }, { silent: true })
    setEditing(null)
  }
  return (
    <div className="grp">
      <form className="row" onSubmit={(e) => { e.preventDefault(); if (name.trim()) { onAdd(name.trim()); setName('') } }}>
        <input className="input" style={{ maxWidth: 320 }} value={name} onChange={(e) => setName(e.target.value)} placeholder="Novo grupo (Casa Varenne, Ordem da Aurora…)" />
        <button className="pill small primary" type="submit">Criar com uma personagem</button>
      </form>
      {groups.length === 0 ? <Empty title="Nenhum grupo ainda">Na ficha da personagem, preencha "Grupo / subdivisão". As personagens do mesmo grupo aparecem juntas na enciclopédia.</Empty> : (
        <div className="grp-grid">
          {groups.map((g) => {
            const ms = chars.filter((c) => c.group === g)
            return (
              <div key={g} className="grp-card glass">
                {editing?.old === g
                  ? <input className="input" autoFocus value={editing.v} onChange={(e) => setEditing({ old: g, v: e.target.value })} onBlur={rename} onKeyDown={(e) => e.key === 'Enter' && rename()} />
                  : <h3 className="display" onDoubleClick={() => setEditing({ old: g, v: g })} title="Dois toques para renomear">{g}</h3>}
                <div className="grp-avs">{ms.slice(0, 7).map((c) => <span key={c.id} title={c.name} style={{ background: c.portrait ? `center/cover url(${c.portrait})` : c.color }}>{c.portrait ? '' : c.name.slice(0, 1)}</span>)}</div>
                <small className="faint">{ms.length} {ms.length === 1 ? 'personagem' : 'personagens'}</small>
                <div className="row"><button className="chip on" onClick={() => onPick(g)}>Ver fichas</button><button className="chip" onClick={() => setEditing({ old: g, v: g })}>Renomear</button><button className="chip" onClick={() => onAdd(g)}>+ Personagem</button></div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

/** Aba Mapas: a Cartografia (pincéis) e o mapa interativo (marcadores, textos, linhas e áreas sobre qualquer mapa). */
type MapsSub = 'desenhar' | 'interativo'
function MapsTab({ bookId, ownerId, onOpenChar, onOpenPlace }: { bookId: string; ownerId: string; onOpenChar: (id: string) => void; onOpenPlace: (id: string) => void }) {
  const [sub, setSub] = useState<MapsSub>(() => (localStorage.getItem('cds:mapas-sub') === 'desenhar' || !localStorage.getItem('cds:mapas-sub') ? 'desenhar' : 'interativo'))
  const [mapId, setMapId] = useState<string | null>(null)
  const pick = (v: MapsSub) => { setSub(v); try { localStorage.setItem('cds:mapas-sub', v) } catch { /* */ } }
  return (
    <div className="maps-tab">
      <div className="maps-sub">
        <Tabs id="uni-mapas" value={sub} onChange={pick} items={[{ id: 'desenhar', label: 'Cartografia (pincéis)' }, { id: 'interativo', label: 'Mapa interativo' }]} />
      </div>
      <Suspense fallback={<p className="muted">Abrindo os mapas…</p>}>
        {sub === 'desenhar'
          ? <Cartografia embedded selected={mapId} onSelect={setMapId} onExplore={(id) => { setMapId(id); pick('interativo') }} />
          : <Interativo bookId={bookId} ownerId={ownerId} selected={mapId} onSelect={setMapId} onOpenChar={onOpenChar} onOpenPlace={onOpenPlace} onPaint={(id) => { setMapId(id); pick('desenhar') }} />}
      </Suspense>
    </div>
  )
}
