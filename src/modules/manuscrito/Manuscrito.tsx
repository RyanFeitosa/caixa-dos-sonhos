import { AnimatePresence, motion } from 'framer-motion'
import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useWorkspace } from '../../auth/session'
import { db, today, type Chapter } from '../../lib/db'
import { addWordsToday, countWords, repos } from '../../lib/repository'
import { importDocx } from '../../lib/text'
import { IconFocus, IconPlus, IconSpark, IconTrash, IconUpload } from '../../components/icons'
import { Pill, Portal, useToast } from '../../components/ui'
import { Editor, type EditorHandle } from './Editor'
import { Assistant, type AssistMode } from './Assistant'

const WORDS_PER_PAGE = 260

export default function Manuscrito() {
  const { ownerId, book, activeChapterId, setActiveChapterId } = useWorkspace()
  const toast = useToast()
  const chapters = useLiveQuery(
    async () => (book ? (await repos.chapters.listByBook(book.id)).sort((a, b) => a.order - b.order) : []),
    [book?.id],
  )
  const todayWords = useLiveQuery(async () => (book ? (await db.stats.get(`${ownerId}:${book.id}:${today()}`))?.words ?? 0 : 0), [book?.id]) ?? 0
  const [focus, setFocus] = useState(false)
  const [side, setSide] = useState(() => window.innerWidth > 900)
  const [fontSize, setFontSize] = useState(21)
  const [saved, setSaved] = useState<'salvo' | 'salvando'>('salvo')
  const [liveWords, setLiveWords] = useState<number | null>(null)
  const [range, setRange] = useState<Range | null>(null)
  const [assist, setAssist] = useState<{ open: boolean; mode: AssistMode; range: Range | null }>({ open: false, mode: 'revisao', range: null })
  const editor = useRef<EditorHandle>(null)
  const timer = useRef<number | undefined>(undefined)
  const pending = useRef<{ id: string; get: () => string } | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  const current: Chapter | undefined = useMemo(
    () => chapters?.find((c) => c.id === activeChapterId) ?? chapters?.[0],
    [chapters, activeChapterId],
  )

  useEffect(() => { if (current && current.id !== activeChapterId) setActiveChapterId(current.id) }, [current, activeChapterId, setActiveChapterId])

  // Modo foco: some com a barra superior e o dock.
  useEffect(() => {
    document.body.classList.toggle('foco', focus)
    return () => document.body.classList.remove('foco')
  }, [focus])
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setFocus(false) }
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

  // Salva ao sair do capítulo/módulo e ao fechar a aba.
  useEffect(() => {
    const before = () => { void flush() }
    window.addEventListener('pagehide', before)
    return () => { window.removeEventListener('pagehide', before); window.clearTimeout(timer.current); void flush() }
  }, [flush])

  const onChange = useCallback((get: () => string) => {
    if (!current) return
    pending.current = { id: current.id, get }
    setSaved((v) => (v === 'salvando' ? v : 'salvando'))
    window.clearTimeout(timer.current)
    // contagem de palavras e gravação só quando a digitação dá uma pausa (não a cada tecla)
    timer.current = window.setTimeout(() => void flush(), 600)
  }, [current, flush])

  const switchTo = async (id: string) => {
    if (window.innerWidth <= 900) setSide(false)
    window.clearTimeout(timer.current)
    await flush()
    setLiveWords(null)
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

  if (!book || !chapters) return null
  const bookWords = chapters.reduce((s, c) => s + (c.id === current?.id && liveWords !== null ? liveWords : c.wordCount), 0)
  const chWords = liveWords ?? current?.wordCount ?? 0
  const goalPct = Math.min(100, Math.round((todayWords / Math.max(1, book.dailyGoal)) * 100))

  return (
    <div className={`ms ${focus || !side ? 'is-focus' : ''}`}>
      <AnimatePresence initial={false}>
        {!focus && side && (
          <motion.aside className="ms-side glass" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
            <div className="spread" style={{ marginBottom: 8 }}>
              <b className="display" style={{ fontSize: 15 }}>Capítulos</b>
              <div className="row" style={{ gap: 4 }}>
                <Pill size="small" variant="ghost" className="icon" title="Importar .docx" aria-label="Importar .docx" onClick={() => fileInput.current?.click()}><IconUpload width={16} /></Pill>
                <Pill size="small" variant="ghost" className="icon" title="Novo capítulo" aria-label="Novo capítulo" onClick={addChapter}><IconPlus width={16} /></Pill>
              </div>
              <input ref={fileInput} type="file" accept=".docx" hidden onChange={(e) => { void onImport(e.target.files?.[0]); e.target.value = '' }} />
            </div>
            <ol className="ch-list">
              {chapters.map((c, i) => (
                <li key={c.id} className={c.id === current?.id ? 'on' : ''}>
                  <button className="ch-btn" onClick={() => switchTo(c.id)}>
                    <span className="ch-n">{i + 1}</span>
                    <span className="ch-t">{c.title || 'Sem título'}</span>
                    <small className="faint">{(c.id === current?.id && liveWords !== null ? liveWords : c.wordCount).toLocaleString('pt-BR')}</small>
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
              <div className="spread"><small className="muted">Meta de hoje</small><small><b>{Math.max(0, todayWords).toLocaleString('pt-BR')}</b> / {book.dailyGoal}</small></div>
              <div className="bar"><i style={{ width: `${Math.max(0, goalPct)}%` }} /></div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      <section className="ms-stage">
        <div className="ms-toolbar glass">
          <Pill size="small" variant="ghost" onClick={() => setSide((v) => !v)} aria-pressed={side}>Capítulos</Pill>
          <Pill size="small" variant="ghost" onClick={() => setFocus((f) => !f)} title="Modo foco (Esc sai)"><IconFocus width={16} /> {focus ? 'Sair do foco' : 'Foco'}</Pill>
          <span className="row" style={{ gap: 2 }}>
            <Pill size="small" variant="ghost" className="icon" onClick={() => setFontSize((s) => Math.max(16, s - 1))} aria-label="Diminuir letra">A−</Pill>
            <Pill size="small" variant="ghost" className="icon" onClick={() => setFontSize((s) => Math.min(30, s + 1))} aria-label="Aumentar letra">A+</Pill>
          </span>
          <Pill size="small" variant="ghost" onClick={() => setAssist({ open: true, mode: 'revisao', range })}><IconSpark width={16} /> Assistente</Pill>
          <span className="faint ms-saved" aria-live="polite">{saved === 'salvo' ? 'Salvo' : 'Salvando…'}</span>
        </div>

        {current && (
          <motion.article key={current.id} className="page" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <input
              className="ch-title"
              defaultValue={current.title}
              aria-label="Título do capítulo"
              onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== current.title) void repos.chapters.update(current.id, { title: v }) }}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); editor.current?.el?.focus() } }}
            />
            <div className="ornament" aria-hidden="true">❦</div>
            <Editor
              key={current.id}
              ref={editor}
              initialHtml={current.content}
              onChange={onChange}
              fontSize={fontSize}
              placeholder="Era uma vez… (dica: “- ” vira travessão e “***” vira quebra de cena)"
              onSelectionChange={setRange}
            />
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

        <footer className="ms-status faint">
          <span>{chWords.toLocaleString('pt-BR')} palavras no capítulo</span>
          <span>{bookWords.toLocaleString('pt-BR')} no livro</span>
          <span>≈ {Math.max(1, Math.ceil(bookWords / WORDS_PER_PAGE))} páginas</span>
        </footer>
      </section>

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
