import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { repos } from '../../../lib/repository'
import type { Era, TimelineEvent, TimelineLine } from '../../../lib/db'
import { usePrefs } from '../../../lib/prefs'
import { Empty, Pill, Sheet, useToast } from '../../../components/ui'
import { IconChevron, IconPin, IconPlus, IconQuill, IconX } from '../../../components/icons'
import { Eixo, type EixoHandle } from './Eixo'
import { EventForm, LineForm, type EventDraft } from './Editores'
import { Emblem } from './kinds'
import { endOf, eraAt, fmtEra, fmtSpan, isDated, startOf, type Dated } from './time'

type Sel = { kind: 'ev'; id: string; from?: string[] } | { kind: 'era'; id: string } | { kind: 'grupo'; ids: string[] }
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const DEFAULT_NAME = 'História do mundo'

export default function LinhasDoTempo({ bookId, ownerId, onOpenChar, onOpenPlaces, onOpenChapter }: {
  bookId: string; ownerId: string; onOpenChar: (id: string) => void; onOpenPlaces: () => void; onOpenChapter: (id: string) => void
}) {
  const saved = useLiveQuery(async () => (await repos.timelines.listByBook(bookId)).sort((a, b) => a.order - b.order), [bookId])
  const all = useLiveQuery(async () => (await repos.timeline.listByBook(bookId)).sort((a, b) => a.order - b.order), [bookId])
  const chars = useLiveQuery(async () => (await repos.characters.listByBook(bookId)).sort((a, b) => a.name.localeCompare(b.name, 'pt')), [bookId])
  const places = useLiveQuery(async () => (await repos.places.listByBook(bookId)).sort((a, b) => a.name.localeCompare(b.name, 'pt')), [bookId])
  const chapters = useLiveQuery(async () => (await repos.chapters.listByBook(bookId)).sort((a, b) => a.order - b.order), [bookId])
  const { prefs } = usePrefs()
  const toast = useToast()
  const axis = useRef<EixoHandle>(null)

  const [lineSel, setLineSel] = useState<string>('')
  const [sel, setSel] = useState<Sel | null>(null)
  const [q, setQ] = useState('')
  const [draft, setDraft] = useState<EventDraft | null>(null)
  const [lineEdit, setLineEdit] = useState<{ id: string; name: string; eras: Era[]; focus?: string } | null>(null)
  const [center, setCenter] = useState(0)
  const [yearText, setYearText] = useState<string | null>(null)
  const [fresh, setFresh] = useState<string | null>(null)

  const line = saved?.find((l) => l.id === lineSel) ?? saved?.[0]
  const eras = useMemo(() => line?.eras ?? [], [line])
  // sem linha indicada (ou com linha que já não existe), o acontecimento fica na primeira
  const mine = useMemo(() => {
    if (!all || !saved) return []
    const ids = new Set(saved.map((l) => l.id))
    return all.filter((e) => (e.lineId && ids.has(e.lineId) ? e.lineId : saved[0]?.id) === line?.id)
  }, [all, saved, line?.id])

  const names = useMemo(() => new Map([...(chars ?? []), ...(places ?? [])].map((x) => [x.id, x.name])), [chars, places])
  const query = fold(q.trim())
  const shown = useMemo(() => (!query ? mine : mine.filter((e) =>
    fold([e.title, e.when, e.description, ...[...(e.charIds ?? []), ...(e.placeIds ?? [])].map((id) => names.get(id))].filter(Boolean).join(' ')).includes(query))), [mine, query, names])
  const dated = useMemo(() => shown.filter(isDated).sort((a, b) => startOf(a) - startOf(b)), [shown])
  const whole = useMemo(() => mine.filter(isDated), [mine])
  const undated = useMemo(() => shown.filter((e) => !isDated(e)), [shown])
  const picked = useMemo(() => new Set(sel?.kind === 'ev' ? [sel.id] : sel?.kind === 'grupo' ? sel.ids : []), [sel])
  const onCenter = useCallback((t: number) => setCenter(t), [])

  // depois de salvar, leva a vista até o acontecimento
  useEffect(() => {
    const e = fresh && dated.find((x) => x.id === fresh)
    if (!e) return
    axis.current?.goTo(startOf(e)); setSel({ kind: 'ev', id: e.id }); setFresh(null)
  }, [fresh, dated])

  if (!saved || !all || !chars || !places || !chapters) return null

  /** A primeira linha só é gravada quando a autora cria algo nela. */
  const ensureLine = async (): Promise<TimelineLine> => line ?? repos.timelines.create(ownerId, { bookId, name: DEFAULT_NAME, order: 1, eras: [] })

  const newEvent = (year?: number) => setDraft({ bookId, lineId: line?.id, start: year !== undefined ? { y: year } : undefined })
  const saveEvent = async (data: Partial<TimelineEvent>) => {
    const l = await ensureLine()
    const rec = { ...data, lineId: data.lineId || l.id }
    let id = draft!.id
    if (id) await repos.timeline.update(id, rec)
    else id = (await repos.timeline.create(ownerId, { bookId, title: '', when: '', order: Date.now(), ...rec })).id
    setDraft(null); setQ('')
    if (rec.lineId !== l.id) { setLineSel(rec.lineId); setSel(null) }
    if (data.start) setFresh(id)
    else { setSel(null); toast('Guardado em “Sem data”. Dê um ano para colocá-lo na linha.') }
  }
  const removeEvent = async (id: string) => {
    if (prefs.confirmarExcluir && !window.confirm('Excluir este acontecimento?')) return
    await repos.timeline.remove(id); setDraft(null); setSel(null)
  }
  const saveLine = async (name: string, list: Era[]) => {
    if (lineEdit!.id === 'nova') {
      await ensureLine() // os acontecimentos antigos continuam na primeira linha
      const l = await repos.timelines.create(ownerId, { bookId, name, order: Date.now(), eras: list })
      setLineSel(l.id); setSel(null)
    } else await repos.timelines.update((await ensureLine()).id, { name, eras: list })
    setLineEdit(null)
  }
  const removeLine = async () => {
    const next = saved.find((l) => l.id !== line!.id)!
    const n = mine.length
    if (prefs.confirmarExcluir && !window.confirm(`Excluir a linha “${line!.name}” e suas eras?${n ? ` Os acontecimentos dela (${n}) passam para “${next.name}”.` : ''}`)) return
    for (const e of mine) await repos.timeline.update(e.id, { lineId: next.id }, { silent: true })
    await repos.timelines.remove(line!.id)
    setLineSel(next.id); setSel(null); setLineEdit(null)
  }
  const pickLine = (id: string) => { setLineSel(id); setSel(null) }
  const editLine = (focus?: string) => setLineEdit({ id: line?.id ?? 'primeira', name: line?.name ?? DEFAULT_NAME, eras, focus })

  const here = eraAt(eras, center)
  const eps = 1e-6
  const step = (d: -1 | 1) => {
    // com um acontecimento aberto, anda a partir dele (vários podem dividir o mesmo ano)
    const i = sel?.kind === 'ev' ? dated.findIndex((e) => e.id === sel.id) : -1
    const next = i >= 0 ? dated[i + d] : d > 0 ? dated.find((e) => startOf(e) > center + eps) : dated.findLast((e) => startOf(e) < center - eps)
    if (next) { axis.current?.goTo(startOf(next)); setSel({ kind: 'ev', id: next.id }) }
  }
  const go = () => {
    const y = yearText === null ? NaN : Number(yearText)
    if (yearText?.trim() && Number.isFinite(y)) axis.current?.goTo(y)
    setYearText(null)
  }
  const empty = !mine.length && !eras.length
  const ev = sel?.kind === 'ev' ? mine.find((e) => e.id === sel.id) : undefined
  const era = sel?.kind === 'era' ? eras.find((e) => e.id === sel.id) : undefined
  const group = sel?.kind === 'grupo' ? dated.filter((e) => sel.ids.includes(e.id)) : []
  const panel = !!(ev || era || group.length)

  return (
    <div className="lt">
      <div className="spread lt-head">
        <div className="row lt-lines">
          {(saved.length ? saved : [{ id: '', name: DEFAULT_NAME }]).map((l) => (
            <button key={l.id} className={`chip ${l.id === (line?.id ?? '') ? 'on' : ''}`} aria-pressed={l.id === (line?.id ?? '')} onClick={() => pickLine(l.id)}>{l.name}</button>
          ))}
          <button className="chip" onClick={() => setLineEdit({ id: 'nova', name: '', eras: [] })}>+ Linha</button>
        </div>
        <div className="row">
          {mine.length > 0 && <input className="input lt-search" type="search" value={q} onChange={(e) => { setQ(e.target.value); setSel(null) }} placeholder="Buscar na linha…" aria-label="Buscar acontecimento, personagem ou local" />}
          <Pill size="small" onClick={() => editLine()}>Eras e nome</Pill>
          <Pill variant="primary" size="small" onClick={() => newEvent()}><IconPlus width={16} /> Acontecimento</Pill>
        </div>
      </div>

      {empty ? (
        <Empty title="A história ainda não tem tempo" action={<div className="row"><Pill variant="primary" onClick={() => newEvent()}>Marcar o primeiro acontecimento</Pill><Pill onClick={() => editLine('nova')}>Criar uma era</Pill></div>}>
          Guerras, invenções, cataclismos, nascimentos: marque cada um no ano em que aconteceu e veja a história do seu mundo inteira, em escala.
        </Empty>
      ) : dated.length || eras.length ? (
        <div className={`lt-stage glass ${panel ? 'with-panel' : ''}`}>
          <div className="lt-bar">
            <button className="lt-here" disabled={!here} onClick={() => here && setSel({ kind: 'era', id: here.id })}>
              <i style={{ background: here?.color ?? 'var(--line)' }} /><b className="display">{here?.name ?? 'Fora das eras'}</b>
            </button>
            <form className="row" onSubmit={(e) => { e.preventDefault(); go() }}>
              <button type="button" className="lt-btn" onClick={() => step(-1)} aria-label="Acontecimento anterior" title="Anterior"><IconChevron width={16} style={{ transform: 'rotate(-90deg)' }} /></button>
              <input className="lt-year" type="number" step={1} aria-label="Ir para o ano" title="Ir para o ano" value={yearText ?? Math.floor(center)} onChange={(e) => setYearText(e.target.value)} onBlur={go} />
              <button type="button" className="lt-btn" onClick={() => step(1)} aria-label="Próximo acontecimento" title="Próximo"><IconChevron width={16} style={{ transform: 'rotate(90deg)' }} /></button>
              <span className="lt-sep" />
              <button type="button" className="lt-btn" onClick={() => axis.current?.zoom(1 / 1.8)} aria-label="Afastar" title="Afastar">−</button>
              <button type="button" className="lt-btn" onClick={() => axis.current?.zoom(1.8)} aria-label="Aproximar" title="Aproximar">+</button>
              <button type="button" className="lt-btn txt" onClick={() => axis.current?.fit()}>Ver tudo</button>
            </form>
          </div>

          {panel && (
            <aside className="lt-panel" aria-label="Detalhes">
              <button className="lt-btn lt-close" onClick={() => setSel(null)} aria-label="Fechar detalhes"><IconX width={16} /></button>
              {ev && (
                <>
                  {sel?.kind === 'ev' && sel.from && <button className="chip" onClick={() => setSel({ kind: 'grupo', ids: sel.from! })}>← Voltar à lista</button>}
                  <header>
                    <Emblem kind={ev.icon} color={ev.color} size={60} />
                    <h3 className="display">{ev.title}</h3>
                    <small>{ev.when}</small>
                    {ev.when !== fmtSpan(ev.start, ev.end) && <small className="faint">{fmtSpan(ev.start, ev.end)}</small>}
                  </header>
                  {ev.description ? <p className="lt-text">{ev.description}</p> : <p className="faint">Ainda sem história escrita.</p>}
                  <Links ev={ev} />
                  <Pill size="small" onClick={() => setDraft(ev)}>Editar</Pill>
                </>
              )}
              {era && (
                <>
                  <header>
                    <i className="lt-era-dot" style={{ background: era.color }} />
                    <h3 className="display">{era.name}</h3>
                    <small>Anos {fmtEra(era)}</small>
                  </header>
                  {era.description && <p className="lt-text">{era.description}</p>}
                  <EventList list={dated.filter((e) => startOf(e) < (era.end == null ? Infinity : era.end + 1) && (startOf(e) >= era.start || endOf(e) > era.start))} none="Nenhum acontecimento nesta era." />
                  <div className="row">
                    <Pill size="small" onClick={() => axis.current?.frame(era.start, era.end == null ? Math.max(era.start + 1, ...dated.map(endOf)) : era.end + 1)}>Enquadrar</Pill>
                    <Pill size="small" onClick={() => editLine(era.id)}>Editar</Pill>
                    <Pill size="small" onClick={() => newEvent(era.start)}><IconPlus width={15} /> Acontecimento</Pill>
                  </div>
                </>
              )}
              {group.length > 0 && (
                <>
                  <header><Emblem count={group.length} color={group[0].color} size={52} /><h3 className="display">Acontecimentos próximos</h3></header>
                  <EventList list={group} none="" />
                  {startOf(group.at(-1)!) > startOf(group[0]) && <Pill size="small" onClick={() => { axis.current?.frame(startOf(group[0]), startOf(group.at(-1)!)); setSel(null) }}>Separar com zoom</Pill>}
                </>
              )}
            </aside>
          )}

          <Eixo key={line?.id ?? 'primeira'} ref={axis} events={dated} whole={whole} eras={eras} selected={picked} onCenter={onCenter}
            onEvent={(id) => setSel({ kind: 'ev', id })} onEra={(id) => setSel({ kind: 'era', id })} onGroup={(ids) => setSel({ kind: 'grupo', ids })} onAddAt={newEvent} />
        </div>
      ) : query && !undated.length ? <Empty title="Nada encontrado">Nenhum acontecimento desta linha combina com “{q}”.</Empty> : null}

      {undated.length > 0 && (
        <section className="lt-undated">
          <p className="eyebrow">Sem data ({undated.length})</p>
          <p className="faint">Toque em um deles e informe o ano para colocá-lo na linha.</p>
          <div className="row">{undated.map((e) => <button key={e.id} className="chip" onClick={() => setDraft(e)}>{e.title}{e.when && <small className="faint"> · {e.when}</small>}</button>)}</div>
        </section>
      )}
      {!empty && dated.length > 0 && <p className="faint lt-tip">Arraste para percorrer. Use Ctrl + roda do mouse, ou dois dedos, para aproximar. Dois cliques em um ponto vazio criam um acontecimento ali.</p>}

      <Sheet open={!!draft} onClose={() => setDraft(null)} title={draft?.id ? 'Acontecimento' : 'Novo acontecimento'}>
        {draft && <EventForm key={draft.id ?? 'novo'} draft={draft.id ? draft : { ...draft, lineId: line?.id }} lines={saved} chars={chars} places={places} chapters={chapters} onSave={saveEvent} onRemove={draft.id ? () => removeEvent(draft.id!) : undefined} />}
      </Sheet>
      <Sheet open={!!lineEdit} onClose={() => setLineEdit(null)} title={lineEdit?.id === 'nova' ? 'Nova linha do tempo' : 'Linha do tempo'}>
        {lineEdit && <LineForm name={lineEdit.name} eras={lineEdit.eras} focusEra={lineEdit.focus} onSave={saveLine} onRemove={lineEdit.id !== 'nova' && saved.length > 1 ? removeLine : undefined} />}
      </Sheet>
    </div>
  )

  function EventList({ list, none }: { list: Dated[]; none: string }) {
    if (!list.length) return <p className="faint">{none}</p>
    const from = list.map((x) => x.id)
    return (
      <ul className="lt-list">
        {list.map((e) => <li key={e.id}><button onClick={() => { axis.current?.goTo(startOf(e)); setSel({ kind: 'ev', id: e.id, from: sel?.kind === 'grupo' ? from : undefined }) }}><Emblem kind={e.icon} color={e.color} size={28} /><span><b>{e.title}</b><small>{e.when}</small></span></button></li>)}
      </ul>
    )
  }

  function Links({ ev }: { ev: TimelineEvent }) {
    const cs = chars!.filter((c) => ev.charIds?.includes(c.id))
    const ps = places!.filter((p) => ev.placeIds?.includes(p.id))
    const ch = chapters!.find((c) => c.id === ev.chapterId)
    return (
      <>
        {cs.length > 0 && <div className="lt-links"><p className="eyebrow">Personagens</p>{cs.map((c) => <button key={c.id} className="lt-link" onClick={() => onOpenChar(c.id)}><i style={{ background: c.portrait ? `center/cover url(${c.portrait})` : c.color }}>{c.portrait ? '' : c.name.slice(0, 1)}</i>{c.name}</button>)}</div>}
        {ps.length > 0 && <div className="lt-links"><p className="eyebrow">Locais</p>{ps.map((p) => <button key={p.id} className="lt-link" onClick={onOpenPlaces}><IconPin width={18} />{p.name}</button>)}</div>}
        {ch && <div className="lt-links"><p className="eyebrow">Capítulo</p><button className="lt-link" onClick={() => onOpenChapter(ch.id)}><IconQuill width={18} />{ch.title}</button></div>}
      </>
    )
  }
}
