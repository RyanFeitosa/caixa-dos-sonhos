import { useState } from 'react'
import type { Chapter, Character, Era, Place, StoryDate, TimelineEvent, TimelineLine } from '../../../lib/db'
import { uid } from '../../../lib/db'
import { Field, Pill } from '../../../components/ui'
import { IconPlus, IconTrash } from '../../../components/icons'
import { fmtSpan, guessYear, toEndNum, toNum } from './time'
import { Emblem, KINDS, TINTS } from './kinds'

type DateText = { y: string; m: string; d: string }
const toText = (d?: StoryDate | null): DateText => ({ y: d ? String(d.y) : '', m: d?.m ? String(d.m) : '', d: d?.d ? String(d.d) : '' })
const int = (s: string) => (/^\s*-?\d+\s*$/.test(s) ? Number(s) : null)

/** Lê a data digitada. `null` = vazia; texto = mensagem de erro. */
function readDate(t: DateText, what: string): StoryDate | null | string {
  if (!t.y.trim()) return t.m || t.d ? `Diga o ano em “${what}”.` : null
  const y = int(t.y)
  if (y === null) return `O ano em “${what}” precisa ser um número inteiro.`
  const out: StoryDate = { y }
  if (t.m.trim()) { const m = int(t.m); if (m === null || m < 1 || m > 12) return `O mês em “${what}” vai de 1 a 12.`; out.m = m }
  if (t.d.trim()) {
    if (!out.m) return `Para usar o dia em “${what}”, diga também o mês.`
    const d = int(t.d); if (d === null || d < 1 || d > 31) return `O dia em “${what}” vai de 1 a 31.`; out.d = d
  }
  return out
}

function DateFields({ label, value, onChange }: { label: string; value: DateText; onChange: (v: DateText) => void }) {
  const f = (k: keyof DateText, ph: string) => (
    <input className="input" type="number" step={1} value={value[k]} placeholder={ph} aria-label={`${label}: ${ph.toLowerCase()}`} onChange={(e) => onChange({ ...value, [k]: e.target.value })} />
  )
  return <div className="field"><span>{label}</span><div className="lt-date">{f('y', 'Ano')}{f('m', 'Mês')}{f('d', 'Dia')}</div></div>
}

function Picks<T extends { id: string; name: string }>({ label, items, value, onChange, empty }: { label: string; items: T[]; value: string[]; onChange: (v: string[]) => void; empty: string }) {
  return (
    <div className="field">
      <span>{label}</span>
      {items.length === 0 ? <small className="faint">{empty}</small> : (
        <div className="lt-picks">
          {items.map((i) => {
            const on = value.includes(i.id)
            return <button key={i.id} type="button" className={`chip ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== i.id) : [...value, i.id])}>{i.name}</button>
          })}
        </div>
      )}
    </div>
  )
}

/** Rascunho: um acontecimento novo só é gravado ao salvar. */
export type EventDraft = Partial<TimelineEvent> & { bookId: string }

export function EventForm({ draft, lines, chars, places, chapters, onSave, onRemove }: {
  draft: EventDraft; lines: TimelineLine[]; chars: Character[]; places: Place[]; chapters: Chapter[]
  onSave: (data: Partial<TimelineEvent>) => void; onRemove?: () => void
}) {
  const guess = !draft.start && draft.when ? guessYear(draft.when) : null
  const auto = fmtSpan(draft.start, draft.end)
  const [title, setTitle] = useState(draft.title ?? '')
  const [start, setStart] = useState<DateText>(guess !== null ? toText({ y: guess }) : toText(draft.start))
  const [end, setEnd] = useState<DateText>(toText(draft.end))
  const [when, setWhen] = useState(draft.when && draft.when !== auto ? draft.when : '')
  const [description, setDescription] = useState(draft.description ?? '')
  const [icon, setIcon] = useState(draft.icon ?? 'marco')
  const [color, setColor] = useState(draft.color ?? TINTS[0])
  const [charIds, setCharIds] = useState(draft.charIds ?? [])
  const [placeIds, setPlaceIds] = useState(draft.placeIds ?? [])
  const [chapterId, setChapterId] = useState(draft.chapterId ?? '')
  const [lineId, setLineId] = useState(draft.lineId ?? lines[0]?.id ?? '')
  const [err, setErr] = useState('')

  const submit = () => {
    const s = readDate(start, 'Começa'); if (typeof s === 'string') return setErr(s)
    const e = readDate(end, 'Termina'); if (typeof e === 'string') return setErr(e)
    if (!title.trim()) return setErr('Dê um nome ao acontecimento.')
    if (e && !s) return setErr('Diga quando começa antes de dizer quando termina.')
    if (s && e && toEndNum(e) <= toNum(s)) return setErr('O fim está antes do começo.')
    onSave({
      title: title.trim(), start: s, end: e, when: when.trim() || fmtSpan(s, e), description, icon, color, charIds, placeIds,
      chapterId: chapterId || null, lineId: lineId || null, ...(s ? { order: toNum(s) } : {}),
    })
  }
  return (
    <form className="stack lt-form" onSubmit={(e) => { e.preventDefault(); submit() }}>
      <Field label="O que aconteceu"><input className="input" autoFocus={!draft.id} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="A queda da cidadela" /></Field>
      <DateFields label="Começa" value={start} onChange={setStart} />
      <DateFields label="Termina (opcional, para algo que durou)" value={end} onChange={setEnd} />
      <small className="faint">Só o ano é necessário. Use ano negativo para antes do marco zero da sua história.</small>
      <Field label="Data por extenso (opcional)"><input className="input" value={when} onChange={(e) => setWhen(e.target.value)} placeholder="Verão do ano 312 da Era das Cinzas" /></Field>
      <div className="field">
        <span>Emblema</span>
        <div className="lt-kinds">
          {KINDS.map((k) => <button key={k.id} type="button" className={icon === k.id ? 'on' : ''} aria-pressed={icon === k.id} onClick={() => setIcon(k.id)}><Emblem kind={k.id} color={color} size={30} /><small>{k.label}</small></button>)}
        </div>
      </div>
      <div className="row" role="group" aria-label="Cor">{TINTS.map((c) => <button key={c} type="button" className={`swatch-btn ${color === c ? 'on' : ''}`} style={{ background: c }} aria-label={`Cor ${c}`} aria-pressed={color === c} onClick={() => setColor(c)} />)}</div>
      <Field label="História"><textarea className="textarea" rows={6} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="O que mudou no mundo depois disso?" /></Field>
      <Picks label="Personagens" items={chars} value={charIds} onChange={setCharIds} empty="Nenhuma ficha de personagem ainda." />
      <Picks label="Locais" items={places} value={placeIds} onChange={setPlaceIds} empty="Nenhum local cadastrado ainda." />
      <div className="grid-2">
        <Field label="Capítulo"><select className="select" value={chapterId} onChange={(e) => setChapterId(e.target.value)}><option value="">Nenhum</option>{chapters.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select></Field>
        {lines.length > 1 && <Field label="Linha do tempo"><select className="select" value={lineId} onChange={(e) => setLineId(e.target.value)}>{lines.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></Field>}
      </div>
      {err && <p className="error" role="alert">{err}</p>}
      <div className="spread"><Pill variant="primary" type="submit">Salvar</Pill>{onRemove && <Pill variant="danger" size="small" type="button" onClick={onRemove}>Excluir</Pill>}</div>
    </form>
  )
}

type EraText = Omit<Era, 'start' | 'end'> & { start: string; end: string }

export function LineForm({ name: name0, eras: eras0, focusEra, onSave, onRemove }: {
  name: string; eras: Era[]; focusEra?: string; onSave: (name: string, eras: Era[]) => void; onRemove?: () => void
}) {
  const [name, setName] = useState(name0)
  const [eras, setEras] = useState<EraText[]>(() => {
    const list = eras0.map((e) => ({ ...e, start: String(e.start), end: e.end == null ? '' : String(e.end) }))
    return focusEra === 'nova' ? [...list, blank(list)] : list
  })
  const [err, setErr] = useState('')
  function blank(list: EraText[]): EraText {
    const last = list.at(-1)
    return { id: uid(), name: '', color: TINTS[(list.length + 1) % TINTS.length], start: last?.end ? String(Number(last.end) + 1) : '', end: '', description: '' }
  }
  const set = (id: string, p: Partial<EraText>) => setEras((l) => l.map((e) => (e.id === id ? { ...e, ...p } : e)))
  const submit = () => {
    if (!name.trim()) return setErr('Dê um nome à linha do tempo.')
    const out: Era[] = []
    for (const e of eras) {
      const label = e.name.trim() || 'sem nome'
      const s = int(e.start), f = e.end.trim() ? int(e.end) : null
      if (!e.name.trim()) return setErr('Há uma era sem nome.')
      if (s === null) return setErr(`Diga em que ano começa a era “${label}”.`)
      if (e.end.trim() && f === null) return setErr(`O último ano da era “${label}” precisa ser um número inteiro.`)
      if (f !== null && f < s) return setErr(`A era “${label}” termina antes de começar.`)
      out.push({ ...e, name: label, start: s, end: f })
    }
    onSave(name.trim(), out.sort((a, b) => a.start - b.start))
  }
  return (
    <form className="stack lt-form" onSubmit={(e) => { e.preventDefault(); submit() }}>
      <Field label="Nome da linha"><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="História do mundo, Guerra dos Sete…" /></Field>
      <div className="spread"><b className="display">Eras</b><Pill size="small" type="button" onClick={() => setEras((l) => [...l, blank(l)])}><IconPlus width={15} /> Era</Pill></div>
      {eras.length === 0 && <p className="muted" style={{ margin: 0 }}>As eras pintam o eixo do tempo: a Era dos Deuses, os Anos de Cinza, o Verão da Guerra…</p>}
      {eras.map((e) => (
        <fieldset key={e.id} className="lt-era-edit" style={{ borderLeftColor: e.color }}>
          <div className="lt-era-top">
            <input type="color" value={e.color} onChange={(x) => set(e.id, { color: x.target.value })} aria-label="Cor da era" />
            <input className="input" autoFocus={!e.name || e.id === focusEra} value={e.name} onChange={(x) => set(e.id, { name: x.target.value })} placeholder="Nome da era" aria-label="Nome da era" />
            <button type="button" className="pill small icon ghost" aria-label={`Excluir era ${e.name}`} onClick={() => setEras((l) => l.filter((x) => x.id !== e.id))}><IconTrash width={15} /></button>
          </div>
          <div className="grid-2">
            <Field label="Primeiro ano"><input className="input" type="number" step={1} value={e.start} onChange={(x) => set(e.id, { start: x.target.value })} /></Field>
            <Field label="Último ano"><input className="input" type="number" step={1} value={e.end} onChange={(x) => set(e.id, { end: x.target.value })} placeholder="em curso" /></Field>
          </div>
          <textarea className="textarea" rows={2} value={e.description ?? ''} onChange={(x) => set(e.id, { description: x.target.value })} placeholder="Como era o mundo nessa era?" aria-label="Descrição da era" />
        </fieldset>
      ))}
      {err && <p className="error" role="alert">{err}</p>}
      <div className="spread"><Pill variant="primary" type="submit">Salvar</Pill>{onRemove && <Pill variant="danger" size="small" type="button" onClick={onRemove}>Excluir linha</Pill>}</div>
    </form>
  )
}
