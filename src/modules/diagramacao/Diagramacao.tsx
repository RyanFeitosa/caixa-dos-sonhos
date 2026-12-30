import { useLiveQuery } from 'dexie-react-hooks'
import { Suspense, lazy, useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useWorkspace } from '../../auth/session'
import type { Chapter, LayoutSettings } from '../../lib/db'
import { countWords, getSetting, repos, setSetting } from '../../lib/repository'
import { Field, ModuleHead, Pill, downloadBlob, useToast } from '../../components/ui'
import { IconDownload, IconLayout } from '../../components/icons'
import { DEFAULT_LAYOUT, FONTS, MM, TRIMS, pageCss, paginate, type Page } from './paginate'
import { DEFAULT_COVER, dpiOf, geometry, slotRect, spineWidth, type DadosCapa } from './CapaAberta'
import { LivroAberto, folhasDe } from './LivroAberto'
import { Folhear } from './Folhear'
import { conferirCapa, conferirEbook, conferirEstilo, conferirGrafica, conferirLeitura, conferirTexto, consertar, margemMinima, type Aviso, type Etapa } from './conferir'
import { buildEpub, exportPdf } from './exporters'
import '../../styles/diagramacao.css'
const CoverStudio = lazy(() => import('./Capa'))

const ETAPAS: { id: Etapa; nome: string }[] = [
  { id: 'texto', nome: 'Texto' }, { id: 'estilo', nome: 'Estilo' }, { id: 'leitura', nome: 'Leitura' }, { id: 'grafica', nome: 'Gráfica' }, { id: 'capa', nome: 'Capa' }, { id: 'ebook', nome: 'E-book' },
]
/** Pontos de partida: mudam só letra, espaço e ornamentos, nunca o formato nem as margens. */
const MODELOS: { nome: string; letra: string; s: Partial<LayoutSettings> }[] = [
  { nome: 'Romance clássico', letra: 'EB Garamond', s: { font: 'EB Garamond', fontSize: 11.5, leading: 1.45, indent: 6, paragraphSpacing: 0, dropCap: true, chapterOrnament: true, header: 'title-chapter', pageNumbers: 'bottom-center' } },
  { nome: 'Conto de fadas', letra: 'Cormorant Garamond', s: { font: 'Cormorant Garamond', fontSize: 13, leading: 1.4, indent: 7, paragraphSpacing: 0, dropCap: true, chapterOrnament: true, header: 'none', pageNumbers: 'bottom-center' } },
  { nome: 'Limpo e direto', letra: 'Georgia', s: { font: 'Georgia', fontSize: 10.5, leading: 1.5, indent: 5, paragraphSpacing: 0, dropCap: false, chapterOrnament: false, header: 'author-title', pageNumbers: 'bottom-outer' } },
]
interface Saidas { pdf?: { at: number; de: string }; epub?: { at: number; de: string } }

function Range({ label, value, min, max, step = 1, unit = 'mm', onChange }: { label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (v: number) => void }) {
  return (
    <label className="field">
      <span className="spread"><span>{label}</span><b>{value.toLocaleString('pt-BR')} {unit}</b></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  )
}

function Avisos({ lista, bom, onPagina, onCap, onCorrige, onCorrigeTudo }: { lista: Aviso[]; bom: string; onPagina?: (n: number) => void; onCap?: (id: string) => void; onCorrige?: (a: Aviso[]) => void; onCorrigeTudo?: boolean }) {
  const [tudo, setTudo] = useState(false)
  if (!lista.length) return <p className="dg-bom">{bom}</p>
  const da = lista.filter((a) => a.corrige), vis = tudo ? lista : lista.slice(0, 8)
  return (
    <div className="dg-avisos">
      {onCorrigeTudo && da.length > 1 && <Pill size="small" onClick={() => onCorrige?.(da)}>Corrigir tudo ({da.length})</Pill>}
      <ul>
        {vis.map((a) => (
          <li key={a.id}>
            <b>{a.texto}</b>{a.dica && <small>{a.dica}</small>}
            {(a.pagina || a.corrige || a.capId) && <span className="row">
              {a.pagina && <button onClick={() => onPagina?.(a.pagina!)}>Ir à página {a.pagina}</button>}
              {a.corrige && <button onClick={() => onCorrige?.([a])}>Corrigir</button>}
              {a.capId && <button onClick={() => onCap?.(a.capId!)}>Abrir capítulo</button>}
            </span>}
          </li>
        ))}
      </ul>
      {lista.length > vis.length && <button className="dg-mais" onClick={() => setTudo(true)}>Mostrar os outros {lista.length - vis.length}</button>}
    </div>
  )
}

export default function Diagramacao() {
  const { book, ownerId, profile, setActiveChapterId } = useWorkspace()
  const toast = useToast()
  const bookId = book?.id
  const chapters = useLiveQuery(async () => (bookId ? (await repos.chapters.listByBook(bookId)).sort((a, b) => a.order - b.order) : []), [bookId])
  const covers = useLiveQuery(() => (bookId ? repos.covers.listByBook(bookId) : []), [bookId])
  const [s, setS] = useState<LayoutSettings>({ ...DEFAULT_LAYOUT, ...(book?.layout ?? {}) })
  const deferred = useDeferredValue(s)
  const [etapa, setEtapaRaw] = useState<Etapa>(() => { const v = sessionStorage.getItem('cds:diag-etapa') as Etapa; return ETAPAS.some((e) => e.id === v) ? v : 'estilo' })
  const setEtapa = (e: Etapa) => { setEtapaRaw(e); try { sessionStorage.setItem('cds:diag-etapa', e) } catch { /* */ } }
  const [pag, setPag] = useState(1)
  const [folheando, setFolheando] = useState(false)
  const [fontsReady, setFontsReady] = useState(false)
  const [stage, setStage] = useState<HTMLElement | null>(null)
  const [tam, setTam] = useState({ w: 0, h: 0 })
  const [saidas, setSaidas] = useState<Saidas>({})
  const [desfaz, setDesfaz] = useState<{ n: number; antes: { id: string; content: string; depois: string }[] } | null>(null)

  useEffect(() => { document.fonts.ready.then(() => setFontsReady(true)) }, [])
  // a letra escolhida pode ainda não ter sido carregada: medir antes disso daria páginas erradas
  const [letra, setLetra] = useState('')
  useEffect(() => {
    let vivo = true
    void Promise.allSettled(['', 'italic ', 'bold '].map((v) => document.fonts.load(`${v}16px "${deferred.font}"`))).then(() => { if (vivo) setLetra(deferred.font) })
    return () => { vivo = false }
  }, [deferred.font])
  useEffect(() => { if (bookId) void getSetting<Saidas>(ownerId, `diag:${bookId}`, {}).then(setSaidas) }, [bookId, ownerId])

  /* guarda as preferências no livro só quando elas mudam de verdade */
  const salvo = useRef(JSON.stringify(s))
  const salvar = useCallback(() => {
    const j = JSON.stringify(s)
    if (!bookId || j === salvo.current) return
    salvo.current = j
    void repos.books.update(bookId, { layout: s }, { silent: true })
  }, [s, bookId])
  const salvarRef = useRef(salvar)
  useEffect(() => { salvarRef.current = salvar; const t = setTimeout(salvar, 600); return () => clearTimeout(t) }, [salvar])
  useEffect(() => {
    const sai = () => salvarRef.current()
    window.addEventListener('pagehide', sai)
    return () => { window.removeEventListener('pagehide', sai); sai() }
  }, [])

  // só o que aparece impresso faz paginar de novo
  const rosto = `${book?.title}|${book?.subtitle}|${book?.author}`
  const pages: Page[] = useMemo(
    () => (book && chapters && fontsReady && letra ? paginate(book, chapters, deferred) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rosto, chapters, deferred, fontsReady, letra],
  )
  const total = pages.length
  const comPar = Math.max(8, total + (total % 2))
  const trim = TRIMS[s.trim], tDef = TRIMS[deferred.trim]
  const pw = tDef.w * MM, ph = tDef.h * MM

  useLayoutEffect(() => {
    if (!stage) return
    const ro = new ResizeObserver(() => setTam({ w: stage.clientWidth, h: stage.clientHeight }))
    ro.observe(stage)
    return () => ro.disconnect()
  }, [stage])
  const uma = tam.w > 0 && tam.w < 560
  const k = Math.max(0.1, Math.min((tam.w - (uma ? 28 : 64)) / (uma ? pw : pw * 2), (tam.h - 84) / ph, 1.5))
  const folhas = useMemo(() => folhasDe(pages, uma), [pages, uma])
  const atual = Math.min(Math.max(1, pag), Math.max(1, total))
  const at = uma ? atual - 1 : Math.floor(atual / 2)
  const setAt = useCallback((n: number) => setPag(uma ? n + 1 : n === 0 ? 1 : n * 2), [uma])

  const inicio = useMemo(() => { const m = new Map<string, number>(); for (const p of pages) if (p.opening && p.chapterId) m.set(p.chapterId, p.n); return m }, [pages])
  const capAtual = pages[Math.min(total, atual + (uma ? 0 : atual % 2 ? 0 : 1)) - 1]?.chapterId ?? pages[atual - 1]?.chapterId

  const capa: DadosCapa = useMemo(() => ({ ...DEFAULT_COVER, bg: book?.coverColor || DEFAULT_COVER.bg, ink: book?.accentColor || DEFAULT_COVER.ink, ...(covers?.[0] ?? {}) }), [covers, book?.coverColor, book?.accentColor])
  const imagemCapa = book?.coverImage || capa.images.capa?.src || null

  /* ---------- checagens ---------- */
  const avisos = useMemo<Record<Etapa, Aviso[]>>(() => {
    const g = geometry(tDef.w, tDef.h, spineWidth(capa.pagesOverride || comPar, capa.paper), capa.flaps, capa.flapW, capa.bleed)
    const dpis = Object.entries(capa.images).flatMap(([slot, img]) => {
      const sl = slot as keyof typeof capa.images
      if (!img || (capa.mode === 'inteira') !== (sl === 'inteira') || (sl.startsWith('orelha') && !capa.flaps)) return []
      const r = slotRect(g, sl)
      return [{ nome: sl === 'inteira' ? 'capa inteira' : sl === 'capa' ? 'frente' : sl.startsWith('orelha') ? 'orelha' : sl, dpi: dpiOf(img, r.w, r.h) }]
    })
    return {
      texto: conferirTexto(chapters ?? []), estilo: conferirEstilo(deferred), leitura: conferirLeitura(pages), grafica: conferirGrafica(deferred, total),
      capa: book ? conferirCapa(covers?.[0], book, dpis) : [], ebook: book ? conferirEbook(book, chapters ?? [], !!imagemCapa) : [],
    }
  }, [chapters, deferred, pages, total, comPar, capa, covers, book, imagemCapa, tDef])

  // muda quando o texto ou a diagramação muda: diz se o arquivo gerado ainda vale
  const versao = useMemo(() => `${JSON.stringify(s)}|${rosto}|${(chapters ?? []).map((c) => `${c.id}:${c.content.length}:${c.updatedAt}`).join()}`, [s, rosto, chapters])
  const assinatura = useMemo(() => { let h = 0; for (let i = 0; i < versao.length; i++) h = (h * 31 + versao.charCodeAt(i)) | 0; return String(h) }, [versao])
  const gerou = (tipo: keyof Saidas) => { const n = { ...saidas, [tipo]: { at: Date.now(), de: assinatura } }; setSaidas(n); if (bookId) void setSetting(ownerId, `diag:${bookId}`, n) }
  const feita = (e: Etapa) => (e === 'grafica' ? saidas.pdf?.de === assinatura : e === 'ebook' ? saidas.epub?.de === assinatura : e === 'capa' ? !!covers?.length : total > 2)

  const irPara = (e: Etapa, d: number) => { const i = ETAPAS.findIndex((x) => x.id === e) + d; const n = ETAPAS[(i + ETAPAS.length) % ETAPAS.length]; setEtapa(n.id); document.getElementById(`etapa-${n.id}`)?.focus() }
  useEffect(() => {
    if (folheando || etapa === 'capa') return
    const tecla = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input,textarea,select,[role=tablist]')) return
      if (e.key === 'ArrowRight') setPag((x) => (uma ? Math.min(total, x + 1) : Math.min(total, x === 1 ? 2 : x + 2)))
      if (e.key === 'ArrowLeft') setPag((x) => Math.max(1, x - (uma ? 1 : 2)))
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [total, uma, folheando, etapa])

  if (!book || !chapters) return null
  const set = <K extends keyof LayoutSettings>(key: K, v: LayoutSettings[K]) => setS((x) => ({ ...x, [key]: v }))
  const abrirCap = (id: string) => { setActiveChapterId(id); location.hash = 'manuscrito' }

  const corrigir = async (lista: Aviso[]) => {
    const porCap = new Map<string, string>()
    for (const a of lista) { const ch = chapters.find((c) => c.id === a.capId); if (ch && a.corrige) porCap.set(ch.id, consertar(porCap.get(ch.id) ?? ch.content, a.corrige)) }
    const antes = [...porCap].map(([id, depois]) => ({ id, content: chapters.find((c) => c.id === id)!.content, depois }))
    for (const a of antes) await repos.chapters.update(a.id, { content: a.depois, wordCount: countWords(a.depois) })
    setDesfaz({ n: lista.length, antes })
  }
  const desfazer = async () => {
    for (const a of desfaz?.antes ?? []) { const ch = chapters.find((c) => c.id === a.id); if (ch?.content === a.depois) await repos.chapters.update(a.id, { content: a.content, wordCount: countWords(a.content) }) }
    setDesfaz(null)
    toast('O texto voltou a ser como era.')
  }
  const onPdf = async () => {
    try { await exportPdf(book, paginate(book, chapters, s), s); gerou('pdf'); toast('Na janela de impressão, escolha “Salvar como PDF” e margens “Nenhuma”.') }
    catch { toast('A impressão não pôde ser aberta aqui. No app instalado ela funciona.') }
  }
  const onEpub = () => {
    try { downloadBlob(buildEpub(book, chapters, s, imagemCapa), `${book.title}.epub`); gerou('epub'); toast('E-book gerado.') }
    catch { toast('Não consegui gerar o e-book.') }
  }
  const quando = (x?: { at: number; de: string }) => x && <p className="faint">Último arquivo: {new Date(x.at).toLocaleString('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}.{x.de !== assinatura && ' O livro mudou depois disso.'}</p>
  const naoProntos = chapters.filter((c: Chapter) => c.status && c.status !== 'pronto').length
  const comum = { onPagina: setPag, onCap: abrirCap }

  const painel: Record<Etapa, ReactNode> = {
    texto: <>
      <h2>Texto</h2>
      <p className="muted">{chapters.length} capítulos, {chapters.reduce((n, c) => n + c.wordCount, 0).toLocaleString('pt-BR')} palavras.{naoProntos > 0 && ` ${naoProntos} ainda em rascunho ou revisão.`}</p>
      {desfaz && <p className="dg-feito">{desfaz.n === 1 ? 'Corrigido.' : `${desfaz.n} correções feitas.`} <button onClick={() => void desfazer()}>Desfazer</button></p>}
      <Avisos lista={avisos.texto} bom="O texto está limpo para diagramar." onCorrige={(a) => void corrigir(a)} onCorrigeTudo {...comum} />
    </>,
    estilo: <>
      <h2>Estilo</h2>
      <div className="dg-modelos">{MODELOS.map((m) => <button key={m.nome} aria-pressed={Object.entries(m.s).every(([x, v]) => s[x as keyof LayoutSettings] === v)} onClick={() => setS((x) => ({ ...x, ...m.s }))}><span style={{ fontFamily: `'${m.letra}', serif` }}>Aa</span>{m.nome}</button>)}</div>
      {avisos.estilo.length > 0 && <Avisos lista={avisos.estilo} bom="" />}
      <Field label="Fonte do texto"><select className="select" value={s.font} onChange={(e) => set('font', e.target.value)} style={{ fontFamily: s.font }}>{FONTS.map((f) => <option key={f} value={f} style={{ fontFamily: f }}>{f}</option>)}</select></Field>
      <Range label="Corpo" value={s.fontSize} min={9} max={14} step={0.5} unit="pt" onChange={(v) => set('fontSize', v)} />
      <Range label="Entrelinha" value={s.leading} min={1.15} max={1.9} step={0.05} unit="×" onChange={(v) => set('leading', v)} />
      <Range label="Recuo do parágrafo" value={s.indent} min={0} max={14} onChange={(v) => set('indent', v)} />
      <Range label="Espaço entre parágrafos" value={s.paragraphSpacing} min={0} max={1} step={0.1} unit="em" onChange={(v) => set('paragraphSpacing', v)} />
      <label className="row"><input type="checkbox" checked={s.dropCap} onChange={(e) => set('dropCap', e.target.checked)} /> Letra capitular</label>
      <label className="row"><input type="checkbox" checked={s.chapterOrnament} onChange={(e) => set('chapterOrnament', e.target.checked)} /> Número e ornamento no capítulo</label>
      <Field label="Cabeçalho">
        <select className="select" value={s.header} onChange={(e) => set('header', e.target.value as LayoutSettings['header'])}><option value="title-chapter">Livro à esquerda, capítulo à direita</option><option value="author-title">Autoria à esquerda, livro à direita</option><option value="none">Sem cabeçalho</option></select>
      </Field>
      <Field label="Número da página">
        <select className="select" value={s.pageNumbers} onChange={(e) => set('pageNumbers', e.target.value as LayoutSettings['pageNumbers'])}><option value="bottom-center">Embaixo, no centro</option><option value="bottom-outer">Embaixo, no canto de fora</option><option value="top-outer">Em cima, no canto de fora</option><option value="none">Sem números</option></select>
      </Field>
      <Pill size="small" variant="ghost" onClick={() => setS(DEFAULT_LAYOUT)}>Restaurar padrão</Pill>
    </>,
    leitura: <>
      <h2>Leitura</h2>
      <p className="muted">Folheie como quem compra o livro. Aqui ficam as páginas que pedem atenção.</p>
      <Pill variant="gold" onClick={() => setFolheando(true)}><IconLayout width={16} /> Folhear o livro</Pill>
      <label className="row"><input type="checkbox" checked={!!s.keepLines} onChange={(e) => set('keepLines', e.target.checked)} /> Evitar linhas sozinhas no alto e no pé</label>
      <Avisos lista={avisos.leitura} bom="Nenhuma linha solta nem página quase vazia." {...comum} />
    </>,
    grafica: <>
      <h2>Gráfica</h2>
      <p className="muted">{total} páginas, lombada de cerca de {spineWidth(comPar, capa.paper).toLocaleString('pt-BR')} mm.</p>
      <Avisos lista={avisos.grafica} bom="Medidas boas para impressão." />
      {s.marginInner < margemMinima(total) && <Pill size="small" onClick={() => set('marginInner', Math.ceil(margemMinima(total)))}>Usar {Math.ceil(margemMinima(total))} mm na margem interna</Pill>}
      <Field label="Formato"><select className="select" value={s.trim} onChange={(e) => set('trim', e.target.value as LayoutSettings['trim'])}>{Object.entries(TRIMS).map(([id, t]) => <option key={id} value={id}>{t.label}</option>)}</select></Field>
      <Range label="Margem superior" value={s.marginTop} min={8} max={35} onChange={(v) => set('marginTop', v)} />
      <Range label="Margem inferior" value={s.marginBottom} min={8} max={35} onChange={(v) => set('marginBottom', v)} />
      <Range label="Margem interna (lombada)" value={s.marginInner} min={8} max={35} onChange={(v) => set('marginInner', v)} />
      <Range label="Margem externa" value={s.marginOuter} min={8} max={30} onChange={(v) => set('marginOuter', v)} />
      <Pill variant="primary" onClick={() => void onPdf()}><IconDownload width={16} /> Gerar PDF do miolo</Pill>
      {quando(saidas.pdf)}
    </>,
    capa: null,
    ebook: <>
      <h2>E-book</h2>
      <p className="muted">Um arquivo EPUB com sumário, para Kindle, Kobo e celular. Nele, quem lê escolhe o tamanho da letra.</p>
      {imagemCapa && <img className="dg-ecapa" src={imagemCapa} alt="Imagem de capa do e-book" />}
      <Avisos lista={avisos.ebook} bom="Tudo certo para gerar." />
      <Pill variant="primary" onClick={onEpub} disabled={!chapters.length}><IconDownload width={16} /> Gerar EPUB</Pill>
      {quando(saidas.epub)}
    </>,
  }

  return (
    <>
      <ModuleHead title="Diagramação">
        <Pill onClick={() => setFolheando(true)} disabled={!total}><IconLayout width={16} /> Folhear</Pill>
      </ModuleHead>
      <div className="dg-etapas" role="tablist" aria-label="Etapas do livro">
        {ETAPAS.map((e) => {
          const n = avisos[e.id].length, ok = !n && feita(e.id)
          return (
            <button key={e.id} id={`etapa-${e.id}`} role="tab" aria-selected={etapa === e.id} tabIndex={etapa === e.id ? 0 : -1} className={n ? 'avisa' : ok ? 'ok' : 'falta'} onClick={() => setEtapa(e.id)}
              onKeyDown={(k2) => { if (k2.key === 'ArrowRight') irPara(e.id, 1); if (k2.key === 'ArrowLeft') irPara(e.id, -1) }}>
              <i aria-hidden>{n ? (n > 99 ? '99' : n) : ok ? '✓' : ''}</i>{e.nome}<span className="so-leitor">{n ? `, ${n} avisos` : ok ? ', pronta' : ', por fazer'}</span>
            </button>
          )
        })}
      </div>

      {etapa === 'capa' ? <>
        {avisos.capa.length > 0 && <div className="dg-capa-avisos"><Avisos lista={avisos.capa} bom="" /></div>}
        <Suspense fallback={<p className="muted">Abrindo a capa…</p>}><CoverStudio book={book} trim={trim} autoPages={comPar} /></Suspense>
      </> : (
        <div className="dg">
          <nav className="dg-caps glass" aria-label="Capítulos">
            <button aria-current={!capAtual} onClick={() => setPag(1)}><span>Folha de rosto</span><small>p. 1</small></button>
            {chapters.map((c) => <button key={c.id} aria-current={capAtual === c.id} onClick={() => setPag(inicio.get(c.id) ?? 1)}><span>{c.title}</span><small>{inicio.has(c.id) ? `p. ${inicio.get(c.id)}` : ''}</small></button>)}
          </nav>
          <section className="dg-palco glass" ref={setStage} aria-label="Livro aberto">
            <style>{pageCss(deferred, '.bp')}</style>
            {total > 0 && tam.w > 0 ? <LivroAberto folhas={folhas} book={book} s={deferred} at={at} onAt={setAt} pw={pw} ph={ph} k={k} uma={uma} /> : <p className="muted">Montando as páginas…</p>}
            <div className="dg-nav">
              <Pill size="small" className="icon" disabled={at <= 0} onClick={() => setAt(at - 1)} aria-label="Páginas anteriores">‹</Pill>
              <label>Página <input type="number" min={1} max={total} value={atual} onChange={(e) => { const n = Number(e.target.value); if (n >= 1 && n <= total) setPag(n) }} /> de {total}</label>
              <Pill size="small" className="icon" disabled={at >= (uma ? folhas.length - 1 : folhas.length)} onClick={() => setAt(at + 1)} aria-label="Próximas páginas">›</Pill>
            </div>
          </section>
          <aside className="diag-panel dg-painel glass" role="tabpanel" aria-labelledby={`etapa-${etapa}`}>{painel[etapa]}</aside>
        </div>
      )}
      <Folhear aberto={folheando} onClose={(n) => { setFolheando(false); setPag(n) }} pages={pages} book={book} s={deferred} capa={capa} profile={profile} pagina={atual} />
    </>
  )
}
