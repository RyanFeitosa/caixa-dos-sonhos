import { AnimatePresence, motion } from 'framer-motion'
import { useLiveQuery } from 'dexie-react-hooks'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useWorkspace } from '../../auth/session'
import { db, type Book } from '../../lib/db'
import { setSetting } from '../../lib/repository'
import { Pill, timeAgo, useToast } from '../../components/ui'
import { IconCheck, IconChevron, IconImage, IconLayout, IconNext, IconPlus, IconPrev, IconQuill } from '../../components/icons'
import { useNovoLivro } from '../novolivro/NovoLivro'
import { Etiquetas, temasDoLivro } from '../novolivro/temas'
import { ACABAMENTOS, ENC_PADRAO, type Encadernacao } from './acabamentos'
import { EditarLivro } from './EditarLivro'
import { LivroCss, PALAVRAS_POR_PAGINA } from './LivroCss'
import { PrateleiraView } from './PrateleiraView'
import type { Prateleira } from './prateleira'
import { faiscaDoDia } from './faiscas'

const Book3D = lazy(() => import('./Book3D'))
const go = (h: string) => { location.hash = h }
const num = (n: number) => n.toLocaleString('pt-BR')

/** Anel de progresso (0 a 100). */
function Ring({ pct }: { pct: number }) {
  const r = 34, c = 2 * Math.PI * r
  return (
    <svg className="ring" viewBox="0 0 84 84" role="img" aria-label={`${Math.round(pct)}% concluído`}>
      <circle cx="42" cy="42" r={r} className="ring-bg" />
      <motion.circle cx="42" cy="42" r={r} className="ring-fg" strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - pct / 100) }} transition={{ duration: 1.2, ease: 'easeOut' }} />
      <text x="42" y="41" textAnchor="middle" className="ring-n">{Math.round(pct)}%</text>
      <text x="42" y="55" textAnchor="middle" className="ring-l">geral</text>
    </svg>
  )
}

function Barra({ pct, className = '' }: { pct: number; className?: string }) {
  return <span className={`bar ${className}`}><motion.i initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} /></span>
}

/** Escolha da encadernação do livro em destaque: tipo de capa e acabamento. */
function EscolherEncadernacao({ enc, mudar }: { enc: Encadernacao; mudar: (e: Encadernacao) => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const atual = ACABAMENTOS.find((a) => a.id === enc.acabamento) ?? ACABAMENTOS[0]
  useEffect(() => {
    if (!open) return
    const fora = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('pointerdown', fora); window.addEventListener('keydown', esc)
    return () => { window.removeEventListener('pointerdown', fora); window.removeEventListener('keydown', esc) }
  }, [open])
  return (
    <>
      <button type="button" className="txtbtn" onClick={() => mudar({ ...enc, capa: enc.capa === 'dura' ? 'comum' : 'dura' })} title="Trocar entre capa dura e brochura">{enc.capa === 'dura' ? 'Capa dura' : 'Brochura'}</button>
      <div className="enc" ref={ref}>
        <button type="button" className="txtbtn" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu"><i className="enc-bola" style={{ background: atual.bola }} /> {atual.label} <IconChevron width={12} style={{ transform: `rotate(${open ? -90 : 90}deg)` }} /></button>
        <AnimatePresence>
          {open && (
            <motion.div className="menu enc-menu glass glass-strong" role="menu" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
              {ACABAMENTOS.map((a) => <button key={a.id} type="button" role="menuitemradio" aria-checked={a.id === enc.acabamento} className={`item ${a.id === enc.acabamento ? 'on' : ''}`} onClick={() => { mudar({ ...enc, acabamento: a.id }); setOpen(false) }}><i className="enc-bola" style={{ background: a.bola }} /> {a.label}{a.id === enc.acabamento && <IconCheck width={15} style={{ marginLeft: 'auto' }} />}</button>)}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  )
}

export default function Biblioteca() {
  const { ownerId, book, books, setBookId } = useWorkspace()
  const newBook = useNovoLivro()
  const toast = useToast()
  const [edit, setEdit] = useState<Book | null>(null)
  const [spark, setSpark] = useState(0)
  const [tab, setTab] = useState<'resumo' | 'atividade'>('resumo')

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
  const encRow = useLiveQuery(() => db.settings.get(`${ownerId}:encadernacao`), [ownerId])
  const encs = (encRow?.value as Record<string, Encadernacao> | undefined) ?? {}
  const salvarPrateleira = (p: Prateleira) => void setSetting(ownerId, 'estante', p)

  // só muda de ordem quando um livro é editado, não quando ela troca o destaque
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
  const enc = { ...ENC_PADRAO, ...encs[book.id] }
  const paginas = Math.max(1, Math.ceil(words / PALAVRAS_POR_PAGINA))
  const escrever = (id: string) => { setBookId(id); go('manuscrito') }
  const temas = temasDoLivro(book)

  const writeNow = async () => {
    try { await navigator.clipboard.writeText(f.text) } catch { /* sem permissão: tudo bem */ }
    toast('Faísca copiada. Cole no capítulo e escreva por 10 minutos!')
    go('manuscrito')
  }

  return (
    <div className="lib2">
      <div className="lib-esq">
        <header className="lib-cab">
          <div className="lib-cab-t"><h1 className="display">Biblioteca</h1><p className="serif">Seus mundos. Suas histórias. Seu legado.</p></div>
          <div className="lib-acoes">
            <button type="button" className="txtbtn" onClick={() => setEdit(book)}><IconImage width={16} /> Capa e dados</button>
            <button type="button" className="txtbtn" onClick={() => go('diagramacao')}><IconLayout width={16} /> Diagramar</button>
            <EscolherEncadernacao enc={enc} mudar={(e) => void setSetting(ownerId, 'encadernacao', { ...encs, [book.id]: e })} />
          </div>
        </header>

        <section className="dest" aria-label="Livro em destaque">
          <div className="dest-3d" title="Arraste para girar">
            <Suspense fallback={null}><Book3D book={book} pages={Math.max(80, paginas)} enc={enc} /></Suspense>
          </div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={book.id} className="dest-info glass" initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -8 }} transition={{ duration: 0.22 }}>
              {book.series && <p className="dest-serie serif">{book.series}</p>}
              <h2>{book.title}</h2>
              <p className="dest-autor">{book.author}</p>
              <p className="serif dest-frase">{book.tagline || <button type="button" className="linkish" onClick={() => setEdit(book)}>Escreva uma frase para este livro</button>}</p>
              {temas.length > 0 && <Etiquetas ids={temas} />}
              <dl className="dest-num">
                {([[words, 'palavras'], [counts.chapters[book.id] ?? 0, 'capítulos'], [counts.scenes[book.id] ?? 0, 'cenas'], [counts.cast[book.id] ?? 0, 'no mundo']] as const).map(([n, l]) => <div key={l}><dd>{num(n)}</dd><dt>{l}</dt></div>)}
              </dl>
              <Barra pct={pct} className="big" />
              <p className="dest-meta">{Math.round(pct)}% da meta de {num(book.wordGoal)} palavras. {paginas === 1 ? 'Cerca de 1 página' : `Cerca de ${num(paginas)} páginas`}, editado {timeAgo(book.updatedAt)}.</p>
              <div className="dest-botoes">
                <Pill variant="primary" onClick={() => go('manuscrito')}><IconQuill width={17} /> Continuar escrevendo</Pill>
                <Pill variant="ghost" onClick={() => go('diagramacao')}>Exportar</Pill>
              </div>
            </motion.div>
          </AnimatePresence>
        </section>

        <section className="rec" aria-label="Recentes">
          <div className="lib-titulo"><h2>Recentes</h2><small>{books.length} {books.length === 1 ? 'livro' : 'livros'}</small></div>
          <div className="rec-fila">
            {recent.map((b) => {
              const w = counts.words[b.id] ?? 0
              return (
                <button key={b.id} type="button" className={`rec-livro ${b.id === book.id ? 'on' : ''}`} aria-current={b.id === book.id ? 'true' : undefined} onClick={() => setBookId(b.id)}>
                  <span className="rec-palco"><LivroCss book={b} h={132} w={88} d={Math.round(Math.min(26, 14 + w / 9000))} className="pose" /></span>
                  <b className="serif">{b.title}</b>
                  <small>{counts.chapters[b.id] ?? 0} cap., {w >= 10000 ? `${num(Math.round(w / 1000))} mil` : num(w)} pal.</small>
                  <Barra pct={Math.min(100, (w / Math.max(1, b.wordGoal)) * 100)} />
                </button>
              )
            })}
            <button type="button" className="rec-livro rec-novo" onClick={newBook}><span className="rec-palco"><i><IconPlus width={26} /></i></span><b className="serif">Novo livro</b></button>
          </div>
        </section>
      </div>

      <div className="lib-dir">
        <section className="faisca glass">
          <header><h2>Faísca de 10 minutos</h2>
            <span><button type="button" className="iconbtn" onClick={() => setSpark((s) => s - 1)} aria-label="Faísca anterior"><IconPrev width={13} /></button><small>{f.index + 1}/30</small><button type="button" className="iconbtn" onClick={() => setSpark((s) => s + 1)} aria-label="Próxima faísca"><IconNext width={13} /></button></span>
          </header>
          <motion.p key={f.index} className="serif" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>Comece uma cena com: “{f.text}”</motion.p>
          <button type="button" className="txtbtn cheio" onClick={writeNow}>Escrever agora</button>
        </section>

        <PrateleiraView salvo={shelfRow?.value as Partial<Prateleira> | undefined} salvar={salvarPrateleira} livros={books} atual={book.id} palavras={counts.words} escolher={setBookId} escrever={escrever} />

        <section className="prog glass" aria-label="Progresso">
          <div className="prog-abas" role="tablist">
            {(['resumo', 'atividade'] as const).map((t) => <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>{tab === t && <motion.i layoutId="prog-aba" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}<span>{t === 'resumo' ? 'Progresso geral' : 'Atividade'}</span></button>)}
          </div>
          {tab === 'resumo' ? (
            <div className="prog-corpo">
              <Ring pct={totals.pct} />
              <ul className="plain">
                {recent.slice(0, 5).map((b) => {
                  const p = Math.min(100, ((counts.words[b.id] ?? 0) / Math.max(1, b.wordGoal)) * 100)
                  return <li key={b.id}><span className="ellipsis">{b.title}</span><small>{Math.round(p)}%</small><Barra pct={p} /></li>
                })}
              </ul>
              <p><b>{num(totals.words)}</b> palavras em {books.length} {books.length === 1 ? 'livro' : 'livros'}</p>
            </div>
          ) : (
            <ul className="plain prog-hist">
              {acts.length === 0 && <li className="muted">O que você escrever e criar aparece aqui.</li>}
              {acts.map((a) => <li key={a.seq}><span className="ellipsis">{a.label}</span><small>{timeAgo(a.at)}</small></li>)}
            </ul>
          )}
        </section>
      </div>

      <EditarLivro edit={edit} setEdit={setEdit} />
    </div>
  )
}
