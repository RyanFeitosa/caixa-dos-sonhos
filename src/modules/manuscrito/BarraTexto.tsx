import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Book, Chapter, ChapterStatus, LayoutSettings } from '../../lib/db'
import { repos } from '../../lib/repository'
import { readImage, useToast } from '../../components/ui'
import { IconImage, IconRedo, IconUndo } from '../../components/icons'
import { FONTS } from '../diagramacao/paginate'
import type { EditorHandle } from './Editor'

export const STATUS: Record<ChapterStatus, { label: string; color: string }> = {
  rascunho: { label: 'Rascunho', color: '#9a8c75' },
  revisao: { label: 'Em revisão', color: '#e0a13c' },
  pronto: { label: 'Pronto', color: '#5fb48a' },
}
export const statusOf = (c: Chapter): ChapterStatus => c.status ?? 'rascunho'

const Quebra = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d="M3 12h4M17 12h4M12 8.6l1 2.4 2.4 1-2.4 1-1 2.4-1-2.4-2.4-1 2.4-1z" /></svg>
export const Lupa = ({ size = 16 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>

/** Caixinha que abre embaixo de um botão da barra. Fecha ao tocar fora ou com Esc. */
function Gaveta({ label, title, children, on }: { label: ReactNode; title: string; children: ReactNode; on?: boolean }) {
  const [at, setAt] = useState<{ left: number; top: number } | null>(null)
  const btn = useRef<HTMLButtonElement>(null)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!at) return
    const out = (e: PointerEvent) => { const t = e.target as Node; if (!box.current?.contains(t) && !btn.current?.contains(t)) setAt(null) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setAt(null); btn.current?.focus() } }
    window.addEventListener('pointerdown', out); window.addEventListener('keydown', esc)
    return () => { window.removeEventListener('pointerdown', out); window.removeEventListener('keydown', esc) }
  }, [at])
  const toggle = () => {
    if (at) return setAt(null)
    const r = btn.current!.getBoundingClientRect()
    setAt({ left: Math.max(12, Math.min(r.left, window.innerWidth - 292)), top: r.bottom + 10 })
  }
  return (
    <>
      <button ref={btn} className={`bt ${on || at ? 'on' : ''}`} title={title} aria-label={title} aria-expanded={!!at} onClick={toggle}>{label}</button>
      {at && <div ref={box} className="bt-gaveta" role="dialog" aria-label={title} style={at}>{children}</div>}
    </>
  )
}

function Medida({ label, value, min, max, step, unit, onChange }: { label: string; value: number; min: number; max: number; step: number; unit: string; onChange: (v: number) => void }) {
  return <label className="field"><span className="spread"><span>{label}</span><b>{value.toLocaleString('pt-BR')} {unit}</b></span><input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} /></label>
}

/** Formatação do texto, situação do capítulo e ilustração de abertura. */
export function BarraTexto({ editor, book, chapter, layout, onSearch, searching }: {
  editor: React.RefObject<EditorHandle | null>
  book: Book
  chapter: Chapter
  layout: LayoutSettings
  onSearch: () => void
  searching: boolean
}) {
  const toast = useToast()
  const [mark, setMark] = useState({ b: false, i: false })
  useEffect(() => {
    const on = () => {
      const el = editor.current?.el, n = window.getSelection()?.anchorNode
      const inside = !!el && !!n && el.contains(n)
      const b = inside && document.queryCommandState('bold'), i = inside && document.queryCommandState('italic')
      setMark((m) => (m.b === b && m.i === i ? m : { b, i }))
    }
    document.addEventListener('selectionchange', on)
    return () => document.removeEventListener('selectionchange', on)
  }, [editor])

  /** Volta o cursor ao texto antes de aplicar (no celular o toque no botão pode tirá-lo de lá). */
  const inText = () => {
    const el = editor.current?.el
    if (!el) return null
    const sel = window.getSelection()
    if (!sel?.rangeCount || !el.contains(sel.anchorNode)) {
      el.focus()
      const r = document.createRange()
      r.selectNodeContents(el.lastElementChild ?? el); r.collapse(false)
      sel?.removeAllRanges(); sel?.addRange(r)
    }
    return window.getSelection()
  }
  const run = (cmd: string) => { if (inText()) document.execCommand(cmd) }
  const quotes = () => {
    const sel = inText()
    if (!sel?.rangeCount) return
    if (sel.isCollapsed) { document.execCommand('insertText', false, '“”'); sel.modify('move', 'backward', 'character'); return }
    // primeiro o fim, depois o começo: a formatação do trecho fica como está
    const { startContainer, startOffset, endContainer, endOffset } = sel.getRangeAt(0)
    sel.collapse(endContainer, endOffset); document.execCommand('insertText', false, '”')
    sel.collapse(startContainer, startOffset); document.execCommand('insertText', false, '“')
  }
  const dash = () => { if (inText()) document.execCommand('insertText', false, '—') }
  const sceneBreak = () => {
    const sel = inText()
    if (!sel) return
    sel.collapseToEnd()
    const node = sel.anchorNode
    const p = (node instanceof Element ? node : node?.parentElement)?.closest('p')
    if (p?.textContent?.trim()) document.execCommand('insertParagraph')
    document.execCommand('insertText', false, '***')
    document.execCommand('insertParagraph')
    editor.current?.commit()
  }
  const setLayout = (patch: Partial<LayoutSettings>) => void repos.books.update(book.id, { layout: { ...layout, ...patch } }, { silent: true })
  const setPlate = async (f?: File) => {
    if (!f) return
    try { await repos.chapters.update(chapter.id, { plate: await readImage(f, 1800) }); toast('Ilustração colocada. Ela aparece de frente para a abertura do capítulo, na Diagramação.') }
    catch { toast('Não consegui abrir essa imagem.') }
  }
  const keep = (e: React.MouseEvent) => e.preventDefault() // não tira o cursor do texto
  const st = statusOf(chapter)

  return (
    <>
      <Gaveta label={<span className="bt-aa">Aa</span>} title="Letra do livro">
        <label className="field"><span>Fonte</span>
          <select className="select" value={layout.font} style={{ fontFamily: layout.font }} onChange={(e) => setLayout({ font: e.target.value })}>{FONTS.map((f) => <option key={f} style={{ fontFamily: f }}>{f}</option>)}</select></label>
        <Medida label="Corpo" value={layout.fontSize} min={9} max={14} step={0.5} unit="pt" onChange={(v) => setLayout({ fontSize: v })} />
        <Medida label="Entrelinha" value={layout.leading} min={1.15} max={1.9} step={0.05} unit="×" onChange={(v) => setLayout({ leading: v })} />
        <Medida label="Recuo" value={layout.indent} min={0} max={14} step={1} unit="mm" onChange={(v) => setLayout({ indent: v })} />
        <label className="row"><input type="checkbox" checked={layout.dropCap} onChange={(e) => setLayout({ dropCap: e.target.checked })} /> Letra capitular</label>
        <small className="faint">Vale para o livro todo, igual na Diagramação.</small>
      </Gaveta>
      <span className="bt-sep" />
      <button className={`bt ${mark.i ? 'on' : ''}`} onMouseDown={keep} onClick={() => run('italic')} title="Itálico (Ctrl+I)" aria-label="Itálico" aria-pressed={mark.i}><i className="serif">I</i></button>
      <button className={`bt ${mark.b ? 'on' : ''}`} onMouseDown={keep} onClick={() => run('bold')} title="Negrito (Ctrl+B)" aria-label="Negrito" aria-pressed={mark.b}><b className="serif">B</b></button>
      <button className="bt" onMouseDown={keep} onClick={quotes} title="Aspas" aria-label="Aspas"><span className="serif">“ ”</span></button>
      <button className="bt" onMouseDown={keep} onClick={dash} title="Travessão" aria-label="Travessão">—</button>
      <button className="bt" onMouseDown={keep} onClick={sceneBreak} title="Quebra de cena" aria-label="Quebra de cena"><Quebra /></button>
      <Gaveta label={<IconImage width={17} />} title="Ilustração do capítulo" on={!!chapter.plate}>
        {chapter.plate ? <img className="bt-plate" src={chapter.plate} alt="Ilustração deste capítulo" /> : <p className="muted wp-small" style={{ margin: 0 }}>Uma imagem de página inteira, de frente para a abertura deste capítulo.</p>}
        <div className="row">
          <label className="wp-btn">{chapter.plate ? 'Trocar' : 'Escolher imagem'}<input type="file" accept="image/*" hidden onChange={(e) => { void setPlate(e.target.files?.[0]); e.target.value = '' }} /></label>
          {chapter.plate && <button className="wp-btn ghost" onClick={() => void repos.chapters.update(chapter.id, { plate: null })}>Tirar</button>}
        </div>
      </Gaveta>
      <span className="bt-sep" />
      <button className="bt" onMouseDown={keep} onClick={() => run('undo')} title="Desfazer (Ctrl+Z)" aria-label="Desfazer"><IconUndo width={17} /></button>
      <button className="bt" onMouseDown={keep} onClick={() => run('redo')} title="Refazer (Ctrl+Y)" aria-label="Refazer"><IconRedo width={17} /></button>
      <button className={`bt ${searching ? 'on' : ''}`} onClick={onSearch} title="Procurar no livro (Ctrl+F)" aria-label="Procurar no livro" aria-pressed={searching}><Lupa /></button>
      <label className="bt-status" title="Situação do capítulo">
        <i style={{ background: STATUS[st].color }} />
        <select value={st} aria-label="Situação do capítulo" onChange={(e) => void repos.chapters.update(chapter.id, { status: e.target.value as ChapterStatus })}>
          {(Object.keys(STATUS) as ChapterStatus[]).map((k) => <option key={k} value={k}>{STATUS[k].label}</option>)}
        </select>
      </label>
    </>
  )
}
