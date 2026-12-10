import { AnimatePresence, motion } from 'framer-motion'
import { useLiveQuery } from 'dexie-react-hooks'
import { useDeferredValue, useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { useWorkspace } from '../../auth/session'
import type { LayoutSettings } from '../../lib/db'
import { repos } from '../../lib/repository'
import { Field, ModuleHead, Pill, Tabs, downloadBlob, useToast } from '../../components/ui'
import { IconDownload } from '../../components/icons'
import { DEFAULT_LAYOUT, FONTS, MM, TRIMS, pageCss, pageInner, paginate, type Page } from './paginate'
import { buildEpub, exportPdf, printDocument } from './exporters'

const PAPER_MM_PER_PAGE = 0.06 // pólen 80 g ≈ 0,12 mm por folha

function Range({ label, value, min, max, step = 1, unit = 'mm', onChange }: { label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (v: number) => void }) {
  return (
    <label className="field">
      <span className="spread"><span>{label}</span><b>{value.toLocaleString('pt-BR')} {unit}</b></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  )
}

function useFit(el: HTMLElement | null, w: number, h: number) {
  const [k, setK] = useState(0.5)
  useLayoutEffect(() => {
    if (!el) return
    const ro = new ResizeObserver(() => setK(Math.min((el.clientWidth - 24) / w, (el.clientHeight - 80) / h, 1.4)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [el, w, h])
  return k
}

export default function Diagramacao() {
  const { book } = useWorkspace()
  const toast = useToast()
  const chapters = useLiveQuery(async () => (book ? (await repos.chapters.listByBook(book.id)).sort((a, b) => a.order - b.order) : []), [book?.id])
  const [s, setS] = useState<LayoutSettings>({ ...DEFAULT_LAYOUT, ...(book?.layout ?? {}) })
  const deferred = useDeferredValue(s)
  const [view, setView] = useState<'miolo' | 'capa'>('miolo')
  const [spread, setSpread] = useState(0)
  const [fontsReady, setFontsReady] = useState(false)
  const [stage, setStage] = useState<HTMLElement | null>(null)

  useEffect(() => { document.fonts.ready.then(() => setFontsReady(true)) }, [])
  // guarda as preferências de diagramação no livro
  useEffect(() => {
    if (!book) return
    const t = setTimeout(() => repos.books.update(book.id, { layout: s }, { silent: true }), 600)
    return () => clearTimeout(t)
  }, [s, book])

  const pages: Page[] = useMemo(
    () => (book && chapters && fontsReady ? paginate(book, chapters, deferred, 600) : []),
    [book, chapters, deferred, fontsReady],
  )
  const trim = TRIMS[s.trim]
  const pw = trim.w * MM, ph = trim.h * MM
  const spineMm = Math.max(3, pages.length * PAPER_MM_PER_PAGE)
  const k = useFit(stage, view === 'miolo' ? pw * 2 + 8 : (trim.w * 2 + spineMm + 6) * MM, view === 'miolo' ? ph : (trim.h + 6) * MM)

  const spreads = useMemo(() => {
    const out: (Page | null)[][] = [[null, pages[0] ?? null]]
    for (let i = 1; i < pages.length; i += 2) out.push([pages[i], pages[i + 1] ?? null])
    return out
  }, [pages])
  const cur = spreads[Math.min(spread, spreads.length - 1)] ?? [null, null]
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input,textarea,select')) return
      if (e.key === 'ArrowRight') setSpread((x) => Math.min(spreads.length - 1, x + 1))
      if (e.key === 'ArrowLeft') setSpread((x) => Math.max(0, x - 1))
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [spreads.length])

  if (!book || !chapters) return null
  const set = <K extends keyof LayoutSettings>(key: K, v: LayoutSettings[K]) => setS((x) => ({ ...x, [key]: v }))

  const onPdf = async () => {
    try { await exportPdf(book, paginate(book, chapters, s), s); toast('Na janela de impressão, escolha “Salvar como PDF” e margens “Nenhuma”.') }
    catch { toast('A impressão não pôde ser aberta aqui. No app instalado ela funciona.') }
  }
  const onEpub = () => {
    try { downloadBlob(buildEpub(book, chapters, s), `${book.title}.epub`); toast('EPUB gerado.') }
    catch { toast('Não consegui gerar o EPUB.') }
  }
  const coverW = trim.w * 2 + spineMm + 6, coverH = trim.h + 6
  const coverHtml = () => `<div class="cover-flat" style="width:${coverW}mm;height:${coverH}mm;background:${book.coverColor};color:${book.accentColor}">
    <div class="cv-back" style="left:3mm;top:3mm;width:${trim.w}mm;height:${trim.h}mm">${book.synopsis ? `<p>${book.synopsis.replace(/[<>&]/g, '')}</p>` : ''}</div>
    <div class="cv-spine" style="left:${3 + trim.w}mm;top:3mm;width:${spineMm}mm;height:${trim.h}mm"><span>${book.title.replace(/[<>&]/g, '')}</span></div>
    <div class="cv-front" style="left:${3 + trim.w + spineMm}mm;top:3mm;width:${trim.w}mm;height:${trim.h}mm"><i>❦</i><h1>${book.title.replace(/[<>&]/g, '')}</h1>${book.subtitle ? `<p>${book.subtitle.replace(/[<>&]/g, '')}</p>` : ''}<b>${book.author.replace(/[<>&]/g, '')}</b></div>
  </div>`
  const onCoverPdf = async () => {
    try { await printDocument(`<div class="sheet">${coverHtml()}</div>`, COVER_CSS, coverW, coverH) }
    catch { toast('A impressão não pôde ser aberta aqui. No app instalado ela funciona.') }
  }

  return (
    <>
      <ModuleHead title="Diagramação" sub="Ajuste o miolo e veja o livro aberto, como vai sair da gráfica.">
        <Tabs id="diag" value={view} onChange={setView} items={[{ id: 'miolo', label: 'Miolo' }, { id: 'capa', label: 'Capa' }]} />
        <Pill onClick={onEpub}><IconDownload width={16} /> EPUB</Pill>
        <Pill variant="primary" onClick={view === 'miolo' ? onPdf : onCoverPdf}><IconDownload width={16} /> PDF de gráfica</Pill>
      </ModuleHead>

      <div className="diag">
        <aside className="diag-panel glass">
          <Field label="Formato">
            <select className="select" value={s.trim} onChange={(e) => set('trim', e.target.value as LayoutSettings['trim'])}>
              {Object.entries(TRIMS).map(([k2, t]) => <option key={k2} value={k2}>{t.label}</option>)}
            </select>
          </Field>
          <Field label="Fonte do texto">
            <select className="select" value={s.font} onChange={(e) => set('font', e.target.value)} style={{ fontFamily: s.font }}>
              {FONTS.map((f) => <option key={f} value={f} style={{ fontFamily: f }}>{f}</option>)}
            </select>
          </Field>
          <Range label="Corpo" value={s.fontSize} min={9} max={14} step={0.5} unit="pt" onChange={(v) => set('fontSize', v)} />
          <Range label="Entrelinha" value={s.leading} min={1.15} max={1.9} step={0.05} unit="×" onChange={(v) => set('leading', v)} />
          <Range label="Recuo do parágrafo" value={s.indent} min={0} max={14} onChange={(v) => set('indent', v)} />
          <Range label="Espaço entre parágrafos" value={s.paragraphSpacing} min={0} max={1} step={0.1} unit="em" onChange={(v) => set('paragraphSpacing', v)} />
          <details open>
            <summary>Margens</summary>
            <Range label="Superior" value={s.marginTop} min={8} max={35} onChange={(v) => set('marginTop', v)} />
            <Range label="Inferior" value={s.marginBottom} min={8} max={35} onChange={(v) => set('marginBottom', v)} />
            <Range label="Interna (lombada)" value={s.marginInner} min={10} max={35} onChange={(v) => set('marginInner', v)} />
            <Range label="Externa" value={s.marginOuter} min={8} max={30} onChange={(v) => set('marginOuter', v)} />
          </details>
          <Field label="Cabeçalho">
            <select className="select" value={s.header} onChange={(e) => set('header', e.target.value as LayoutSettings['header'])}>
              <option value="title-chapter">Livro (esq.) · Capítulo (dir.)</option>
              <option value="author-title">Autora (esq.) · Livro (dir.)</option>
              <option value="none">Sem cabeçalho</option>
            </select>
          </Field>
          <Field label="Numeração de páginas">
            <select className="select" value={s.pageNumbers} onChange={(e) => set('pageNumbers', e.target.value as LayoutSettings['pageNumbers'])}>
              <option value="bottom-center">Rodapé, centro</option>
              <option value="bottom-outer">Rodapé, canto externo</option>
              <option value="top-outer">Topo, canto externo</option>
              <option value="none">Sem números</option>
            </select>
          </Field>
          <label className="row"><input type="checkbox" checked={s.dropCap} onChange={(e) => set('dropCap', e.target.checked)} /> Letra capitular</label>
          <label className="row"><input type="checkbox" checked={s.chapterOrnament} onChange={(e) => set('chapterOrnament', e.target.checked)} /> Ornamento e número no capítulo</label>
          <Pill size="small" variant="ghost" onClick={() => setS(DEFAULT_LAYOUT)}>Restaurar padrão</Pill>
        </aside>

        <section className="diag-stage glass" ref={setStage}>
          <style>{pageCss(deferred, '.bp')}{COVER_CSS}</style>
          {view === 'miolo' ? (
            <>
              <AnimatePresence mode="wait">
                <motion.div key={spread} className="spread-view" style={{ width: pw * 2 + 8, height: ph, scale: k }}
                  initial={{ opacity: 0, rotateY: -8 }} animate={{ opacity: 1, rotateY: 0 }} exit={{ opacity: 0, rotateY: 8 }} transition={{ duration: 0.35 }}>
                  {cur.map((p, i) => (
                    <div key={i} className={`bp ${p ? '' : 'bp-none'} ${i === 0 ? 'verso' : 'recto'}`} style={{ width: pw, height: ph }}
                      dangerouslySetInnerHTML={{ __html: p ? pageInner(p, book, deferred) : '' }} />
                  ))}
                </motion.div>
              </AnimatePresence>
              <div className="diag-nav">
                <Pill size="small" className="icon" onClick={() => setSpread((x) => Math.max(0, x - 1))} aria-label="Páginas anteriores">‹</Pill>
                <small className="muted">{pages.length ? `Páginas ${cur[0]?.n ?? ''}${cur[0] && cur[1] ? '–' : ''}${cur[1]?.n ?? ''} de ${pages.length}` : 'Paginando…'}</small>
                <Pill size="small" className="icon" onClick={() => setSpread((x) => Math.min(spreads.length - 1, x + 1))} aria-label="Próximas páginas">›</Pill>
              </div>
            </>
          ) : (
            <>
              <div style={{ position: 'absolute', left: '50%', top: 'calc(50% - 18px)', transform: `translate(-50%, -50%) scale(${k})` }} dangerouslySetInnerHTML={{ __html: coverHtml() }} />
              <div className="diag-nav"><small className="muted">Capa aberta com 3 mm de sangria · lombada de {spineMm.toFixed(1).replace('.', ',')} mm para {pages.length} páginas</small></div>
            </>
          )}
        </section>
      </div>
    </>
  )
}

const COVER_CSS = `
.cover-flat{position:relative;box-shadow:0 30px 60px rgba(0,0,0,.4);font-family:'Cormorant Garamond',serif;background-image:linear-gradient(135deg,rgba(255,255,255,.08),rgba(0,0,0,.25))}
.cover-flat>div{position:absolute;box-sizing:border-box}
.cover-flat::after{content:'';position:absolute;inset:3mm;border:1px dashed rgba(255,255,255,.35);pointer-events:none}
.cv-front{display:grid;place-items:center;align-content:center;text-align:center;gap:4mm;padding:14mm;border:1.2mm double currentColor;background-clip:content-box}
.cv-front h1{font-family:Cinzel,serif;font-weight:500;font-size:11mm;line-height:1.1;margin:0;text-transform:uppercase}
.cv-front p{margin:0;font-style:italic;font-size:6mm}
.cv-front i{font-style:normal;font-size:8mm}
.cv-front b{font-family:Cinzel,serif;font-weight:500;letter-spacing:.2em;font-size:4mm;margin-top:20mm;text-transform:uppercase}
.cv-spine{display:grid;place-items:center;border-left:1px dashed rgba(255,255,255,.3);border-right:1px dashed rgba(255,255,255,.3)}
.cv-spine span{writing-mode:vertical-rl;font-family:Cinzel,serif;font-size:4mm;letter-spacing:.15em;text-transform:uppercase;white-space:nowrap}
.cv-back{padding:22mm 16mm;color:rgba(250,240,220,.9);font-size:4.6mm;line-height:1.45}
`
