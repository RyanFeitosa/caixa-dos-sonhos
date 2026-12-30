import { useLiveQuery } from 'dexie-react-hooks'
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { repos } from '../../lib/repository'
import { uid, type LegendKind, type Plot, type PlotCard, type PlotLink, type StoryDate, type TimelineEvent } from '../../lib/db'
import { buildEnts, openFicha, searchEnts, type Ent } from '../../lib/mundo'
import { fmtSpan } from '../universo/tempo/time'
import { Pill, readImage, useToast } from '../../components/ui'
import { IconBoard, IconFocus, IconImage, IconLink, IconPlus, IconRedo, IconText, IconTrash, IconUndo, IconUser, IconX } from '../../components/icons'
import { LADOS, arranjar, fio, fioSolto, type Caixa, type Lado } from './fios'

const LEGENDA: LegendKind[] = [
  { name: 'Causa', color: '#d6a545' }, { name: 'Consequência', color: '#6f9ae0' }, { name: 'Conflito', color: '#dc5360' },
  { name: 'Revelação', color: '#a17bd8' }, { name: 'Ao mesmo tempo', color: '#58b08a', dashed: true },
]
const CORES = ['#d6a545', '#dc5360', '#58b08a', '#6f9ae0', '#a17bd8', '#e0853f', '#9a8c78']
const LARG: Record<PlotCard['type'], number> = { card: 240, ficha: 210, img: 250, text: 250 }
const TIPO = { personagem: 'characters', local: 'places', ficha: 'entries' } as const
type Tabela = NonNullable<PlotCard['ref']>['table']
const ENT_DE: Record<Tabela, Ent['type']> = { characters: 'personagem', places: 'local', entries: 'ficha' }
interface View { x: number; y: number; k: number }
interface Doc { cards: PlotCard[]; links: PlotLink[] }
type Sel = { t: 'card' | 'link'; id: string } | null
const minmax = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/* ---------- Abas de quadros ---------- */

export function QuadrosDeEnredo({ bookId, ownerId }: { bookId: string; ownerId: string }) {
  const toast = useToast()
  const plots = useLiveQuery(async () => (await repos.plots.listByBook(bookId)).sort((a, b) => a.order - b.order), [bookId])
  const key = `cds:enredo-quadro:${bookId}`
  const [id, setIdRaw] = useState(() => localStorage.getItem(key) ?? '')
  const [nome, setNome] = useState<string | null>(null)
  const setId = (v: string) => { setIdRaw(v); try { localStorage.setItem(key, v) } catch { /* */ } }
  if (!plots) return null
  const cur = plots.find((p) => p.id === id) ?? plots[0]

  const criar = async (tresAtos = false) => {
    const cards: PlotCard[] = tresAtos
      ? ['Situação inicial', 'O que muda tudo', 'Ponto sem volta', 'Pior momento', 'Confronto final', 'Novo equilíbrio'].map((title, i) => ({ id: uid(), type: 'card', x: (i % 3) * 330, y: Math.floor(i / 3) * 230, title, text: '', color: CORES[[3, 0, 5, 1, 1, 2][i]] }))
      : []
    const links: PlotLink[] = cards.slice(1).map((c, i) => ({ id: uid(), from: cards[i].id, to: c.id, kind: 'Causa' }))
    const n = await repos.plots.create(ownerId, { bookId, name: plots.length ? `Quadro ${plots.length + 1}` : 'Enredo principal', order: Date.now(), cards, links, legend: LEGENDA })
    setId(n.id)
  }
  const excluir = async (p: Plot) => {
    if (p.cards.length && !confirm(`Excluir o quadro “${p.name}” e os ${p.cards.length} cards dele?`)) return
    await repos.plots.remove(p.id)
    toast(`Quadro “${p.name}” excluído.`)
  }
  const renomear = async (p: Plot) => {
    const v = nome?.trim()
    setNome(null)
    if (v && v !== p.name) await repos.plots.update(p.id, { name: v })
  }

  if (!cur) return (
    <div className="en-vazio">
      <h2 className="display">Veja a história inteira de uma vez</h2>
      <p>Ponha cada acontecimento em um card e ligue um ao outro com fios: o que causou, o que veio depois, onde está o conflito.</p>
      <div className="row"><Pill variant="primary" onClick={() => void criar(true)}>Começar com três atos</Pill><Pill onClick={() => void criar()}>Quadro em branco</Pill></div>
    </div>
  )
  return (
    <>
      <div className="en-abas" role="tablist" aria-label="Quadros">
        {plots.map((p) => {
          const on = p.id === cur.id
          return (
            <div key={p.id} className={on ? 'on' : ''}>
              {on && nome !== null
                ? <input autoFocus aria-label="Nome do quadro" value={nome} onChange={(e) => setNome(e.target.value)} onFocus={(e) => e.target.select()} onBlur={() => void renomear(p)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') setNome(null) }} />
                : <button role="tab" aria-selected={on} title={on ? 'Clique para renomear' : undefined} onClick={() => (on ? setNome(p.name) : setId(p.id))}>{p.name}</button>}
              {on && nome === null && <button className="x" aria-label={`Excluir o quadro ${p.name}`} onClick={() => void excluir(p)}><IconX width={13} /></button>}
            </div>
          )
        })}
        <button className="mais" aria-label="Novo quadro" title="Novo quadro" onClick={() => void criar()}><IconPlus width={16} /></button>
      </div>
      <Tela key={cur.id} plot={cur} bookId={bookId} ownerId={ownerId} />
    </>
  )
}

/* ---------- Um card ---------- */

interface CardProps {
  c: PlotCard; ent?: Ent; evento?: TimelineEvent; on: boolean; alvo: boolean; edit: boolean
  onText: (id: string, patch: Partial<PlotCard>) => void
  onQuando: (id: string) => void
}
/** Área de texto que cresce junto com o que se escreve. */
function Cresce({ value, onChange, ...rest }: { value: string; onChange: (v: string) => void } & Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange' | 'value'>) {
  const ref = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => { const t = ref.current!; t.style.height = '0'; t.style.height = `${t.scrollHeight}px` }, [value])
  return <textarea ref={ref} rows={1} value={value} onChange={(e) => onChange(e.target.value)} onFocus={(e) => { const n = e.target.value.length; e.target.setSelectionRange(n, n) }} {...rest} />
}

const Card = memo(function Card({ c, ent, evento, on, alvo, edit, onText, onQuando }: CardProps) {
  const cor = c.color ?? ent?.color ?? '#9a8c78'
  const foto = c.type === 'img' ? c.image : ent?.image
  const titulo = c.type === 'ficha' ? ent?.name ?? 'Ficha excluída' : c.title
  return (
    <article data-card={c.id} className={`ec t-${c.type} ${on ? 'on' : ''} ${alvo ? 'alvo' : ''} ${edit ? 'edit' : ''}`} tabIndex={0} aria-label={titulo || c.text || 'Card'}
      style={{ transform: `translate(${c.x}px, ${c.y}px)`, width: LARG[c.type], '--c': cor } as CSSProperties}>
      {c.type === 'ficha' && <div className="ec-foto">{foto ? <img src={foto} alt="" draggable={false} /> : <span>{(titulo ?? '?')[0]}</span>}</div>}
      {c.type === 'img' && foto && <img className="ec-img" src={foto} alt={c.title ?? ''} draggable={false} />}
      <div className="ec-corpo">
        {c.type !== 'text' && (edit && c.type !== 'ficha'
          ? <Cresce className="ec-t" autoFocus aria-label="Título" placeholder={c.type === 'img' ? 'Legenda' : 'O que acontece?'} value={c.title ?? ''} onChange={(v) => onText(c.id, { title: v.replace(/\n/g, ' ') })} />
          : (titulo || c.type === 'card') && <h3 className={titulo ? '' : 'nada'}>{titulo || 'Sem título'}</h3>)}
        {c.type === 'ficha' && ent?.sub && <small>{ent.sub}</small>}
        {c.type !== 'img' && (edit
          ? <Cresce className="ec-x" autoFocus={c.type !== 'card'} aria-label="Texto" placeholder={c.type === 'ficha' ? 'O papel dela nesta parte' : 'Detalhes'} value={c.text ?? ''} onChange={(v) => onText(c.id, { text: v })} />
          : c.text ? <p>{c.text}</p> : c.type === 'text' && <p className="nada">Texto vazio</p>)}
        {c.type === 'card' && (evento || on) && <button className={`ec-quando ${evento ? 'tem' : ''}`} onClick={() => onQuando(c.id)}>{evento ? fmtSpan(evento.start, evento.end) || evento.when || 'Sem data' : '+ Quando'}</button>}
      </div>
      {LADOS.map((l) => <i key={l} className={`porta p${l}`} data-porta={l} aria-hidden />)}
    </article>
  )
})

/* ---------- O quadro ---------- */

function Tela({ plot, bookId, ownerId }: { plot: Plot; bookId: string; ownerId: string }) {
  const toast = useToast()
  const [doc, setDoc] = useState<Doc>({ cards: plot.cards, links: plot.links })
  const [legend, setLegend] = useState<LegendKind[]>(plot.legend?.length ? plot.legend : LEGENDA)
  const [kind, setKind] = useState(legend[0].name)
  const [sel, setSel] = useState<Sel>(null)
  const [edit, setEdit] = useState<string | null>(null)
  const [quando, setQuando] = useState<string | null>(null)
  const [ligando, setLigando] = useState<string | null>(null)
  const [solto, setSolto] = useState<string | null>(null)
  const [alvo, setAlvo] = useState<string | null>(null)
  const [guias, setGuias] = useState<{ x?: number; y?: number }>({})
  const [fichas, setFichas] = useState(false)
  const [leg, setLeg] = useState(() => window.innerWidth > 760)
  const [legEdit, setLegEdit] = useState(false)
  const [cheia, setCheia] = useState(false)
  const [zoom, setZoom] = useState(100)
  const [fantasma, setFantasma] = useState<{ x: number; y: number; t: string } | null>(null)
  const [, setPasso] = useState(0)
  const past = useRef<Doc[]>([]), future = useRef<Doc[]>([])
  const last = useRef({ tag: '', at: 0 })
  const live = useRef(doc)
  const box = useRef<HTMLDivElement>(null), mundo = useRef<HTMLDivElement>(null), arquivo = useRef<HTMLInputElement>(null)
  const view = useRef<View>({ x: 60, y: 60, k: 1 })
  const [altura, setAltura] = useState<Record<string, number>>({})
  const alturas = useRef(altura)
  const anim = useRef(0)

  const chars = useLiveQuery(() => repos.characters.listByBook(bookId), [bookId])
  const places = useLiveQuery(() => repos.places.listByBook(bookId), [bookId])
  const entries = useLiveQuery(() => repos.entries.listByBook(bookId), [bookId])
  const eventos = useLiveQuery(() => repos.timeline.listByBook(bookId), [bookId])
  const ents = useMemo(() => buildEnts(chars ?? [], places ?? [], entries ?? []), [chars, places, entries])
  const entPor = useMemo(() => new Map(ents.map((e) => [`${TIPO[e.type]}:${e.id}`, e])), [ents])
  const evPor = useMemo(() => new Map((eventos ?? []).map((e) => [e.id, e])), [eventos])
  const evRef = useRef(evPor)
  useEffect(() => { evRef.current = evPor }, [evPor])

  /* gravação: espera a mão parar e grava o que faltar ao sair */
  const pend = useRef<{ t?: number; patch: Partial<Plot> | null }>({ patch: null })
  const gravar = useCallback(() => {
    window.clearTimeout(pend.current.t)
    const patch = pend.current.patch
    if (!patch) return
    pend.current.patch = null
    void repos.plots.update(plot.id, patch)
    // o título do card e o do acontecimento na linha do tempo andam juntos
    for (const c of patch.cards ?? []) {
      const ev = c.eventId ? evRef.current.get(c.eventId) : undefined
      if (ev && c.title?.trim() && ev.title !== c.title.trim()) void repos.timeline.update(ev.id, { title: c.title.trim() }, { silent: true })
    }
  }, [plot.id])
  const agendar = useCallback((patch: Partial<Plot>) => {
    pend.current.patch = { ...pend.current.patch, ...patch }
    window.clearTimeout(pend.current.t)
    pend.current.t = window.setTimeout(gravar, 350)
  }, [gravar])
  useEffect(() => {
    window.addEventListener('pagehide', gravar)
    return () => { window.removeEventListener('pagehide', gravar); cancelAnimationFrame(anim.current); gravar() }
  }, [gravar])

  const por = useCallback((d: Doc) => { live.current = d; setDoc(d) }, [])
  /** Muda o quadro guardando o passo anterior. Mudanças seguidas com a mesma etiqueta viram um passo só. */
  const mudar = useCallback((fn: (d: Doc) => Doc, tag = '') => {
    const now = Date.now()
    if (!tag || last.current.tag !== tag || now - last.current.at > 1500) { past.current = [...past.current.slice(-79), live.current]; future.current = [] }
    last.current = { tag, at: now }
    const d = fn(live.current)
    por(d); agendar({ cards: d.cards, links: d.links }); setPasso((n) => n + 1)
  }, [por, agendar])
  const voltar = useCallback((de: { current: Doc[] }, para: { current: Doc[] }) => {
    const d = de.current.at(-1)
    if (!d) return
    cancelAnimationFrame(anim.current)
    de.current = de.current.slice(0, -1); para.current = [...para.current, live.current]
    last.current.tag = ''
    por(d); agendar({ cards: d.cards, links: d.links }); setPasso((n) => n + 1); setSel(null); setEdit(null)
  }, [por, agendar])

  /* vista: vai direto ao elemento, sem passar pelo React a cada quadro */
  const aplicar = useCallback((v: View, suave = false) => {
    view.current = v
    const m = mundo.current, b = box.current
    if (!m || !b) return
    m.style.transition = suave && !calmo() ? 'transform .32s cubic-bezier(.2,.8,.2,1)' : 'none'
    m.style.transform = `translate(${v.x}px, ${v.y}px) scale(${v.k})`
    b.style.setProperty('--k', String(v.k))
    b.style.backgroundPosition = `${v.x}px ${v.y}px`
    b.style.backgroundSize = `${28 * v.k}px ${28 * v.k}px`
    setZoom(Math.round(v.k * 100))
  }, [])
  const caixa = useCallback((c: PlotCard): Caixa => ({ x: c.x, y: c.y, w: LARG[c.type], h: alturas.current[c.id] ?? 90 }), [])
  const enquadrar = useCallback((suave = true, cards = live.current.cards) => {
    const b = box.current
    if (!b) return
    if (!cards.length) return aplicar({ x: b.clientWidth / 2 - 120, y: b.clientHeight / 2 - 60, k: 1 }, suave)
    const cs = cards.map(caixa)
    const x0 = Math.min(...cs.map((c) => c.x)), y0 = Math.min(...cs.map((c) => c.y)), x1 = Math.max(...cs.map((c) => c.x + c.w)), y1 = Math.max(...cs.map((c) => c.y + c.h))
    const largo = b.clientWidth > 760
    const l = largo ? 104 : 20, r = largo && b.querySelector('.en-legenda.aberta') ? 216 : 24, t = largo ? 70 : 64, f = largo ? 70 : 140
    const cabe = minmax(Math.min((b.clientWidth - l - r) / (x1 - x0), (b.clientHeight - t - f) / (y1 - y0)), 0.2, 1.1)
    // ao abrir, letra legível vale mais do que ver tudo; o botão da porcentagem mostra tudo
    if (!suave && cabe < 0.6) return aplicar({ k: 0.7, x: l + 6 - x0 * 0.7, y: t + 6 - y0 * 0.7 })
    const k = cabe
    aplicar({ k, x: l + (b.clientWidth - l - r - (x1 - x0) * k) / 2 - x0 * k, y: t + (b.clientHeight - t - f - (y1 - y0) * k) / 2 - y0 * k }, suave)
  }, [aplicar, caixa])
  const zoomEm = useCallback((k: number, cx: number, cy: number, suave = false) => {
    const v = view.current, nk = minmax(k, 0.2, 2.5)
    aplicar({ k: nk, x: cx - ((cx - v.x) / v.k) * nk, y: cy - ((cy - v.y) / v.k) * nk }, suave)
  }, [aplicar])
  const zoomBotao = (f: number) => { const b = box.current!; zoomEm(view.current.k * f, b.clientWidth / 2, b.clientHeight / 2, true) }

  /* mede os cards para os fios chegarem nas bordas certas */
  const ro = useRef<ResizeObserver | null>(null)
  useLayoutEffect(() => {
    const m = mundo.current!
    ro.current ??= new ResizeObserver((es) => {
      const next = { ...alturas.current }
      let mudou = false
      for (const e of es) { const el = e.target as HTMLElement, id = el.dataset.card!, h = el.offsetHeight; if (h && next[id] !== h) { next[id] = h; mudou = true } }
      if (mudou) { alturas.current = next; setAltura(next) }
    })
    ro.current.disconnect()
    const next: Record<string, number> = {}
    m.querySelectorAll<HTMLElement>('[data-card]').forEach((el) => { next[el.dataset.card!] = el.offsetHeight; ro.current!.observe(el) })
    alturas.current = next
    setAltura(next)
  }, [doc.cards.length])
  useEffect(() => () => ro.current?.disconnect(), [])
  const aberto = useRef(false)
  const vistaKey = `cds:enredo-vista:${plot.id}`
  useLayoutEffect(() => {
    if (aberto.current) return
    aberto.current = true
    try { const v = JSON.parse(localStorage.getItem(vistaKey) ?? '') as View; if (v.k) return aplicar(v) } catch { /* primeira vez */ }
    enquadrar(false)
  }, [enquadrar, aplicar, vistaKey])
  useEffect(() => {
    const guarda = () => { try { localStorage.setItem(vistaKey, JSON.stringify(view.current)) } catch { /* */ } }
    window.addEventListener('pagehide', guarda)
    return () => { window.removeEventListener('pagehide', guarda); guarda() }
  }, [vistaKey])
  const alternarCheia = (v: boolean) => { if (v === cheia) return; setCheia(v); setTimeout(() => enquadrar(true), 60) }

  const local = (e: { clientX: number; clientY: number }) => { const r = box.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top } }
  const noMundo = (p: { x: number; y: number }) => { const v = view.current; return { x: (p.x - v.x) / v.k, y: (p.y - v.y) / v.k } }

  useEffect(() => {
    const el = box.current!
    const roda = (e: WheelEvent) => {
      if ((e.target as HTMLElement).closest('.en-ui')) return
      e.preventDefault()
      const p = local(e)
      // rolagem de dois dedos no touchpad passeia; roda do mouse e pinça aproximam
      const passeia = !e.ctrlKey && !e.metaKey && e.deltaMode === 0 && (e.deltaX !== 0 || Math.abs(e.deltaY) < 50)
      if (passeia) aplicar({ ...view.current, x: view.current.x - e.deltaX, y: view.current.y - e.deltaY })
      else zoomEm(view.current.k * Math.exp(-minmax(e.deltaMode ? e.deltaY * 30 : e.deltaY, -120, 120) * (e.ctrlKey ? 0.008 : 0.0016)), p.x, p.y)
    }
    el.addEventListener('wheel', roda, { passive: false })
    return () => el.removeEventListener('wheel', roda)
  }, [aplicar, zoomEm])

  /* ---------- ações ---------- */
  const corDe = (n: string) => legend.find((l) => l.name === n) ?? { name: n, color: '#9a8c78' }
  const ligar = useCallback((from: string, to: string) => {
    if (from === to) return
    if (live.current.links.some((l) => (l.from === from && l.to === to) || (l.from === to && l.to === from))) { toast('Esses cards já estão ligados. Toque no fio para mudar a ligação.'); return }
    const id = uid()
    mudar((d) => ({ ...d, links: [...d.links, { id, from, to, kind }] }))
    setSel({ t: 'link', id }); setEdit(null)
  }, [kind, mudar, toast])
  const centro = () => { const b = box.current!; return noMundo({ x: b.clientWidth / 2, y: b.clientHeight / 2 }) }
  const criar = (dados: Omit<PlotCard, 'id' | 'x' | 'y'>, at?: { x: number; y: number }, de?: string) => {
    const p = at ?? centro(), id = uid()
    let x = Math.round(p.x - LARG[dados.type] / 2), y = Math.round(p.y - (at ? 20 : 45))
    if (!at) while (live.current.cards.some((c) => Math.abs(c.x - x) < 16 && Math.abs(c.y - y) < 16)) { x += 26; y += 26 }
    mudar((d) => ({ cards: [...d.cards, { ...dados, id, x, y }], links: de ? [...d.links, { id: uid(), from: de, to: id, kind }] : d.links }))
    setSel({ t: 'card', id })
    if (dados.type === 'card' || dados.type === 'text') setEdit(id)
  }
  const novo = (t: string, at?: { x: number; y: number }) => {
    if (t === 'card') criar({ type: 'card', title: '', text: '' }, at)
    if (t === 'text') criar({ type: 'text', text: '' }, at)
    if (t === 'ficha') { onde.current = at; setFichas(true) }
    if (t === 'img') { onde.current = at; arquivo.current?.click() }
  }
  const onde = useRef<{ x: number; y: number } | undefined>(undefined)
  const porImagem = async (f?: File, at?: { x: number; y: number }) => {
    if (!f) return
    try { criar({ type: 'img', image: await readImage(f, 900), title: '' }, at) } catch { toast('Não consegui abrir essa imagem.') }
  }
  const trocar = useCallback((id: string, patch: Partial<PlotCard>, tag?: string) => mudar((d) => ({ ...d, cards: d.cards.map((c) => (c.id === id ? { ...c, ...patch } : c)) }), tag), [mudar])
  const onText = useCallback((id: string, patch: Partial<PlotCard>) => trocar(id, patch, `texto:${id}:${Object.keys(patch)}`), [trocar])
  const onQuando = useCallback((id: string) => { setSel({ t: 'card', id }); setEdit(null); setQuando(id) }, [])
  const duplicar = (id: string) => {
    const c = live.current.cards.find((x) => x.id === id)
    if (!c) return
    const n = uid()
    mudar((d) => ({ ...d, cards: [...d.cards, { ...c, id: n, x: c.x + 28, y: c.y + 28, eventId: null }] }))
    setSel({ t: 'card', id: n })
  }
  const excluir = (s: NonNullable<Sel>) => {
    mudar((d) => (s.t === 'link' ? { ...d, links: d.links.filter((l) => l.id !== s.id) } : { cards: d.cards.filter((c) => c.id !== s.id), links: d.links.filter((l) => l.from !== s.id && l.to !== s.id) }))
    setSel(null); setEdit(null); setQuando(null)
  }
  const mudarLink = (id: string, patch: Partial<PlotLink>, tag?: string) => mudar((d) => ({ ...d, links: d.links.map((l) => (l.id === id ? { ...l, ...patch } : l)) }), tag)
  const arrumar = () => {
    const d = live.current
    if (d.cards.length < 2) return
    const alvoPos = arranjar(d.cards, d.links, (id) => { const c = d.cards.find((x) => x.id === id)!; return caixa(c) })
    const fim = d.cards.map((c) => ({ ...c, ...alvoPos.get(c.id) }))
    mudar(() => ({ ...d, cards: fim })) // já guarda o resultado; a animação é só na tela
    enquadrar(true, fim)
    if (calmo()) return
    const t0 = performance.now()
    const passo = (t: number) => {
      const p = Math.min(1, (t - t0) / 380), e = 1 - (1 - p) ** 3
      setDoc({ ...d, cards: p < 1 ? d.cards.map((c, i) => ({ ...c, x: c.x + (fim[i].x - c.x) * e, y: c.y + (fim[i].y - c.y) * e })) : fim })
      if (p < 1) anim.current = requestAnimationFrame(passo)
    }
    cancelAnimationFrame(anim.current)
    anim.current = requestAnimationFrame(passo)
  }
  const salvarQuando = async (id: string, start: StoryDate | null) => {
    const c = live.current.cards.find((x) => x.id === id), ev = c?.eventId ? evPor.get(c.eventId) : undefined
    setQuando(null)
    if (!c) return
    if (!start) {
      if (ev) { await repos.timeline.remove(ev.id); toast('O card saiu da linha do tempo.') }
      trocar(id, { eventId: null })
    } else if (ev) await repos.timeline.update(ev.id, { start })
    else {
      const n = await repos.timeline.create(ownerId, { bookId, title: c.title?.trim() || 'Sem título', when: '', order: Date.now(), start, description: c.text ?? '', color: c.color })
      trocar(id, { eventId: n.id })
      toast('Pronto. Ele também aparece na aba Linha do tempo.')
    }
  }

  /* ---------- gestos ---------- */
  type Gesto =
    | { t: 'pan'; x: number; y: number; v: View }
    | { t: 'pinca'; d: number; cx: number; cy: number; v: View }
    | { t: 'card'; id: string; x: number; y: number; cx: number; cy: number; andou: boolean; era: boolean; toque: boolean }
    | { t: 'fio'; id: string; lado: Lado; andou: boolean }
  const dedos = useRef(new Map<number, { x: number; y: number }>())
  const gesto = useRef<Gesto | null>(null)
  const cardEm = (e: { clientX: number; clientY: number }) => (document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-card]') as HTMLElement | null)?.dataset.card

  const desce = (e: React.PointerEvent) => {
    const el = e.target as HTMLElement
    if (el.closest('.en-ui') || e.button > 1) return
    cancelAnimationFrame(anim.current)
    if (live.current !== doc) setDoc(live.current)
    const p = local(e)
    dedos.current.set(e.pointerId, p)
    if (dedos.current.size === 2) {
      const [a, b] = [...dedos.current.values()]
      gesto.current = { t: 'pinca', d: Math.hypot(a.x - b.x, a.y - b.y) || 1, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, v: view.current }
      return
    }
    const id = (el.closest('[data-card]') as HTMLElement | null)?.dataset.card
    if (id && el.closest('textarea, .ec-quando')) return
    const linkId = (el.closest('[data-link]') as SVGElement | null)?.dataset.link
    if (ligando && id) { ligar(ligando, id); setLigando(null); dedos.current.clear(); return }
    box.current!.setPointerCapture(e.pointerId)
    const porta = el.dataset.porta
    if (id && porta && e.button === 0) { gesto.current = { t: 'fio', id, lado: Number(porta) as Lado, andou: false }; return }
    if (id && e.button === 0) {
      const c = live.current.cards.find((x) => x.id === id)!
      gesto.current = { t: 'card', id, x: p.x, y: p.y, cx: c.x, cy: c.y, andou: false, era: sel?.id === id, toque: e.pointerType === 'touch' }
      return
    }
    if (linkId) { setSel({ t: 'link', id: linkId }); setEdit(null); dedos.current.clear(); return }
    gesto.current = { t: 'pan', x: p.x, y: p.y, v: view.current }
    setSel(null); setEdit(null); setQuando(null); setLigando(null); setFichas(false)
    ;(document.activeElement as HTMLElement | null)?.blur?.()
  }
  const move = (e: React.PointerEvent) => {
    const g = gesto.current
    if (!g || !dedos.current.has(e.pointerId)) return
    const p = local(e)
    dedos.current.set(e.pointerId, p)
    if (g.t === 'pinca') {
      const [a, b] = [...dedos.current.values()]
      if (!b) return
      const k = minmax(g.v.k * (Math.hypot(a.x - b.x, a.y - b.y) / g.d), 0.2, 2.5), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2
      aplicar({ k, x: mx - ((g.cx - g.v.x) / g.v.k) * k, y: my - ((g.cy - g.v.y) / g.v.k) * k })
    } else if (g.t === 'pan') aplicar({ ...g.v, x: g.v.x + p.x - g.x, y: g.v.y + p.y - g.y })
    else if (g.t === 'fio') {
      const c = live.current.cards.find((x) => x.id === g.id)
      if (!c) return
      g.andou = true
      const id = cardEm(e)
      setAlvo(id && id !== g.id ? id : null)
      setSolto(fioSolto(caixa(c), g.lado, noMundo(p)))
    } else {
      const k = view.current.k
      if (!g.andou && Math.hypot(p.x - g.x, p.y - g.y) < (g.toque ? 8 : 4)) return
      if (!g.andou) { g.andou = true; past.current = [...past.current.slice(-79), live.current]; future.current = []; last.current.tag = ''; setSel({ t: 'card', id: g.id }); setEdit(null); setQuando(null); setPasso((n) => n + 1) }
      let x = g.cx + (p.x - g.x) / k, y = g.cy + (p.y - g.y) / k
      const eu = live.current.cards.find((c) => c.id === g.id)!
      const { w, h } = caixa(eu), lim = 6 / k
      const gx: { x?: number; y?: number } = {}
      let dx = lim, dy = lim, nx = x, ny = y
      for (const o of live.current.cards) {
        if (o.id === g.id) continue
        const b = caixa(o)
        for (const f of [0, 0.5, 1]) {
          const ax = b.x + b.w * f, ay = b.y + b.h * f
          if (Math.abs(x + w * f - ax) < dx) { dx = Math.abs(x + w * f - ax); nx = ax - w * f; gx.x = ax }
          if (Math.abs(y + h * f - ay) < dy) { dy = Math.abs(y + h * f - ay); ny = ay - h * f; gx.y = ay }
        }
      }
      x = Math.round(nx); y = Math.round(ny)
      setGuias(gx)
      por({ ...live.current, cards: live.current.cards.map((c) => (c.id === g.id ? { ...c, x, y } : c)) })
    }
  }
  const sobe = (e: React.PointerEvent) => {
    if (!dedos.current.delete(e.pointerId)) return
    const g = gesto.current
    gesto.current = null
    setGuias({}); setSolto(null); setAlvo(null)
    if (dedos.current.size === 1) { const [p] = [...dedos.current.values()]; gesto.current = { t: 'pan', x: p.x, y: p.y, v: view.current }; return }
    if (!g) return
    if (g.t === 'card') {
      if (g.andou) agendar({ cards: live.current.cards })
      else if (g.era) setEdit(g.id) // segundo toque no mesmo card: escrever nele
      else { setSel({ t: 'card', id: g.id }); setEdit(null); setQuando(null) }
    }
    if (g.t === 'fio') {
      if (e.type === 'pointercancel') return
      if (!g.andou) { setSel({ t: 'card', id: g.id }); setLigando(g.id); return }
      const id = cardEm(e)
      if (id) ligar(g.id, id)
      else criar({ type: 'card', title: '', text: '' }, noMundo(local(e)), g.id)
    }
  }

  /* ---------- teclado ---------- */
  const tecla = (e: React.KeyboardEvent) => {
    const campo = (e.target as HTMLElement).closest('input, textarea, select')
    if (e.key === 'Escape') {
      if (campo) (campo as HTMLElement).blur()
      if (edit || quando || ligando || fichas) { setEdit(null); setQuando(null); setLigando(null); setFichas(false); box.current?.focus({ preventScroll: true }) }
      else if (sel) setSel(null)
      else alternarCheia(false)
      return
    }
    if (campo) return
    const ctrl = e.ctrlKey || e.metaKey, k = e.key.toLowerCase()
    if (ctrl && k === 'z') { e.preventDefault(); if (e.shiftKey) voltar(future, past); else voltar(past, future); return }
    if (ctrl && k === 'y') { e.preventDefault(); voltar(future, past); return }
    if (!sel) {
      const foco = (e.target as HTMLElement).dataset?.card
      if (foco && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setSel({ t: 'card', id: foco }) }
      return
    }
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); excluir(sel) }
    if (sel.t !== 'card' || (e.target as HTMLElement).closest('.en-ui, button')) return
    if (ctrl && k === 'd') { e.preventDefault(); duplicar(sel.id) }
    if (e.key === 'Enter') { e.preventDefault(); setEdit(sel.id) }
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (d) { e.preventDefault(); const c = live.current.cards.find((x) => x.id === sel.id); const n = e.shiftKey ? 28 : 7; if (c) trocar(sel.id, { x: c.x + d[0] * n, y: c.y + d[1] * n }, `seta:${sel.id}`) }
  }

  /* trilho: tocar põe no meio, arrastar põe onde soltar */
  const puxa = (t: string) => (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button) return
    const x0 = e.clientX, y0 = e.clientY, el = e.currentTarget
    let andou = false
    el.setPointerCapture(e.pointerId)
    const mv = (m: PointerEvent) => { if (andou || Math.hypot(m.clientX - x0, m.clientY - y0) > 8) { andou = true; setFantasma({ x: m.clientX, y: m.clientY, t }) } }
    const up = (m: PointerEvent) => {
      el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up)
      setFantasma(null)
      if (!andou || m.type === 'pointercancel') return
      el.dataset.puxou = '1'; setTimeout(() => { delete el.dataset.puxou }, 0)
      const r = box.current!.getBoundingClientRect()
      const sobreTrilho = document.elementFromPoint(m.clientX, m.clientY)?.closest('.en-trilho')
      if (!sobreTrilho && m.clientX > r.left && m.clientX < r.right && m.clientY > r.top && m.clientY < r.bottom) novo(t, noMundo(local(m)))
    }
    el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up)
  }
  const clica = (t: string) => (e: React.MouseEvent<HTMLButtonElement>) => { if (!e.currentTarget.dataset.puxou) novo(t) }

  const mudarLegenda = (next: LegendKind[]) => { setLegend(next); agendar({ legend: next }) }
  const nomeLegenda = (i: number, v: string) => {
    const old = legend[i].name
    mudarLegenda(legend.map((l, j) => (j === i ? { ...l, name: v } : l)))
    const d = { ...live.current, links: live.current.links.map((l) => (l.kind === old ? { ...l, kind: v } : l)) }
    por(d); agendar({ links: d.links })
    if (kind === old) setKind(v)
  }

  const porId = useMemo(() => new Map(doc.cards.map((c) => [c.id, c])), [doc.cards])
  const cardSel = sel?.t === 'card' ? porId.get(sel.id) : undefined
  const linkSel = sel?.t === 'link' ? doc.links.find((l) => l.id === sel.id) : undefined
  const cardQuando = quando ? porId.get(quando) : undefined

  return (
    <div ref={box} className={`en-tela ${cheia ? 'cheia' : ''} ${ligando ? 'ligando' : ''} ${solto ? 'puxando' : ''}`} tabIndex={-1} role="application" aria-label={`Quadro ${plot.name}`}
      onPointerDown={desce} onPointerMove={move} onPointerUp={sobe} onPointerCancel={sobe} onKeyDown={tecla}
      onDoubleClick={(e) => { if (!(e.target as HTMLElement).closest('[data-card], [data-link], .en-ui')) criar({ type: 'card', title: '', text: '' }, noMundo(local(e))) }}
      onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const f = [...e.dataTransfer.files].find((x) => x.type.startsWith('image/')); void porImagem(f, noMundo(local(e))) }}>
      <div ref={mundo} className="en-mundo">
        <svg className="en-fios" aria-hidden>
          <defs>{legend.map((l, i) => <marker key={i} id={`en-${plot.id}-${i}`} viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto"><path d="M1 1 9 5 1 9z" fill={l.color} /></marker>)}</defs>
          {doc.links.map((l) => {
            const a = porId.get(l.from), b = porId.get(l.to)
            if (!a || !b) return null
            const ca = { x: a.x, y: a.y, w: LARG[a.type], h: altura[a.id] ?? 90 }, cb = { x: b.x, y: b.y, w: LARG[b.type], h: altura[b.id] ?? 90 }
            const f = fio(ca, cb), t = corDe(l.kind), i = legend.findIndex((x) => x.name === l.kind)
            return (
              <g key={l.id} data-link={l.id} className={sel?.id === l.id ? 'on' : ''}>
                <path className="toque" d={f.d} />
                <path className="linha" d={f.d} stroke={t.color} strokeDasharray={t.dashed ? '7 6' : undefined} markerEnd={i >= 0 ? `url(#en-${plot.id}-${i})` : undefined} />
              </g>
            )
          })}
          {solto && <path className="linha solto" d={solto} stroke={corDe(kind).color} />}
          {guias.x !== undefined && <line className="guia" x1={guias.x} x2={guias.x} y1={-9999} y2={9999} />}
          {guias.y !== undefined && <line className="guia" y1={guias.y} y2={guias.y} x1={-9999} x2={9999} />}
        </svg>
        {doc.cards.map((c) => (
          <Card key={c.id} c={c} ent={c.ref ? entPor.get(`${c.ref.table}:${c.ref.id}`) : undefined} evento={c.eventId ? evPor.get(c.eventId) : undefined}
            on={sel?.id === c.id} alvo={alvo === c.id} edit={edit === c.id} onText={onText} onQuando={onQuando} />
        ))}
        {doc.links.filter((l) => l.note).map((l) => {
          const a = porId.get(l.from), b = porId.get(l.to)
          if (!a || !b) return null
          const f = fio({ x: a.x, y: a.y, w: LARG[a.type], h: altura[a.id] ?? 90 }, { x: b.x, y: b.y, w: LARG[b.type], h: altura[b.id] ?? 90 })
          return <span key={l.id} data-link={l.id} className="en-nota" style={{ transform: `translate(${f.mx}px, ${f.my}px) translate(-50%, -50%)`, borderColor: corDe(l.kind).color }}>{l.note}</span>
        })}
      </div>

      {!doc.cards.length && <p className="en-dica">Toque em Card para começar, ou dê dois cliques em qualquer lugar do quadro.</p>}

      <div className="en-ui en-trilho" role="toolbar" aria-label="Pôr no quadro">
        <button onPointerDown={puxa('card')} onClick={clica('card')}><IconBoard width={19} /><span>Card</span></button>
        <button onPointerDown={puxa('ficha')} onClick={clica('ficha')} aria-expanded={fichas}><IconUser width={19} /><span>Ficha</span></button>
        <button onPointerDown={puxa('img')} onClick={clica('img')}><IconImage width={19} /><span>Imagem</span></button>
        <button onPointerDown={puxa('text')} onClick={clica('text')}><IconText width={19} /><span>Texto</span></button>
        <hr />
        <button onClick={arrumar} disabled={doc.cards.length < 2} title="Põe os cards em colunas, na ordem dos fios"><IconArranjar /><span>Arranjar</span></button>
      </div>
      <input ref={arquivo} type="file" accept="image/*" hidden onChange={(e) => { void porImagem(e.target.files?.[0], onde.current); e.target.value = '' }} />
      {fichas && <EscolherFicha ents={ents} onClose={() => setFichas(false)} onPick={(e) => { setFichas(false); criar({ type: 'ficha', ref: { table: TIPO[e.type], id: e.id }, text: '' }, onde.current) }} />}

      <div className="en-ui en-topo">
        <button onClick={() => voltar(past, future)} disabled={!past.current.length} aria-label="Desfazer" title="Desfazer (Ctrl+Z)"><IconUndo width={17} /></button>
        <button onClick={() => voltar(future, past)} disabled={!future.current.length} aria-label="Refazer" title="Refazer (Ctrl+Y)"><IconRedo width={17} /></button>
        <hr />
        <button onClick={() => zoomBotao(1 / 1.25)} aria-label="Afastar">−</button>
        <button className="pct" onClick={() => enquadrar()} title="Mostrar tudo">{zoom}%</button>
        <button onClick={() => zoomBotao(1.25)} aria-label="Aproximar">+</button>
        <hr />
        <button onClick={() => alternarCheia(!cheia)} aria-pressed={cheia} aria-label={cheia ? 'Sair da tela cheia' : 'Tela cheia'} title={cheia ? 'Sair da tela cheia' : 'Tela cheia'}>{cheia ? <IconX width={17} /> : <IconFocus width={17} />}</button>
      </div>

      {ligando ? <div className="en-ui en-acoes"><span>Toque no card de destino</span><button onClick={() => setLigando(null)}>Cancelar</button></div>
        : cardSel ? (
          <div className="en-ui en-acoes" role="toolbar" aria-label="Card escolhido">
            {CORES.map((c) => <button key={c} className={`cor ${cardSel.color === c ? 'on' : ''}`} style={{ '--c': c } as CSSProperties} aria-label={`Cor ${c}`} aria-pressed={cardSel.color === c} onClick={() => trocar(cardSel.id, { color: c })} />)}
            <hr />
            <button onClick={() => setLigando(cardSel.id)} title="Ligar a outro card"><IconLink width={16} /><span>Ligar</span></button>
            {cardSel.ref && <button onClick={() => openFicha(ENT_DE[cardSel.ref!.table], cardSel.ref!.id)}>Abrir ficha</button>}
            <button onClick={() => duplicar(cardSel.id)}>Duplicar</button>
            <button className="perigo" onClick={() => excluir(sel!)} aria-label="Excluir card" title="Excluir (Del)"><IconTrash width={16} /></button>
          </div>
        ) : linkSel && (
          <div className="en-ui en-acoes" role="toolbar" aria-label="Fio escolhido">
            <i className="ponta" style={{ background: corDe(linkSel.kind).color }} />
            <select aria-label="Tipo de ligação" value={linkSel.kind} onChange={(e) => { mudarLink(linkSel.id, { kind: e.target.value }); setKind(e.target.value) }}>{[...new Set([...legend.map((l) => l.name), linkSel.kind])].map((n) => <option key={n}>{n}</option>)}</select>
            <input aria-label="Texto do fio" placeholder="Escrever no fio" value={linkSel.note ?? ''} onChange={(e) => mudarLink(linkSel.id, { note: e.target.value }, `nota:${linkSel.id}`)} />
            <button onClick={() => mudarLink(linkSel.id, { from: linkSel.to, to: linkSel.from })}>Inverter</button>
            <button className="perigo" onClick={() => excluir(sel!)} aria-label="Excluir fio" title="Excluir (Del)"><IconTrash width={16} /></button>
          </div>
        )}

      {cardQuando && <Quando key={cardQuando.id} start={cardQuando.eventId ? evPor.get(cardQuando.eventId)?.start : null} onClose={() => setQuando(null)} onSave={(d) => void salvarQuando(cardQuando.id, d)} />}

      <div className={`en-ui en-legenda ${leg ? 'aberta' : ''}`}>
        <div className="cab"><button aria-expanded={leg} onClick={() => { setLeg((v) => !v); setLegEdit(false) }}>Legenda</button>{leg && <button onClick={() => setLegEdit((v) => !v)}>{legEdit ? 'Pronto' : 'Editar'}</button>}</div>
        {leg && legend.map((l, i) => (legEdit ? (
          <div key={i} className="linha">
            <input type="color" aria-label={`Cor de ${l.name}`} value={l.color} onChange={(e) => mudarLegenda(legend.map((x, j) => (j === i ? { ...x, color: e.target.value } : x)))} />
            <input aria-label="Nome da ligação" value={l.name} onChange={(e) => nomeLegenda(i, e.target.value)} />
            <button aria-label={`${l.name} tracejado`} aria-pressed={!!l.dashed} title="Tracejado" onClick={() => mudarLegenda(legend.map((x, j) => (j === i ? { ...x, dashed: !x.dashed } : x)))}><svg width="20" height="6"><path d="M0 3H20" stroke="currentColor" strokeWidth="2" strokeDasharray="5 3" /></svg></button>
            <button aria-label={`Tirar ${l.name}`} disabled={legend.length < 2} onClick={() => { const n = legend.filter((_, j) => j !== i); mudarLegenda(n); if (kind === l.name) setKind(n[0].name) }}><IconX width={13} /></button>
          </div>
        ) : (
          <button key={i} className={`linha ${kind === l.name ? 'on' : ''}`} aria-pressed={kind === l.name} title="Usar nos próximos fios" onClick={() => setKind(l.name)}><svg width="26" height="8" aria-hidden><path d="M0 4H26" stroke={l.color} strokeWidth="3" strokeDasharray={l.dashed ? '6 4' : undefined} /></svg>{l.name}</button>
        )))}
        {leg && legEdit && <button className="linha" onClick={() => mudarLegenda([...legend, { name: `Ligação ${legend.length + 1}`, color: CORES[legend.length % CORES.length] }])}><IconPlus width={14} /> Nova ligação</button>}
      </div>
      {fantasma && <div className="en-fantasma" style={{ left: fantasma.x, top: fantasma.y }}>{{ card: 'Card', ficha: 'Ficha', img: 'Imagem', text: 'Texto' }[fantasma.t]}</div>}
    </div>
  )
}

const IconArranjar = () => <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="3" y="9" width="6" height="6" rx="1.5" /><rect x="15" y="3" width="6" height="6" rx="1.5" /><rect x="15" y="15" width="6" height="6" rx="1.5" /><path d="M9 12h3M15 6h-3v12h3" /></svg>

function EscolherFicha({ ents, onPick, onClose }: { ents: Ent[]; onPick: (e: Ent) => void; onClose: () => void }) {
  const [q, setQ] = useState('')
  const list = q.trim() ? searchEnts(ents, q) : ents
  return (
    <div className="en-ui en-fichas" role="dialog" aria-label="Escolher ficha">
      <div className="cab"><input className="input" autoFocus placeholder="Procurar ficha" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && list[0]) onPick(list[0]) }} /><button aria-label="Fechar" onClick={onClose}><IconX width={15} /></button></div>
      <div className="lista">
        {list.map((e) => <button key={e.type + e.id} onClick={() => onPick(e)}><i style={{ background: e.color }}>{e.image ? <img src={e.image} alt="" loading="lazy" /> : e.name[0]}</i><span>{e.name}<small>{e.sub}</small></span></button>)}
        {!list.length && <p className="muted">{ents.length ? 'Nenhuma ficha com esse nome.' : 'As fichas de personagens, locais e objetos que você criar no Universo aparecem aqui.'}</p>}
      </div>
    </div>
  )
}

function Quando({ start, onSave, onClose }: { start?: StoryDate | null; onSave: (d: StoryDate | null) => void; onClose: () => void }) {
  const [y, setY] = useState(start ? String(start.y) : ''), [m, setM] = useState(start?.m ? String(start.m) : ''), [d, setD] = useState(start?.d ? String(start.d) : '')
  const num = (v: string, max: number) => { const n = Math.round(Number(v)); return v.trim() && n >= 1 ? Math.min(max, n) : undefined }
  const ok = y.trim() !== '' && Number.isFinite(Number(y))
  const salvar = (e: React.FormEvent) => {
    e.preventDefault()
    if (!ok) return
    const mes = num(m, 12), dia = mes ? num(d, 31) : undefined
    onSave({ y: Math.round(Number(y)), ...(mes ? { m: mes } : {}), ...(dia ? { d: dia } : {}) })
  }
  return (
    <form className="en-ui en-quando" onSubmit={salvar} aria-label="Quando acontece">
      <div className="cab"><b>Quando acontece?</b><button type="button" aria-label="Fechar" onClick={onClose}><IconX width={15} /></button></div>
      <div className="campos">
        <label>Ano<input className="input" autoFocus type="number" value={y} onChange={(e) => setY(e.target.value)} /></label>
        <label>Mês<input className="input" type="number" min={1} max={12} value={m} onChange={(e) => setM(e.target.value)} /></label>
        <label>Dia<input className="input" type="number" min={1} max={31} value={d} disabled={!m} onChange={(e) => setD(e.target.value)} /></label>
      </div>
      <div className="row"><Pill size="small" variant="primary" type="submit" disabled={!ok}>Pôr na linha do tempo</Pill>{start && <Pill size="small" variant="ghost" type="button" onClick={() => onSave(null)}>Tirar data</Pill>}</div>
    </form>
  )
}
