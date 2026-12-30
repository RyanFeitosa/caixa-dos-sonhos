import { motion } from 'framer-motion'
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { useWorkspace } from '../../auth/session'
import { db, today } from '../../lib/db'
import { repos } from '../../lib/repository'
import { ModuleHead, Pill, timeAgo } from '../../components/ui'
import { IconPlus, IconTrash } from '../../components/icons'

const WORDS_PER_PAGE = 260
const OP = { create: 'criou', update: 'editou', delete: 'excluiu' } as const

export default function Progresso() {
  const { book, ownerId } = useWorkspace()
  const [filter, setFilter] = useState<'tudo' | 'historia' | 'lore' | 'tempo'>('tudo')
  const data = useLiveQuery(async () => {
    if (!book) return null
    const [chapters, stats, activity, arcs] = await Promise.all([
      repos.chapters.listByBook(book.id),
      db.stats.where('[ownerId+bookId]').equals([ownerId, book.id]).toArray(),
      db.activity.where('ownerId').equals(ownerId).reverse().limit(300).toArray(),
      repos.arcs.listByBook(book.id),
    ])
    return { chapters, stats, activity: activity.filter((a) => a.bookId === book.id || a.table === 'tracks'), arcs }
  }, [book?.id, ownerId])
  if (!book || !data) return null

  const words = data.chapters.reduce((s, c) => s + c.wordCount, 0)
  const pct = Math.min(100, (words / Math.max(1, book.wordGoal)) * 100)
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - (13 - i))
    const key = today(d)
    return { key, label: d.toLocaleDateString('pt-BR', { weekday: 'narrow' }), day: d.getDate(), words: Math.max(0, data.stats.find((s) => s.date === key)?.words ?? 0) }
  })
  const max = Math.max(book.dailyGoal, ...days.map((d) => d.words))
  const todayWords = days.at(-1)!.words
  let streak = 0
  for (let i = days.length - 1; i >= 0; i--) { if (days[i].words > 0) streak++; else if (i !== days.length - 1) break }

  const groups: Record<string, string[]> = { historia: ['chapters', 'scenes', 'books'], lore: ['characters', 'relations', 'places', 'rules', 'maps'], tempo: ['timeline', 'timelines', 'arcs'] }
  const acts = data.activity.filter((a) => filter === 'tudo' || groups[filter].includes(a.table)).slice(0, 40)

  const addArc = () => repos.arcs.create(ownerId, { bookId: book.id, name: 'Novo arco', color: ['#c4343e', '#d6b062', '#6aa58a', '#8aa0d6'][data.arcs.length % 4], progress: 0 })

  return (
    <>
      <ModuleHead title="Progresso" sub="Cada palavra conta. Veja o caminho até aqui." />

      <div className="stats-row">
        {[
          { k: 'Palavras no livro', v: words.toLocaleString('pt-BR'), s: `${Math.round(pct)}% da meta de ${book.wordGoal.toLocaleString('pt-BR')}` },
          { k: 'Páginas estimadas', v: Math.ceil(words / WORDS_PER_PAGE).toLocaleString('pt-BR'), s: `≈ ${WORDS_PER_PAGE} palavras por página` },
          { k: 'Escritas hoje', v: todayWords.toLocaleString('pt-BR'), s: `meta diária: ${book.dailyGoal}` },
          { k: 'Sequência', v: `${streak} dia${streak === 1 ? '' : 's'}`, s: 'escrevendo sem parar' },
        ].map((x, i) => (
          <motion.div key={x.k} className="stat glass" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
            <small className="muted">{x.k}</small>
            <b className="display">{x.v}</b>
            <small className="faint">{x.s}</small>
          </motion.div>
        ))}
      </div>

      <div className="prog-grid">
        <section className="panel glass">
          <h3>Últimos 14 dias</h3>
          <div className="bars" role="img" aria-label="Palavras por dia nos últimos 14 dias">
            <div className="goal-line" style={{ bottom: `${(book.dailyGoal / max) * 100}%` }}><small>meta</small></div>
            {days.map((d, i) => (
              <div key={d.key} className="bar-col" title={`${d.day}: ${d.words} palavras`}>
                <motion.i initial={{ height: 0 }} animate={{ height: `${(d.words / max) * 100}%` }} transition={{ delay: i * 0.03, duration: 0.6 }} className={d.words >= book.dailyGoal ? 'hit' : ''} />
                <small>{d.day}</small>
              </div>
            ))}
          </div>
          <h3 style={{ marginTop: 26 }}>Capítulos</h3>
          <ul className="plain ch-bars">
            {data.chapters.sort((a, b) => a.order - b.order).map((c) => {
              const maxCh = Math.max(1, ...data.chapters.map((x) => x.wordCount))
              return <li key={c.id}><span className="ellipsis">{c.title}</span><span className="bar"><i style={{ width: `${(c.wordCount / maxCh) * 100}%` }} /></span><small className="faint">{c.wordCount.toLocaleString('pt-BR')}</small></li>
            })}
          </ul>
        </section>

        <section className="panel glass">
          <div className="spread"><h3>Arcos narrativos</h3><Pill size="small" onClick={addArc}><IconPlus width={14} /> Arco</Pill></div>
          {data.arcs.length === 0 && <p className="muted">Acompanhe a jornada de cada trama: o arco da protagonista, o romance, a guerra…</p>}
          <ul className="plain arcs">
            {data.arcs.map((a) => (
              <li key={a.id}>
                <div className="spread">
                  <input className="arc-name" defaultValue={a.name} onBlur={(e) => e.target.value !== a.name && repos.arcs.update(a.id, { name: e.target.value })} aria-label="Nome do arco" />
                  <span className="row" style={{ gap: 4 }}><b>{a.progress}%</b><button className="pill small icon ghost" onClick={() => repos.arcs.remove(a.id)} aria-label="Excluir arco"><IconTrash width={14} /></button></span>
                </div>
                <div className="arc-track">
                  {['Início', 'Conflito', 'Clímax', 'Desfecho'].map((s) => <small key={s}>{s}</small>)}
                  <input type="range" min={0} max={100} defaultValue={a.progress} style={{ accentColor: a.color }} onChange={(e) => repos.arcs.update(a.id, { progress: Number(e.target.value) }, { silent: true })} aria-label={`Progresso de ${a.name}`} />
                </div>
              </li>
            ))}
          </ul>

          <div className="spread" style={{ marginTop: 22 }}>
            <h3>Histórico</h3>
            <div className="row" style={{ gap: 4 }}>
              {([['tudo', 'Tudo'], ['historia', 'História'], ['lore', 'Lore'], ['tempo', 'Tempo']] as const).map(([k, l]) => (
                <button key={k} className={`chip ${filter === k ? 'on' : ''}`} onClick={() => setFilter(k)}>{l}</button>
              ))}
            </div>
          </div>
          <ul className="plain history">
            {acts.length === 0 && <li className="muted">Nada por aqui ainda.</li>}
            {acts.map((a) => (
              <li key={a.seq}><span className={`op ${a.op}`}>{OP[a.op]}</span><span className="ellipsis">{a.label}</span><small className="faint">{timeAgo(a.at)}</small></li>
            ))}
          </ul>
        </section>
      </div>
    </>
  )
}
