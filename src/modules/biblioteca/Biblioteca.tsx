import { motion } from 'framer-motion'
import { useLiveQuery } from 'dexie-react-hooks'
import { lazy, Suspense, useMemo, useState } from 'react'
import { useWorkspace } from '../../auth/session'
import { db, type Book } from '../../lib/db'
import { repos, setSetting } from '../../lib/repository'
import { usePrefs } from '../../lib/prefs'
import { Field, Pill, Sheet, readImage, timeAgo, useToast } from '../../components/ui'
import { Cover } from '../../components/Cover'
import { IconChevron, IconImage, IconPlus, IconPrev, IconNext, IconQuill, IconShelf } from '../../components/icons'
import { TrocarTemas, useNovoLivro } from '../novolivro/NovoLivro'
import { Etiquetas, generoDe, temasDoLivro } from '../novolivro/temas'
import { faiscaDoDia } from './faiscas'

const Book3D = lazy(() => import('./Book3D'))
const WORDS_PER_PAGE = 260

interface Shelf { madeira: string; filete: 'nenhum' | 'ouro' | 'prata' | 'cobre'; aparador: boolean }
const DEFAULT_SHELF: Shelf = { madeira: 'padrao', filete: 'ouro', aparador: true }
const MADEIRAS: { id: string; label: string; c: string }[] = [
  { id: 'padrao', label: 'Padrão', c: '#8a5a35' }, { id: 'nogueira', label: 'Nogueira', c: '#5b3a24' },
  { id: 'carvalho', label: 'Carvalho', c: '#a97c4f' }, { id: 'ebano', label: 'Ébano', c: '#2a201c' },
  { id: 'cerejeira', label: 'Cerejeira', c: '#8e3b2e' }, { id: 'pinho', label: 'Pinho claro', c: '#cfae7d' },
  { id: 'pintada', label: 'Pintada', c: '#3f5f58' },
]
const FILETES = { nenhum: 'transparent', ouro: '#d6b062', prata: '#c9ced6', cobre: '#c27a4a' } as const

const go = (h: string) => { location.hash = h }

/** Ícone circular de progresso (0–100). */
function Ring({ pct }: { pct: number }) {
  const r = 34, c = 2 * Math.PI * r
  return (
    <svg className="ring" viewBox="0 0 84 84" role="img" aria-label={`${Math.round(pct)}% concluído`}>
      <circle cx="42" cy="42" r={r} className="ring-bg" />
      <motion.circle cx="42" cy="42" r={r} className="ring-fg" strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - pct / 100) }} transition={{ duration: 1.2, ease: 'easeOut' }} />
      <text x="42" y="40" textAnchor="middle" className="ring-n">{Math.round(pct)}%</text>
      <text x="42" y="55" textAnchor="middle" className="ring-l">geral</text>
    </svg>
  )
}

function hash(s: string) { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h) }

export default function Biblioteca() {
  const { ownerId, book, books, setBookId } = useWorkspace()
  const newBook = useNovoLivro()
  const [trocando, setTrocando] = useState(false)
  const { prefs } = usePrefs()
  const toast = useToast()
  const [edit, setEdit] = useState<Book | null>(null)
  const [spark, setSpark] = useState(0)
  const [tab, setTab] = useState<'resumo' | 'atividade'>('resumo')
  const [custom, setCustom] = useState(false)

  const counts = useLiveQuery(async () => {
    const live = <T extends { deletedAt?: number | null; bookId?: string }>(rows: T[]) => rows.filter((r) => !r.deletedAt)
    const [ch, sc, cr, pl] = await Promise.all([
      db.chapters.where('ownerId').equals(ownerId).toArray(), db.scenes.where('ownerId').equals(ownerId).toArray(),
      db.characters.where('ownerId').equals(ownerId).toArray(), db.places.where('ownerId').equals(ownerId).toArray(),
    ])
    const by = (rows: { bookId: string }[]) => rows.reduce<Record<string, number>>((m, r) => ((m[r.bookId] = (m[r.bookId] ?? 0) + 1), m), {})
    const words: Record<string, number> = {}
    for (const c of live(ch)) words[c.bookId] = (words[c.bookId] ?? 0) + c.wordCount
    return { words, chapters: by(live(ch)), scenes: by(live(sc)), cast: by([...live(cr), ...live(pl)]) }
  }, [ownerId]) ?? { words: {}, chapters: {}, scenes: {}, cast: {} } as Record<string, Record<string, number>>

  const acts = useLiveQuery(async () => (await db.activity.where('ownerId').equals(ownerId).reverse().sortBy('at')).slice(0, 8), [ownerId]) ?? []
  const shelfRow = useLiveQuery(() => db.settings.get(`${ownerId}:estante`), [ownerId])
  const shelf: Shelf = { ...DEFAULT_SHELF, ...((shelfRow?.value as Partial<Shelf>) ?? {}) }
  const setShelf = (p: Partial<Shelf>) => void setSetting(ownerId, 'estante', { ...shelf, ...p })

  const recent = useMemo(() => [...books].sort((a, b) => b.updatedAt - a.updatedAt), [books])
  const totals = useMemo(() => {
    const w = books.reduce((s, b) => s + (counts.words[b.id] ?? 0), 0)
    const g = books.reduce((s, b) => s + Math.max(1, b.wordGoal), 0)
    return { words: w, pct: Math.min(100, (w / g) * 100) }
  }, [books, counts])

  if (!book) return null
  const words = counts.words[book.id] ?? 0
  const pct = Math.min(100, (words / Math.max(1, book.wordGoal)) * 100)
  const f = faiscaDoDia(spark)

  const save = async () => {
    if (!edit) return
    const { id, title, subtitle, author, genre, themes, synopsis, coverColor, accentColor, wordGoal, dailyGoal, coverImage, tagline, series } = edit
    await repos.books.update(id, { title: title.trim() || 'Sem título', subtitle, author, genre, themes, synopsis, coverColor, accentColor, wordGoal: Number(wordGoal) || 1, dailyGoal: Number(dailyGoal) || 1, coverImage: coverImage ?? null, tagline, series })
    setEdit(null)
    toast('Livro atualizado.')
  }

  const remove = async () => {
    if (!edit) return
    if (books.length <= 1) return toast('Você precisa manter pelo menos um livro.')
    if (prefs.confirmarExcluir && !window.confirm(`Excluir “${edit.title}”? Capítulos e fichas continuam no backup, mas o livro some da estante.`)) return
    await repos.books.remove(edit.id)
    setBookId(books.find((b) => b.id !== edit.id)!.id)
    setEdit(null)
  }

  const writeNow = async () => {
    try { await navigator.clipboard.writeText(f.text) } catch { /* sem permissão: tudo bem */ }
    toast('Faísca copiada. Cole no capítulo e escreva por 10 minutos!')
    go('manuscrito')
  }

  return (
    <>
      <header className="lib-head">
        <div>
          <h1 className="display">Biblioteca</h1>
          <p className="serif muted">Seus mundos. Suas histórias. Seu legado.</p>
        </div>
        <div className="row">
          <Pill onClick={() => setEdit(book)}><IconImage width={16} /> Capa e dados</Pill>
          <Pill variant="primary" onClick={newBook}><IconPlus width={16} /> Novo livro</Pill>
        </div>
      </header>

      <div className="libdash">
        {/* Livro em destaque */}
        <section className="feat glass">
          <div className="feat-3d">
            <Suspense fallback={<div className="empty" style={{ border: 0, height: '100%' }}><h3>Abrindo o livro…</h3></div>}>
              <Book3D book={book} pages={Math.max(80, Math.ceil(words / WORDS_PER_PAGE))} />
            </Suspense>
            <small className="feat-hint faint">arraste para girar</small>
          </div>
          <div className="feat-info">
            {book.series && <small className="eyebrow">{book.series}</small>}
            <h2 className="display">{book.title}</h2>
            <p className="faint" style={{ margin: '2px 0 0' }}>{book.author}</p>
            {temasDoLivro(book).length > 0 && <Etiquetas ids={temasDoLivro(book)} />}
            <p className="serif feat-tag">{book.tagline || <button className="linkish" onClick={() => setEdit(book)}>defina uma frase para o livro</button>}</p>
            <div className="feat-stats">
              <span><b>{words >= 10000 ? `${Math.round(words / 1000)} mil` : words.toLocaleString('pt-BR')}</b><small>palavras</small></span>
              <span><b>{counts.chapters[book.id] ?? 0}</b><small>capítulos</small></span>
              <span><b>{counts.scenes[book.id] ?? 0}</b><small>cenas</small></span>
              <span><b>{counts.cast[book.id] ?? 0}</b><small>no mundo</small></span>
            </div>
            <div className="bar big" aria-label={`Progresso ${Math.round(pct)}%`}><motion.i initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 1.1 }} /></div>
            <small className="faint">{Math.round(pct)}% da meta de {book.wordGoal.toLocaleString('pt-BR')} palavras · ~{Math.max(1, Math.ceil(words / WORDS_PER_PAGE))} páginas</small>
            <div className="row" style={{ marginTop: 14, flexWrap: 'wrap' }}>
              <Pill variant="primary" onClick={() => go('manuscrito')}><IconQuill width={16} /> Continuar escrevendo</Pill>
              <Pill onClick={() => go('diagramacao')}>Diagramar e exportar</Pill>
            </div>
          </div>
        </section>

        {/* Faísca do dia */}
        <section className="spark glass">
          <div className="spread">
            <small className="eyebrow">Faísca de 10 minutos</small>
            <span className="row" style={{ gap: 2 }}>
              <button className="iconbtn" onClick={() => setSpark((s) => s - 1)} aria-label="Faísca anterior"><IconPrev width={14} /></button>
              <small className="faint">{f.index + 1}/30</small>
              <button className="iconbtn" onClick={() => setSpark((s) => s + 1)} aria-label="Próxima faísca"><IconNext width={14} /></button>
            </span>
          </div>
          <motion.p key={f.index} className="serif spark-text" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>Comece uma cena com: “{f.text}”</motion.p>
          <Pill size="small" variant="gold" onClick={writeNow}>Escrever agora <IconChevron width={14} /></Pill>
        </section>

        {/* Estante */}
        <section className="estante glass">
          <div className="spread">
            <h3 className="serif" style={{ margin: 0, fontSize: 24 }}>Minha estante</h3>
            <Pill size="small" variant="ghost" onClick={() => setCustom((c) => !c)} aria-expanded={custom}><IconShelf width={16} /> Personalizar</Pill>
          </div>
          {custom && (
            <motion.div className="shelf-custom" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }}>
              <small className="eyebrow">Madeira</small>
              <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
                {MADEIRAS.map((m) => <button key={m.id} className={`wood ${shelf.madeira === m.id ? 'on' : ''}`} style={{ background: m.c }} onClick={() => setShelf({ madeira: m.id })} title={m.label} aria-label={m.label} />)}
              </div>
              <small className="eyebrow">Filete</small>
              <div className="seg">
                {(Object.keys(FILETES) as Shelf['filete'][]).map((k) => <button key={k} className={shelf.filete === k ? 'on' : ''} onClick={() => setShelf({ filete: k })}>{k[0].toUpperCase() + k.slice(1)}</button>)}
              </div>
              <label className="row" style={{ gap: 8 }}><input type="checkbox" checked={shelf.aparador} onChange={(e) => setShelf({ aparador: e.target.checked })} /> Aparador dourado</label>
            </motion.div>
          )}
          <div className="shelf-row" style={{ ['--wood' as string]: MADEIRAS.find((m) => m.id === shelf.madeira)?.c, ['--filete' as string]: FILETES[shelf.filete] }}>
            <div className="shelf-books">
              {recent.map((b) => {
                const w = counts.words[b.id] ?? 0
                const thick = Math.round(Math.min(58, Math.max(28, 26 + (w / WORDS_PER_PAGE) * 0.08)))
                const tall = 188 + (hash(b.id) % 5) * 6
                return (
                  <div key={b.id} className={`spine-wrap ${b.id === book.id ? 'on' : ''}`} style={{ width: thick, height: tall }}>
                    <button className="spine" style={{ ['--cc' as string]: b.coverColor, ['--ca' as string]: b.accentColor }} onClick={() => setBookId(b.id)} aria-label={`Abrir ${b.title}`}>
                      <span>{b.title}</span>
                    </button>
                    <div className="spine-pull" aria-hidden="true">
                      <Cover book={b} />
                      <button className="spine-go" tabIndex={-1} onClick={() => { setBookId(b.id); go('manuscrito') }}>Escrever</button>
                    </div>
                  </div>
                )
              })}
              {shelf.aparador && <span className="bookend" aria-hidden="true" />}
            </div>
            <div className="plank" />
          </div>
        </section>

        {/* Recentes */}
        <section className="recentes glass">
          <div className="spread"><h3 className="serif" style={{ margin: 0, fontSize: 22 }}>Recentes</h3><small className="faint">{books.length} {books.length === 1 ? 'livro' : 'livros'}</small></div>
          <div className="recent-row">
            {recent.slice(0, 6).map((b) => {
              const w = counts.words[b.id] ?? 0
              const p = Math.min(100, (w / Math.max(1, b.wordGoal)) * 100)
              return (
                <button key={b.id} className={`recent ${b.id === book.id ? 'on' : ''}`} onClick={() => setBookId(b.id)}>
                  <Cover book={b} />
                  <b className="ellipsis serif">{b.title}</b>
                  <small className="faint">{counts.chapters[b.id] ?? 0} cap. · {w.toLocaleString('pt-BR')} palavras</small>
                  <span className="bar"><i style={{ width: `${p}%` }} /></span>
                </button>
              )
            })}
            <button className="recent add" onClick={newBook}><span className="cover2d ghost"><IconPlus width={28} /></span><b className="serif">Novo livro</b></button>
          </div>
        </section>

        {/* Progresso geral */}
        <section className="geral glass">
          <div className="seg" style={{ marginBottom: 12 }}>
            <button className={tab === 'resumo' ? 'on' : ''} onClick={() => setTab('resumo')}>Progresso geral</button>
            <button className={tab === 'atividade' ? 'on' : ''} onClick={() => setTab('atividade')}>Atividade</button>
          </div>
          {tab === 'resumo' ? (
            <div className="geral-body">
              <Ring pct={totals.pct} />
              <ul className="plain geral-list">
                {recent.map((b) => {
                  const p = Math.min(100, ((counts.words[b.id] ?? 0) / Math.max(1, b.wordGoal)) * 100)
                  return <li key={b.id}><span className="ellipsis">{b.title}</span><span className="bar"><i style={{ width: `${p}%` }} /></span><small>{Math.round(p)}%</small></li>
                })}
              </ul>
              <small className="faint geral-foot"><b>{totals.words.toLocaleString('pt-BR')}</b> palavras em {books.length} {books.length === 1 ? 'livro' : 'livros'}</small>
            </div>
          ) : (
            <ul className="plain history">
              {acts.length === 0 && <li className="muted">Nada por aqui ainda.</li>}
              {acts.map((a) => <li key={a.seq}><span className="ellipsis">{a.label}</span><small className="faint">{timeAgo(a.at)}</small></li>)}
            </ul>
          )}
        </section>
      </div>

      <Sheet open={!!edit} onClose={() => setEdit(null)} title="Capa e dados do livro">
        {edit && (
          <>
            <div className="cover-edit">
              <Cover book={edit} />
              <div style={{ display: 'grid', gap: 8, alignContent: 'start' }}>
                <label className="pill small"><IconImage width={16} /> {edit.coverImage ? 'Trocar arte da capa' : 'Enviar arte da capa'}
                  <input type="file" accept="image/*" hidden onChange={async (e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) setEdit({ ...edit, coverImage: await readImage(file, 1400) }) }} />
                </label>
                {edit.coverImage && <Pill size="small" variant="ghost" onClick={() => setEdit({ ...edit, coverImage: null })}>Usar capa de couro</Pill>}
                <small className="faint">Proporção ideal 2:3 (ex.: 1600 × 2400 px). A capa aberta com lombada e orelhas fica na Diagramação.</small>
              </div>
            </div>
            <Field label="Título"><input className="input" value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} /></Field>
            <div className="grid-2">
              <Field label="Subtítulo"><input className="input" value={edit.subtitle ?? ''} onChange={(e) => setEdit({ ...edit, subtitle: e.target.value })} /></Field>
              <Field label="Série / saga"><input className="input" value={edit.series ?? ''} onChange={(e) => setEdit({ ...edit, series: e.target.value })} placeholder="Ex.: Crônicas dos 7 · Livro I" /></Field>
              <Field label="Autora / autor"><input className="input" value={edit.author} onChange={(e) => setEdit({ ...edit, author: e.target.value })} /></Field>
            </div>
            <div className="field">
              <span>Temas (o primeiro é o principal)</span>
              <div className="nl-temas-campo">
                {temasDoLivro(edit).length > 0 && <Etiquetas ids={temasDoLivro(edit)} />}
                <Pill type="button" size="small" onClick={() => setTrocando(true)}>{temasDoLivro(edit).length ? 'Trocar temas' : 'Escolher temas'}</Pill>
              </div>
            </div>
            <Field label="Frase do livro (aparece na Biblioteca)"><input className="input" value={edit.tagline ?? ''} onChange={(e) => setEdit({ ...edit, tagline: e.target.value })} placeholder="Sete destinos. Uma só coroa." /></Field>
            <Field label="Sinopse (aparece na contracapa)"><textarea className="textarea" rows={5} value={edit.synopsis ?? ''} onChange={(e) => setEdit({ ...edit, synopsis: e.target.value })} /></Field>
            <div className="row" style={{ flexWrap: 'wrap' }}>
              <label className="row"><input type="color" value={edit.coverColor} onChange={(e) => setEdit({ ...edit, coverColor: e.target.value })} /> <span className="muted">Couro</span></label>
              <label className="row"><input type="color" value={edit.accentColor} onChange={(e) => setEdit({ ...edit, accentColor: e.target.value })} /> <span className="muted">Douração</span></label>
              {['#5a1a1f', '#24324a', '#2f3b2a', '#3b2a4a', '#1c1a18', '#7a5a2a'].map((c) => (
                <button key={c} className="swatch-btn" style={{ background: c }} onClick={() => setEdit({ ...edit, coverColor: c })} aria-label={`Cor ${c}`} />
              ))}
            </div>
            <div className="grid-2">
              <Field label="Meta do livro (palavras)"><input className="input" type="number" min={1} value={edit.wordGoal} onChange={(e) => setEdit({ ...edit, wordGoal: Number(e.target.value) })} /></Field>
              <Field label="Meta diária (palavras)"><input className="input" type="number" min={1} value={edit.dailyGoal} onChange={(e) => setEdit({ ...edit, dailyGoal: Number(e.target.value) })} /></Field>
            </div>
            <div className="spread">
              <Pill variant="primary" onClick={save}>Salvar</Pill>
              <Pill variant="danger" size="small" onClick={remove}>Excluir livro</Pill>
            </div>
          </>
        )}
      </Sheet>
      {edit && trocando && <TrocarTemas inicial={temasDoLivro(edit)} onClose={() => setTrocando(false)} onSave={(themes) => { setEdit({ ...edit, themes, genre: generoDe(themes) }); setTrocando(false) }} />}
    </>
  )
}
