import { AnimatePresence, motion } from 'framer-motion'
import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useWorkspace } from '../../auth/session'
import { db, today, type Chapter } from '../../lib/db'
import { addWordsToday, countWords, repos, setSetting } from '../../lib/repository'
import { importDocx } from '../../lib/text'
import { usePrefs } from '../../lib/prefs'
import { findContradictions, findRepetitions, plainFromHtml, strip, tokenize, topRepeated, type Issue } from '../../lib/guardian'
import { addAlias, buildEnts, buildMatcher, createFicha, findUnknown, openFicha, type Ent, type Unknown } from '../../lib/mundo'
import { lemmaKey } from '../../lib/thesaurus'
import { IconChevron, IconFocus, IconPlus, IconSpark, IconTrash, IconUpload } from '../../components/icons'
import { Pill, Portal, useToast } from '../../components/ui'
import { DEFAULT_LAYOUT, MM, TRIMS } from '../diagramacao/paginate'
import { Editor, type EditorHandle } from './Editor'
import { Assistant, type AssistMode } from './Assistant'
import { WordPop, type Pop } from './WordPop'
import { Mencoes } from './Mencoes'
import { Mundo, type EntCount } from './Mundo'
import { SidePanel, type PanelTab } from './SidePanel'
import { BarraTexto, STATUS, statusOf } from './BarraTexto'
import { Procurar } from './Procurar'
import { CartaoFicha } from './CartaoFicha'
import '../../styles/escrita.css'
import { buildIndex, caretFromPoint, offsetOf, pageStarts, paint, rangeOf, type TextIndex } from './textmap'

type Mark = { kind: 'rep' | 'contra' | 'nome' | 'novo'; start: number; end: number; key?: string; count?: number; issue?: Issue; ents?: Ent[]; name?: string }
interface GuardPrefs { issues: string[]; words: string[] }
/** Nomes citados com @ ainda sem ficha, e os que a autora disse que não são nomes. */
interface NamePrefs { cited: string[]; ignored: string[] }
const NONE: never[] = []

const ls = { get: (k: string) => { try { return localStorage.getItem(k) } catch { return null } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* */ } } }

export default function Manuscrito() {
  const { ownerId, book, activeChapterId, setActiveChapterId } = useWorkspace()
  const { prefs } = usePrefs()
  const toast = useToast()
  const chapters = useLiveQuery(
    async () => (book ? (await repos.chapters.listByBook(book.id)).sort((a, b) => a.order - b.order) : []),
    [book?.id],
  )
  const chars = useLiveQuery(() => (book ? repos.characters.listByBook(book.id) : []), [book?.id]) ?? NONE
  const places = useLiveQuery(() => (book ? repos.places.listByBook(book.id) : []), [book?.id]) ?? NONE
  const entries = useLiveQuery(() => (book ? repos.entries.listByBook(book.id) : []), [book?.id]) ?? NONE
  const ents = useMemo(() => buildEnts(chars, places, entries), [chars, places, entries])
  const matcher = useMemo(() => buildMatcher(ents), [ents])
  const todayWords = useLiveQuery(async () => (book ? (await db.stats.get(`${ownerId}:${book.id}:${today()}`))?.words ?? 0 : 0), [book?.id]) ?? 0
  const guardKey = `guardiao:${book?.id}`
  const guardRow = useLiveQuery(() => db.settings.get(`${ownerId}:${guardKey}`), [ownerId, guardKey])
  const gv = (guardRow?.value as Partial<GuardPrefs>) ?? {}
  const guard: GuardPrefs = { issues: gv.issues ?? [], words: gv.words ?? [] }

  const nameKey = `citacoes:${book?.id}`
  const nameRow = useLiveQuery(() => db.settings.get(`${ownerId}:${nameKey}`), [ownerId, nameKey])
  const nv = nameRow?.value as Partial<NamePrefs> | undefined
  const cited = nv?.cited ?? NONE, notNames = nv?.ignored ?? NONE

  const [focus, setFocus] = useState(false)
  const [side, setSide] = useState(() => window.innerWidth > 1100)
  const [panel, setPanel] = useState(() => window.innerWidth > 1280 && ls.get('cds:ms-panel') !== '0')
  const [panelTab, setPanelTab] = useState<PanelTab>('mundo')
  const [zoom, setZoom] = useState(() => Number(ls.get('cds:ms-zoom')) || 0)
  const [fitZoom, setFitZoom] = useState(1.3)
  const [saved, setSaved] = useState<'salvo' | 'salvando'>('salvo')
  const [liveWords, setLiveWords] = useState<number | null>(null)
  const [paras, setParas] = useState(0)
  const [range, setRange] = useState<Range | null>(null)
  const [assist, setAssist] = useState<{ open: boolean; mode: AssistMode; range: Range | null }>({ open: false, mode: 'revisao', range: null })
  const [issues, setIssues] = useState<Issue[]>([])
  const [repeated, setRepeated] = useState<{ key: string; word: string; count: number }[]>([])
  const [counts, setCounts] = useState<Map<string, EntCount>>(new Map())
  const [unknown, setUnknown] = useState<Unknown[]>([])
  const [openEnt, setOpenEnt] = useState<string | null>(null)
  const [scanning, setScanning] = useState(false)
  const [pop, setPop] = useState<Pop | null>(null)
  const [cartao, setCartao] = useState<{ id: string; others: Ent[]; rect: DOMRect; pinned: boolean } | null>(null)
  const [busca, setBusca] = useState(false)
  const [textVersion, setTextVersion] = useState(0)
  const [starts, setStarts] = useState<number[]>([])
  const [markers, setMarkers] = useState<{ y: number; n: number }[]>([])
  const [caretPage, setCaretPage] = useState(1)

  const editor = useRef<EditorHandle>(null)
  const [stageEl, stageRef] = useState<HTMLElement | null>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const timer = useRef<number | undefined>(undefined)
  const scanTimer = useRef<number | undefined>(undefined)
  const pageTimer = useRef<number | undefined>(undefined)
  const pending = useRef<{ id: string; get: () => string } | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const idxRef = useRef<TextIndex | null>(null)
  const marksRef = useRef<Mark[]>([])
  const jumpRef = useRef<Issue | null>(null)
  const hoverT = useRef<number | undefined>(undefined)
  const hoverAt = useRef('')
  const plainCache = useRef(new Map<string, { at: number; text: string }>())

  const L = useMemo(() => ({ ...DEFAULT_LAYOUT, ...(book?.layout ?? {}) }), [book?.layout])
  const trim = TRIMS[L.trim]
  const z = zoom || fitZoom

  const current: Chapter | undefined = useMemo(
    () => chapters?.find((c) => c.id === activeChapterId) ?? chapters?.[0],
    [chapters, activeChapterId],
  )
  const chapterIndex = chapters && current ? chapters.findIndex((c) => c.id === current.id) : 0

  useEffect(() => { if (current && current.id !== activeChapterId) setActiveChapterId(current.id) }, [current, activeChapterId, setActiveChapterId])

  // Zoom que cabe na tela (a proporção da página impressa nunca muda; só a escala)
  useLayoutEffect(() => {
    const el = stageEl
    if (!el) return
    const fit = () => setFitZoom(Math.max(0.6, Math.min(1.7, (el.clientWidth - 24) / (trim.w * MM))))
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [trim.w, side, panel, stageEl])

  // Modo foco: o entorno fica borrado e só o texto ganha destaque.
  useEffect(() => {
    document.body.classList.toggle('foco', focus)
    document.body.dataset.focoBlur = focus ? prefs.focoBlur : ''
    return () => { document.body.classList.remove('foco'); delete document.body.dataset.focoBlur }
  }, [focus, prefs.focoBlur])
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { setFocus(false); setPop(null) } }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [])

  const flush = useCallback(async () => {
    const p = pending.current
    if (!p) return
    pending.current = null
    const ch = await db.chapters.get(p.id)
    if (!ch) return
    const html = p.get()
    const wc = countWords(html)
    setLiveWords(wc)
    await repos.chapters.update(p.id, { content: html, wordCount: wc })
    await addWordsToday(ownerId, ch.bookId, wc - ch.wordCount)
    setSaved('salvo')
  }, [ownerId])

  useEffect(() => {
    const before = () => { void flush() }
    window.addEventListener('pagehide', before)
    return () => { window.removeEventListener('pagehide', before); window.clearTimeout(timer.current); void flush() }
  }, [flush])

  // ---------- Olhos do Guardião + nomes + páginas ----------
  const ignored = useMemo(() => new Set(guard.words), [guard.words.join('|')]) // eslint-disable-line react-hooks/exhaustive-deps
  const dismissed = useMemo(() => new Set(guard.issues), [guard.issues.join('|')]) // eslint-disable-line react-hooks/exhaustive-deps

  const analyze = useCallback(() => {
    const el = editor.current?.el
    if (!el || !current || !chapters) return
    setScanning(true)
    const idx = buildIndex(el)
    idxRef.current = idx
    setTextVersion((v) => v + 1)
    setParas(idx.paras.filter((p) => p.end > p.start).length)
    const marks: Mark[] = []
    const texts = chapters.map((ch) => {
      if (ch.id === current.id) return { id: ch.id, title: ch.title, text: idx.text }
      const c = plainCache.current.get(ch.id)
      if (c && c.at === ch.updatedAt) return { id: ch.id, title: ch.title, text: c.text }
      const text = plainFromHtml(ch.content)
      plainCache.current.set(ch.id, { at: ch.updatedAt, text })
      return { id: ch.id, title: ch.title, text }
    })
    // tudo o que tem ficha: personagens, locais, objetos… (clique abre a ficha)
    const tally = new Map<string, EntCount>()
    const known = matcher.find(idx.text)
    for (const t of texts) {
      const seen = new Set<string>()
      for (const m of t.id === current.id ? known : matcher.find(t.text)) {
        const c = tally.get(m.ents[0].id) ?? { here: 0, chapters: 0, total: 0 }
        c.total++
        if (t.id === current.id) c.here++
        if (!seen.has(m.ents[0].id)) { seen.add(m.ents[0].id); c.chapters++ }
        tally.set(m.ents[0].id, c)
      }
    }
    for (const m of known) marks.push({ kind: 'nome', ...m })
    const iss = findContradictions(texts, chars, [...places, ...entries].flatMap((p) => [p.name, ...(p.aliases ?? [])])).filter((i) => !dismissed.has(i.id))
    for (const i of iss) if (i.chapterId === current.id) marks.push({ kind: 'contra', start: i.start, end: i.end, issue: i })
    // nomes sem ficha; os que o Guardião já aponta como erro de grafia ficam só com ele
    const typos = iss.filter((i) => i.kind === 'nome').map((i) => strip(i.snippet[1]))
    const news = findUnknown(texts, current.id, ents, known, cited, new Set([...notNames.map(strip), ...typos, strip(book?.author ?? ''), strip(book?.title ?? '')]))
    for (const u of news) for (const sp of u.spots) marks.push({ kind: 'novo', ...sp, name: u.name, count: u.count })
    const names = new Set<string>()
    for (const n of [...ents.flatMap((e) => [e.name, ...e.aliases]), ...news.map((u) => u.name)]) n.split(/\s+/).forEach((w) => names.add(strip(w)))
    const { marks: reps, counts } = findRepetitions(idx.text, names, ignored)
    for (const r of reps) marks.push({ kind: 'rep', start: r.tok.start, end: r.tok.end, key: r.key, count: r.count })
    setCounts(tally)
    setUnknown(news)
    marksRef.current = marks
    setIssues(iss)
    setRepeated(topRepeated(counts).filter((r) => !ignored.has(r.key)))
    const R = (k: Mark['kind']) => marks.filter((m) => m.kind === k).map((m) => rangeOf(idx, m.start, m.end)).filter(Boolean) as Range[]
    paint('cds-nome', R('nome'))
    paint('cds-novo', R('novo'))
    paint('cds-rep', prefs.revisaoAoVivo ? R('rep') : [])
    paint('cds-contra', prefs.revisaoAoVivo ? R('contra') : [])
    setScanning(false)
    // "Ver no texto" vindo de outro capítulo
    const j = jumpRef.current
    if (j && j.chapterId === current.id) { jumpRef.current = null; window.setTimeout(() => showRange(j.start, j.end), 60) }
  }, [current, chapters, chars, places, entries, ents, matcher, cited, notNames, ignored, dismissed, prefs.revisaoAoVivo]) // eslint-disable-line react-hooks/exhaustive-deps

  const computePages = useCallback(() => {
    const el = editor.current?.el
    if (!el || !book || !current) return
    try { setStarts(pageStarts(book, current.title, el.innerHTML, L, current.subtitle)) } catch { /* medição falhou: sem marcas */ }
  }, [book, current, L])

  // posição das linhas de página no editor (muda com zoom e texto)
  useLayoutEffect(() => {
    const el = editor.current?.el, body = bodyRef.current
    if (!el || !body) return
    const idx = buildIndex(el)
    const toks = tokenize(idx.text)
    const top = body.getBoundingClientRect().top
    const out: { y: number; n: number }[] = []
    starts.forEach((wi, i) => {
      const t = toks[wi]
      if (!t) return
      const r = rangeOf(idx, t.start, t.end)
      const rect = r?.getClientRects()[0]
      if (rect) out.push({ y: rect.top - top, n: i + 2 })
    })
    setMarkers(out)
  }, [starts, z, side, panel])

  useEffect(() => {
    const t = window.setTimeout(() => { analyze(); computePages() }, 80)
    return () => window.clearTimeout(t)
  }, [current?.id, analyze, computePages])
  useEffect(() => () => { ['cds-nome', 'cds-novo', 'cds-rep', 'cds-contra', 'cds-alvo', 'cds-dim'].forEach((n) => paint(n, [])) }, [])

  const onChange = useCallback((get: () => string) => {
    if (!current) return
    pending.current = { id: current.id, get }
    setSaved((v) => (v === 'salvando' ? v : 'salvando'))
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => void flush(), 600)
    window.clearTimeout(scanTimer.current)
    scanTimer.current = window.setTimeout(analyze, 900)
    window.clearTimeout(pageTimer.current)
    pageTimer.current = window.setTimeout(computePages, 1600)
  }, [current, flush, analyze, computePages])

  // página do cursor + destaque do parágrafo atual no modo foco
  useEffect(() => {
    const on = () => {
      const el = editor.current?.el, body = bodyRef.current
      const sel = window.getSelection()
      if (!el || !body || !sel?.rangeCount || !el.contains(sel.anchorNode)) return
      const r = sel.getRangeAt(0)
      const rect = r.getClientRects()[0] ?? (sel.anchorNode as Element)?.parentElement?.getBoundingClientRect?.()
      if (rect) {
        const y = rect.top - body.getBoundingClientRect().top
        setCaretPage(1 + markers.filter((m) => m.y <= y + 2).length)
      }
      if (focus) {
        const idx = idxRef.current ?? buildIndex(el)
        const off = offsetOf(idx, sel.anchorNode!, sel.anchorOffset)
        const p = off === null ? null : idx.paras.find((x) => off >= x.start && off <= x.end)
        if (p) paint('cds-dim', [rangeOf(idx, 0, p.start), rangeOf(idx, p.end, idx.text.length)].filter(Boolean) as Range[])
      }
    }
    document.addEventListener('selectionchange', on)
    return () => document.removeEventListener('selectionchange', on)
  }, [markers, focus])
  useEffect(() => { if (!focus) paint('cds-dim', []) }, [focus])

  const showRange = (start: number, end: number) => {
    const el = editor.current?.el
    if (!el) return
    const idx = idxRef.current ?? buildIndex(el)
    const r = rangeOf(idx, start, end)
    if (!r) return
    ;(r.startContainer.parentElement ?? el).scrollIntoView({ block: 'center', behavior: 'smooth' })
    paint('cds-alvo', [r])
    window.setTimeout(() => paint('cds-alvo', []), 2600)
  }

  const saveGuard = (g: Partial<GuardPrefs>) => void setSetting(ownerId, guardKey, { ...guard, ...g })

  const onPageClick = (e: React.MouseEvent) => {
    const el = editor.current?.el
    const idx = idxRef.current
    if (!el || !idx || !el.contains(e.target as Node)) return
    const sel = window.getSelection()
    if (sel && !sel.isCollapsed) return
    const c = caretFromPoint(e.clientX, e.clientY)
    if (!c) return
    const off = offsetOf(idx, c.node, c.offset)
    if (off === null) return
    const hit = (k: Mark['kind']) => marksRef.current.find((m) => m.kind === k && off >= m.start && off <= m.end)
    const m = (prefs.revisaoAoVivo ? hit('contra') ?? hit('rep') : undefined) ?? hit('nome') ?? hit('novo')
    if (!m) return
    const r = rangeOf(idx, m.start, m.end)
    if (!r) return
    const rect = r.getBoundingClientRect()
    if (m.kind === 'contra') setPop({ kind: 'contra', issue: m.issue!, rect })
    else if (m.kind === 'nome') { window.clearTimeout(hoverT.current); setCartao({ id: m.ents![0].id, others: m.ents!.slice(1), rect, pinned: true }) }
    else if (m.kind === 'novo') setPop({ kind: 'novo', name: m.name!, count: m.count ?? 1, rect })
    else {
      const word = idx.text.slice(m.start, m.end)
      setPop({
        kind: 'rep', word, count: m.count ?? 0, key: m.key!, rect,
        replace: (w) => {
          const rr = rangeOf(buildIndex(el), m.start, m.end)
          if (!rr || rr.toString() !== word) { toast('O texto mudou; clique na palavra de novo.'); analyze(); return }
          rr.deleteContents()
          rr.insertNode(document.createTextNode(w))
          el.normalize()
          editor.current?.commit()
          analyze()
        },
      })
    }
  }

  // pousar o mouse num nome mostra a ficha; escrever, rolar ou sair esconde
  const closeCartao = useCallback(() => { window.clearTimeout(hoverT.current); hoverAt.current = ''; setCartao(null) }, [])
  const leaveCartao = () => { window.clearTimeout(hoverT.current); hoverAt.current = ''; hoverT.current = window.setTimeout(() => setCartao((c) => (c?.pinned ? c : null)), 260) }
  const onPageHover = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse' || cartao?.pinned || pop) return
    const idx = idxRef.current
    const c = e.buttons ? null : caretFromPoint(e.clientX, e.clientY)
    const off = c && idx && editor.current?.el?.contains(c.node) ? offsetOf(idx, c.node, c.offset) : null
    const m = off === null ? undefined : marksRef.current.find((k) => k.kind === 'nome' && off >= k.start && off <= k.end)
    const rect = m && [...(rangeOf(idx!, m.start, m.end)?.getClientRects() ?? [])].find((r) => e.clientX >= r.left - 2 && e.clientX <= r.right + 2 && e.clientY >= r.top - 2 && e.clientY <= r.bottom + 2)
    if (!m || !rect) { if (hoverAt.current) leaveCartao(); return }
    const key = `${m.start}`
    if (hoverAt.current === key) return
    hoverAt.current = key
    window.clearTimeout(hoverT.current)
    hoverT.current = window.setTimeout(() => setCartao({ id: m.ents![0].id, others: m.ents!.slice(1), rect, pinned: false }), 420)
  }
  useEffect(() => {
    const hide = (e: Event) => { if ((e.target as HTMLElement | null)?.closest?.('.cf')) return; window.clearTimeout(hoverT.current); hoverAt.current = ''; setCartao((c) => (c && (!c.pinned || e.type === 'scroll') ? null : c)) }
    window.addEventListener('keydown', hide); window.addEventListener('scroll', hide, { passive: true })
    return () => { window.clearTimeout(hoverT.current); window.removeEventListener('keydown', hide); window.removeEventListener('scroll', hide) }
  }, [])
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') { e.preventDefault(); setBusca(true) } }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [])

  const openChar = (id: string) => openFicha('personagem', id)

  // ---------- Mundo ao lado do texto ----------
  const peek = (id: string) => { setOpenEnt(id); setPanelTab('mundo'); setPanel(true) }
  const saveNames = (g: Partial<NamePrefs>) => void setSetting(ownerId, nameKey, { cited, ignored: notNames, ...g })
  const cite = (name: string) => saveNames({ cited: [...new Set([...cited, name])], ignored: notNames.filter((n) => strip(n) !== strip(name)) })
  const ignoreName = (name: string) => saveNames({ cited: cited.filter((n) => n !== name), ignored: [...new Set([...notNames, name])] })
  const newFicha = async (kind: string, name: string) => {
    if (!book) return
    const { id } = await createFicha(ownerId, book.id, kind, name)
    toast(`Ficha de “${name}” criada.`)
    // no celular o painel cobriria o texto; lá a ficha fica a um toque no nome
    if (window.innerWidth > 900) peek(id)
  }
  const joinName = async (e: Ent, name: string) => { await addAlias(e, name); toast(`“${name}” agora é outro nome de ${e.name}.`) }
  const showMentions = (x: Ent | Unknown) => {
    const m = 'spots' in x ? x.spots[0] : marksRef.current.find((k) => k.kind === 'nome' && k.ents?.some((e) => e.id === x.id))
    if (m) showRange(m.start, m.end)
  }

  const seeIssue = (i: Issue) => {
    if (i.chapterId === current?.id) return showRange(i.start, i.end)
    jumpRef.current = i
    void switchTo(i.chapterId)
  }

  const showWord = (key: string) => {
    const el = editor.current?.el
    if (!el) return
    const idx = idxRef.current ?? buildIndex(el)
    const rs = tokenize(idx.text).filter((t) => lemmaKey(t.w) === key).map((t) => rangeOf(idx, t.start, t.end)).filter(Boolean) as Range[]
    if (!rs.length) return
    ;(rs[0].startContainer.parentElement ?? el).scrollIntoView({ block: 'center', behavior: 'smooth' })
    paint('cds-alvo', rs)
    window.setTimeout(() => paint('cds-alvo', []), 3500)
  }

  const switchTo = async (id: string) => {
    if (window.innerWidth <= 900) setSide(false)
    window.clearTimeout(timer.current)
    await flush()
    setLiveWords(null)
    setStarts([])
    setActiveChapterId(id)
  }

  const addChapter = async () => {
    if (!book || !chapters) return
    await flush()
    const order = (chapters.at(-1)?.order ?? 0) + 1
    const c = await repos.chapters.create(ownerId, { bookId: book.id, title: `Capítulo ${chapters.length + 1}`, order, content: '', wordCount: 0 })
    setLiveWords(null)
    setActiveChapterId(c.id)
  }

  const removeChapter = async (c: Chapter) => {
    if (!chapters || chapters.length <= 1) return toast('O livro precisa de pelo menos um capítulo.')
    if (prefs.confirmarExcluir && !window.confirm(`Mandar “${c.title}” para a lixeira?`)) return
    await repos.chapters.remove(c.id)
    await addWordsToday(ownerId, c.bookId, -c.wordCount)
    toast(`“${c.title}” foi para a lixeira.`)
    if (c.id === current?.id) setActiveChapterId(chapters.find((x) => x.id !== c.id)!.id)
  }

  const move = async (c: Chapter, dir: -1 | 1) => {
    if (!chapters) return
    const i = chapters.findIndex((x) => x.id === c.id)
    const other = chapters[i + dir]
    if (!other) return
    await repos.chapters.update(c.id, { order: other.order }, { silent: true })
    await repos.chapters.update(other.id, { order: c.order }, { silent: true })
  }

  const onImport = async (f: File | undefined) => {
    if (!f || !book || !chapters) return
    try {
      const parts = await importDocx(f)
      let order = (chapters.at(-1)?.order ?? 0)
      let firstId = ''
      let total = 0
      for (const p of parts) {
        const wc = countWords(p.html)
        total += wc
        const c = await repos.chapters.create(ownerId, { bookId: book.id, title: p.title, order: ++order, content: p.html, wordCount: wc })
        firstId ||= c.id
      }
      if (firstId) { setLiveWords(null); setActiveChapterId(firstId) }
      toast(`${parts.length} capítulo(s) importado(s), ${total.toLocaleString('pt-BR')} palavras.`)
    } catch {
      toast('Não consegui ler esse arquivo .docx.')
    }
  }

  const setZ = (v: number) => { const n = Math.round(Math.max(0.6, Math.min(2.2, v)) * 100) / 100; setZoom(n); ls.set('cds:ms-zoom', String(n)) }
  const togglePanel = () => setPanel((p) => { ls.set('cds:ms-panel', p ? '0' : '1'); return !p })

  if (!book || !chapters) return null
  const bookWords = chapters.reduce((s, c) => s + (c.id === current?.id && liveWords !== null ? liveWords : c.wordCount), 0)
  const chWords = liveWords ?? current?.wordCount ?? 0
  const goalPct = Math.min(100, Math.round((todayWords / Math.max(1, book.dailyGoal)) * 100))
  const totalPages = starts.length + 1
  const hereIssues = issues.filter((i) => i.chapterId === current?.id).length

  const pageStyle = {
    width: `${trim.w * MM * z}px`,
    padding: `${L.marginTop * MM * z}px ${L.marginOuter * MM * z}px ${L.marginBottom * MM * z}px ${L.marginInner * MM * z}px`,
    ['--indent' as string]: `${L.indent * MM * z}px`,
    ['--pspace' as string]: `${L.paragraphSpacing}em`,
  } as CSSProperties
  const bodyStyle: CSSProperties = { fontFamily: `'${L.font}', 'EB Garamond', Georgia, serif`, fontSize: `${L.fontSize * z}pt`, lineHeight: L.leading }

  return (
    <div className={`ms ${side ? 'has-side' : ''} ${panel ? 'has-panel' : ''} ${focus ? 'in-focus' : ''}`}>
      {focus && <div className={`foco-veil blur-${prefs.focoBlur}`} onClick={() => setFocus(false)} title="Clique fora para sair do foco" />}
      <AnimatePresence initial={false}>
        {side && (
          <motion.aside className="ms-side glass" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
            <div className="spread" style={{ marginBottom: 2 }}>
              <b className="display" style={{ fontSize: 17 }}>Capítulos</b>
              <div className="row" style={{ gap: 4 }}>
                <Pill size="small" variant="ghost" className="icon" title="Importar .docx" aria-label="Importar .docx" onClick={() => fileInput.current?.click()}><IconUpload width={16} /></Pill>
                <Pill size="small" variant="ghost" className="icon" title="Novo capítulo" aria-label="Novo capítulo" onClick={addChapter}><IconPlus width={16} /></Pill>
              </div>
              <input ref={fileInput} type="file" accept=".docx" hidden onChange={(e) => { void onImport(e.target.files?.[0]); e.target.value = '' }} />
            </div>
            <small className="faint" style={{ display: 'block', marginBottom: 8 }}>{book.title}</small>
            <ol className="ch-list">
              {chapters.map((c, i) => (
                <li key={c.id} className={c.id === current?.id ? 'on' : ''}>
                  <button className="ch-btn" onClick={() => switchTo(c.id)}>
                    <span className="ch-n">{i + 1}</span>
                    <span className="ch-t" title={c.title}>{c.title || 'Sem título'}</span>
                    <small className="faint">{(c.id === current?.id && liveWords !== null ? liveWords : c.wordCount).toLocaleString('pt-BR')}</small>
                    <i className={`ch-sit ${issues.some((x) => x.chapterId === c.id) ? 'alerta' : ''}`} style={{ background: STATUS[statusOf(c)].color }} title={`${STATUS[statusOf(c)].label}${issues.some((x) => x.chapterId === c.id) ? ' · o Guardião viu algo aqui' : ''}`} />
                  </button>
                  {c.id === current?.id && (
                    <span className="ch-tools">
                      <button onClick={() => move(c, -1)} aria-label="Subir" disabled={i === 0}>↑</button>
                      <button onClick={() => move(c, 1)} aria-label="Descer" disabled={i === chapters.length - 1}>↓</button>
                      <button onClick={() => removeChapter(c)} aria-label="Excluir capítulo"><IconTrash width={14} /></button>
                    </span>
                  )}
                </li>
              ))}
            </ol>
            <div className="goal">
              <small className="faint">{chapters.length} cap. · {bookWords.toLocaleString('pt-BR')} palavras</small>
              <div className="spread" style={{ marginTop: 8 }}><small className="muted">Meta de hoje</small><small><b>{Math.max(0, todayWords).toLocaleString('pt-BR')}</b> / {book.dailyGoal}</small></div>
              <div className="bar"><i style={{ width: `${Math.max(0, goalPct)}%` }} /></div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      <section className="ms-stage" ref={stageRef}>
        <div className="ms-barra">
          <div className="ms-toolbar glass" role="toolbar" aria-label="Ferramentas do texto">
            <button className={`bt ${side ? 'on' : ''}`} onClick={() => setSide((v) => !v)} aria-pressed={side} title="Capítulos" aria-label="Capítulos"><IconChevron width={16} style={{ transform: side ? 'rotate(180deg)' : undefined }} /></button>
            {current && <BarraTexto key={current.id} editor={editor} book={book} chapter={current} layout={L} onSearch={() => setBusca((b) => !b)} searching={busca} />}
            <span className="bt-sep" />
            <button className={`bt ${focus ? 'on' : ''}`} onClick={() => setFocus((f) => !f)} title="Modo foco (Esc sai)" aria-label={focus ? 'Sair do foco' : 'Foco'} aria-pressed={focus}><IconFocus width={17} /></button>
            <button className="bt" onClick={() => setAssist({ open: true, mode: 'revisao', range })} title="Assistente" aria-label="Assistente"><IconSpark width={17} /></button>
            <button className={`bt ${panel ? 'on' : ''}`} onClick={togglePanel} aria-pressed={panel} title="Painel do capítulo" aria-label="Painel do capítulo"><IconPainel />{issues.length ? <i className="badge">{issues.length}</i> : null}</button>
          </div>
          {busca && current && <Procurar el={editor.current?.el ?? null} version={textVersion} chapters={chapters} currentId={current.id} onChapter={(id) => void switchTo(id)} onClose={() => setBusca(false)} />}
        </div>

        {current && (
          <motion.article key={current.id} className="page print-page" style={pageStyle} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }} onClick={onPageClick} onPointerMove={onPageHover} onPointerLeave={() => { if (hoverAt.current) leaveCartao() }}>
            <div className={`page-body ${L.dropCap ? 'dropcap' : ''}`} style={bodyStyle} ref={bodyRef}>
              <div className="ms-open">
                {L.chapterOrnament && <small>{chapterIndex + 1}</small>}
                <input
                  className="ch-title"
                  defaultValue={current.title}
                  aria-label="Título do capítulo"
                  onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== current.title) void repos.chapters.update(current.id, { title: v }) }}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); editor.current?.el?.focus() } }}
                />
                <Subtitulo key={`s${current.id}`} chapter={current} />
                {L.chapterOrnament && <i>❦</i>}
              </div>
              <Editor
                key={current.id}
                ref={editor}
                initialHtml={current.content}
                onChange={onChange}
                placeholder="Era uma vez… (dica: “@” cita alguém do seu mundo, “- ” vira travessão e “***” vira quebra de cena)"
                onSelectionChange={setRange}
              />
              <Mencoes key={`m${current.id}`} editor={editor} ents={ents} onCite={cite} onCreate={(k, n) => void newFicha(k, n)} />
              {markers.map((m) => (
                <div key={m.n} className="pg-break" style={{ top: m.y }} aria-hidden="true"><span>página {m.n}</span></div>
              ))}
            </div>
          </motion.article>
        )}

        <Portal><AnimatePresence>
          {range && !assist.open && (
            <motion.div className="sel-pill glass glass-strong" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}>
              <button onMouseDown={(e) => e.preventDefault()} onClick={() => setAssist({ open: true, mode: 'revisao', range })}><IconSpark width={14} /> Revisar</button>
              <button onMouseDown={(e) => e.preventDefault()} onClick={() => setAssist({ open: true, mode: 'coautor', range })}><IconSpark width={14} /> Coautor</button>
            </motion.div>
          )}
        </AnimatePresence></Portal>

        <footer className="ms-status glass">
          <span><b>{chWords.toLocaleString('pt-BR')}</b> palavras</span>
          <span className="opc"><b>{paras}</b> parágrafos</span>
          <span>pág. <b>{Math.min(caretPage, totalPages)}</b> / {totalPages}</span>
          <span className="opc"><b>{Math.max(1, Math.round(chWords / 200))}</b> min de leitura</span>
          <span className="ms-goal" title="Meta de hoje"><span><b>{Math.max(0, todayWords)}</b> / {book.dailyGoal}</span><span className="bar"><i style={{ width: `${Math.max(0, goalPct)}%` }} /></span></span>
          <span className="ms-zoom">
            <button className="bt" onClick={() => setZ(z - 0.1)} aria-label="Diminuir a página">−</button>
            <button className="zoom-n" onClick={() => { setZoom(0); ls.set('cds:ms-zoom', '0') }} title={`Ajustar à tela. Página de ${trim.label.split(' (')[0]}`}>{Math.round(z * 100)}%</button>
            <button className="bt" onClick={() => setZ(z + 0.1)} aria-label="Aumentar a página">+</button>
          </span>
          <button className={`ms-guard ${hereIssues ? 'tem' : ''}`} onClick={() => { setPanel(true); setPanelTab('guardiao') }} title="Olhos do Guardião">{hereIssues ? `Guardião: ${hereIssues}` : 'Guardião'}</button>
          <span className="faint ms-saved" aria-live="polite">{saved === 'salvo' ? 'Salvo' : 'Salvando…'}</span>
        </footer>
      </section>

      <AnimatePresence initial={false}>
        {panel && current && (
          <motion.div className={`ms-panel-wrap ${panelTab === 'mundo' && openEnt ? 'mundo-aberto' : ''}`} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }}>
            <SidePanel tab={panelTab} setTab={setPanelTab} book={book} chapter={current} chapters={chapters} issues={issues} repeated={repeated} scanning={scanning}
              onSee={seeIssue} onDismiss={(id) => saveGuard({ issues: [...guard.issues, id] })} onShowWord={showWord} onClose={togglePanel}
              mundo={<Mundo ents={ents} counts={counts} unknown={unknown} openId={openEnt} setOpenId={setOpenEnt} onCreate={(k, n) => void newFicha(k, n)} onIgnore={ignoreName} onShow={showMentions} />} />
          </motion.div>
        )}
      </AnimatePresence>

      {cartao && ents.some((e) => e.id === cartao.id) && (
        <CartaoFicha key={cartao.id} ent={ents.find((e) => e.id === cartao.id)!} others={cartao.others} rect={cartao.rect} count={counts.get(cartao.id)} pinned={cartao.pinned}
          onPin={() => setCartao((c) => c && { ...c, pinned: true })} onEnter={() => window.clearTimeout(hoverT.current)} onLeave={leaveCartao} onClose={closeCartao}
          onOpen={(e) => openFicha(e.type, e.id)} onPeek={(e) => { peek(e.id); closeCartao() }} onOther={(e) => setCartao((c) => c && { ...c, id: e.id, others: [], pinned: true })} />
      )}

      {pop && (
        <WordPop pop={pop} onClose={() => setPop(null)}
          onIgnoreWord={(k) => saveGuard({ words: [...guard.words, k] })}
          onDismissIssue={(id) => saveGuard({ issues: [...guard.issues, id] })}
          onOpenChar={openChar}
          ents={ents} onCreate={(k, n) => void newFicha(k, n)} onAlias={(e, n) => void joinName(e, n)} onIgnoreName={ignoreName} />
      )}

      <Assistant
        open={assist.open}
        onClose={() => setAssist((a) => ({ ...a, open: false }))}
        mode={assist.mode}
        setMode={(mode) => setAssist((a) => ({ ...a, mode }))}
        editor={editor.current}
        range={assist.range}
        ownerId={ownerId}
        bookId={book.id}
      />
    </div>
  )
}


const IconPainel = () => <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="2.5" /><path d="M14.5 4.5v15M17 9h1M17 12h1" strokeLinecap="round" /></svg>

/** Subtítulo do capítulo: um botão discreto enquanto não existe, um campo depois. Sai na impressão e no e-book. */
function Subtitulo({ chapter }: { chapter: Chapter }) {
  const [on, setOn] = useState(!!chapter.subtitle)
  if (!on) return <button className="ms-sub-novo" onClick={() => setOn(true)}>+ Subtítulo</button>
  return (
    <input className="ms-sub" autoFocus={!chapter.subtitle} defaultValue={chapter.subtitle ?? ''} placeholder="Subtítulo" aria-label="Subtítulo do capítulo"
      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
      onBlur={(e) => { const v = e.target.value.trim(); if (v !== (chapter.subtitle ?? '')) void repos.chapters.update(chapter.id, { subtitle: v }); if (!v) setOn(false) }} />
  )
}
