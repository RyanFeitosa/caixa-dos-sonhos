import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useWorkspace } from '../../auth/session'
import { repos } from '../../lib/repository'
import type { Book, Cover, CoverImage, CoverSlot } from '../../lib/db'
import { Field, Pill, Tabs, downloadBlob, useToast } from '../../components/ui'
import { IconDownload, IconImage, IconTrash } from '../../components/icons'
import { MM } from './paginate'
import { printDocument } from './exporters'
import { Livro3D } from './Livro3D'
import { ArteCapa, COVER2_CSS, DEFAULT_COVER, PAPERS, SAFE, dpiOf, fmt, geometry, slotRect, spineWidth } from './CapaAberta'

export { DEFAULT_COVER }

const DPI = 300

const px = (mm: number) => Math.round((mm / 25.4) * DPI)
const esc = (s: string) => s.replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]!))


async function loadImage(file: File): Promise<CoverImage> {
  const url = URL.createObjectURL(file)
  const img = new Image()
  await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url })
  const k = Math.min(1, 5200 / Math.max(img.width, img.height))
  const c = document.createElement('canvas')
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  URL.revokeObjectURL(url)
  return { src: c.toDataURL('image/jpeg', 0.9), w: c.width, h: c.height, zoom: 1, x: 50, y: 50 }
}

/** Molde vetorial (SVG em milímetros reais) com sangria, dobras, margens de segurança e medidas. */
export function templateSvg(g: ReturnType<typeof geometry>, info: string) {
  const { W, H, b, parts, th } = g
  const o: string[] = []
  o.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}mm" height="${H}mm" viewBox="0 0 ${W} ${H}" font-family="Arial, Helvetica, sans-serif">`)
  o.push(`<title>${esc(info)}</title>`)
  o.push(`<g id="fundo"><rect width="${W}" height="${H}" fill="#ffffff"/></g>`)
  o.push(`<g id="sangria" fill="#e8474f" fill-opacity="0.16"><path fill-rule="evenodd" d="M0 0H${W}V${H}H0Z M${b} ${b}V${b + th}H${W - b}V${b}Z"/></g>`)
  o.push(`<g id="corte" fill="none" stroke="#111" stroke-width="0.25"><rect x="${b}" y="${b}" width="${W - 2 * b}" height="${th}"/></g>`)
  o.push(`<g id="dobras" stroke="#2a6fd6" stroke-width="0.3" stroke-dasharray="2 1.2">`)
  for (const p of parts.slice(1)) o.push(`<line x1="${p.x}" y1="0" x2="${p.x}" y2="${H}"/>`)
  o.push(`</g><g id="seguranca" fill="none" stroke="#1aa36f" stroke-width="0.25" stroke-dasharray="1 1">`)
  for (const p of parts) if (p.w > 2 * SAFE + 2) o.push(`<rect x="${p.x + SAFE}" y="${b + SAFE}" width="${p.w - 2 * SAFE}" height="${th - 2 * SAFE}"/>`)
  o.push(`</g><g id="medidas" fill="#333" text-anchor="middle">`)
  for (const p of parts) {
    const cx = p.x + p.w / 2, cy = b + th / 2
    if (p.slot === 'lombada') {
      o.push(`<text transform="translate(${cx} ${cy}) rotate(-90)" font-size="${Math.min(4, p.w * 0.45)}" dy="${Math.min(4, p.w * 0.45) * 0.35}">LOMBADA ${fmt(p.w)} mm</text>`)
    } else {
      o.push(`<text x="${cx}" y="${cy - 4}" font-size="6" font-weight="bold">${p.label.toUpperCase()}</text>`)
      o.push(`<text x="${cx}" y="${cy + 4}" font-size="4">${fmt(p.w)} × ${fmt(th)} mm</text>`)
      o.push(`<text x="${cx}" y="${cy + 10}" font-size="3" fill="#777">${px(p.w)} × ${px(th)} px a 300 dpi (sem sangria)</text>`)
    }
  }
  const back = parts.find((p) => p.slot === 'contracapa')!
  o.push(`<rect x="${back.x + back.w - SAFE - 40}" y="${b + th - SAFE - 24}" width="40" height="24" fill="none" stroke="#999" stroke-width="0.3" stroke-dasharray="1 1"/>`)
  o.push(`<text x="${back.x + back.w - SAFE - 20}" y="${b + th - SAFE - 11}" font-size="3" fill="#999">ISBN / código de barras</text>`)
  o.push(`<text x="${W / 2}" y="${b * 0.75}" font-size="${Math.max(1.6, b * 0.5)}" fill="#a12">${esc(info)} · área vermelha = sangria de ${fmt(b)} mm (é cortada)</text>`)
  o.push(`</g></svg>`)
  return o.join('')
}

async function svgToPng(svg: string, wmm: number, hmm: number, dpi = DPI): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
  const img = new Image()
  await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url })
  const c = document.createElement('canvas')
  c.width = Math.round((wmm / 25.4) * dpi); c.height = Math.round((hmm / 25.4) * dpi)
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  URL.revokeObjectURL(url)
  return new Promise((res) => c.toBlob((b) => res(b!), 'image/png'))
}

interface Props { book: Book; trim: { w: number; h: number; label: string }; autoPages: number }

export default function CoverStudio({ book, trim, autoPages }: Props) {
  const { ownerId, profile } = useWorkspace()
  const toast = useToast()
  const rows = useLiveQuery(() => repos.covers.listByBook(book.id), [book.id])
  const row = rows?.[0]
  const creating = useRef(false)
  const [c, setC] = useState<Cover | null>(null)
  const [slot, setSlot] = useState<CoverSlot>('capa')
  const [guides, setGuides] = useState(true)
  const [em3d, setEm3d] = useState(false)
  const [synopsis, setSynopsis] = useState(book.synopsis ?? '')
  const saveT = useRef<number | undefined>(undefined)
  const falta = useRef<(() => void) | null>(null)
  useEffect(() => { const sai = () => falta.current?.(); window.addEventListener('pagehide', sai); return () => { window.removeEventListener('pagehide', sai); sai() } }, [])
  const sheet = useRef<HTMLDivElement>(null)
  const [stage, setStage] = useState<HTMLElement | null>(null)
  const [k, setK] = useState(0.4)

  useEffect(() => {
    if (!rows || row || creating.current) return
    creating.current = true
    void repos.covers.create(ownerId, { bookId: book.id, ...DEFAULT_COVER, bg: book.coverColor || DEFAULT_COVER.bg, ink: book.accentColor || DEFAULT_COVER.ink }).finally(() => { creating.current = false })
  }, [rows, row, ownerId, book])
  useEffect(() => { if (row && row.id !== c?.id) { setC({ ...DEFAULT_COVER, ...row }); setSlot(row.mode === 'inteira' ? 'inteira' : 'capa') } }, [row, c?.id])

  const set = (patch: Partial<Cover>) => {
    if (!c) return
    const next = { ...c, ...patch }
    setC(next)
    window.clearTimeout(saveT.current)
    falta.current = () => {
      window.clearTimeout(saveT.current); falta.current = null
      const { id, ownerId: _o, createdAt: _c, updatedAt: _u, deletedAt: _d, bookId: _b, ...rest } = next
      void repos.covers.update(id, rest, { silent: true })
    }
    saveT.current = window.setTimeout(() => falta.current?.(), 450)
  }
  const setImg = (s: CoverSlot, img: CoverImage | null) => {
    if (!c) return
    const images = { ...c.images }
    if (img) images[s] = img; else delete images[s]
    set({ images })
  }

  const pages = c?.pagesOverride || autoPages
  const sp = c ? spineWidth(pages, c.paper) : 3
  const g = useMemo(() => geometry(trim.w, trim.h, sp, c?.flaps ?? true, c?.flapW ?? 80, c?.bleed ?? 3), [trim, sp, c?.flaps, c?.flapW, c?.bleed])

  useLayoutEffect(() => {
    if (!stage) return
    const ro = new ResizeObserver(() => stage.clientWidth && setK(Math.min((stage.clientWidth - 40) / (g.W * MM), (stage.clientHeight - 90) / (g.H * MM), 1.2) || 0.4))
    ro.observe(stage)
    return () => ro.disconnect()
  }, [stage, g.W, g.H, em3d])

  if (!c) return <p className="muted">Abrindo a capa…</p>

  const info = `${book.title} · ${trim.label} · ${pages} páginas · ${PAPERS.find((p) => p.id === c.paper)?.label}`
  const rect = slotRect(g, slot)
  const curImg = c.images[slot]
  const dpi = curImg ? dpiOf(curImg, rect.w, rect.h) : 0
  const slotName = slot === 'inteira' ? 'capa inteira' : g.parts.find((p) => p.slot === slot)?.label.toLowerCase() ?? slot

  const pick = (s: CoverSlot) => { if (c.mode === 'inteira' && s !== 'inteira') { setSlot('inteira'); return } setSlot(s) }
  const onFile = async (f?: File) => {
    if (!f) return
    try { const img = await loadImage(f); setImg(slot, img); toast(`Imagem colocada na ${slotName}.`) } catch { toast('Não consegui abrir essa imagem.') }
  }
  const downloadSvg = () => downloadBlob(new Blob([templateSvg(g, info)], { type: 'image/svg+xml' }), `molde-capa-${book.title}.svg`)
  const downloadPng = async () => { toast('Gerando o molde em 300 dpi…'); downloadBlob(await svgToPng(templateSvg(g, info), g.W, g.H), `molde-capa-${book.title}-300dpi.png`) }
  const printCover = async () => {
    const el = sheet.current; if (!el) return
    const html = el.outerHTML.replace('cv-guides-on', '')
    try { await printDocument(`<div class="sheet">${html}</div>`, COVER2_CSS, g.W, g.H); toast('Na janela de impressão, escolha “Salvar como PDF” e margens “Nenhuma”.') }
    catch { toast('A impressão não pôde ser aberta aqui. No app instalado ela funciona.') }
  }

  const T = (n: number) => `${n}mm`
  const box = (p: { x: number; w: number }, pad = SAFE) => ({ left: T(p.x + pad), top: T(g.b + pad), width: T(p.w - 2 * pad), height: T(g.th - 2 * pad) })

  return (
    <div className="diag cv2">
      <aside className="diag-panel glass">
        <p className="eyebrow">Medidas</p>
        <p className="muted cv2-format">Formato <b>{trim.label}</b> (troque na etapa Gráfica)</p>
        <Field label="Papel do miolo">
          <select className="select" value={c.paper} onChange={(e) => set({ paper: e.target.value })}>{PAPERS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select>
        </Field>
        <Field label={`Páginas (${c.pagesOverride ? 'manual' : `do miolo: ${autoPages}`})`}>
          <input className="input" type="number" min={8} step={2} value={c.pagesOverride ?? ''} placeholder={String(autoPages)} onChange={(e) => set({ pagesOverride: e.target.value ? Math.max(8, Number(e.target.value)) : null })} />
        </Field>
        <label className="row"><input type="checkbox" checked={c.flaps} onChange={(e) => set({ flaps: e.target.checked })} /> Com orelhas</label>
        {c.flaps && <label className="field"><span className="spread"><span>Largura da orelha</span><b>{c.flapW} mm</b></span><input type="range" min={50} max={110} value={c.flapW} onChange={(e) => set({ flapW: Number(e.target.value) })} /></label>}
        <label className="field"><span className="spread"><span>Sangria</span><b>{c.bleed} mm</b></span><input type="range" min={3} max={5} step={1} value={c.bleed} onChange={(e) => set({ bleed: Number(e.target.value) })} /></label>

        <p className="eyebrow" style={{ marginTop: 6 }}>Arte</p>
        <div className="seg" role="radiogroup" aria-label="Como a arte entra">
          <button role="radio" aria-checked={c.mode === 'inteira'} className={c.mode === 'inteira' ? 'on' : ''} onClick={() => { set({ mode: 'inteira' }); setSlot('inteira') }}>Uma arte inteira</button>
          <button role="radio" aria-checked={c.mode === 'partes'} className={c.mode === 'partes' ? 'on' : ''} onClick={() => { set({ mode: 'partes' }); setSlot('capa') }}>Uma por parte</button>
        </div>
        {c.mode === 'partes' && (
          <div className="cv2-slots">{g.parts.map((p) => <button key={p.slot} className={`chip ${slot === p.slot ? 'on' : ''}`} onClick={() => setSlot(p.slot)}>{p.slot === 'lombada' ? 'Lombada' : p.label}{c.images[p.slot] ? ' •' : ''}</button>)}</div>
        )}
        <div className="cv2-upload">
          <p className="cv2-rec">Para a <b>{slotName}</b>: <b>{px(rect.w)} × {px(rect.h)} px</b> ({fmt(rect.w)} × {fmt(rect.h)} mm com sangria, 300 dpi)</p>
          <label className="pill small primary"><IconImage width={14} /> {curImg ? 'Trocar imagem' : 'Inserir imagem'}<input type="file" accept="image/*" hidden onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = '' }} /></label>
          {curImg && (
            <>
              <p className={`cv2-dpi ${dpi >= 280 ? 'ok' : dpi >= 200 ? 'meh' : 'bad'}`}>{dpi >= 280 ? `Resolução boa para gráfica (~${dpi} dpi).` : dpi >= 200 ? `Resolução aceitável (~${dpi} dpi). O ideal é 300.` : `Resolução baixa (~${dpi} dpi): vai sair borrada. Use uma imagem maior.`}</p>
              <label className="field"><span className="spread"><span>Zoom</span><b>{Math.round(curImg.zoom * 100)}%</b></span><input type="range" min={1} max={3} step={0.01} value={curImg.zoom} onChange={(e) => setImg(slot, { ...curImg, zoom: Number(e.target.value) })} /></label>
              <label className="field"><span className="spread"><span>Posição horizontal</span><b>{curImg.x}%</b></span><input type="range" min={0} max={100} value={curImg.x} onChange={(e) => setImg(slot, { ...curImg, x: Number(e.target.value) })} /></label>
              <label className="field"><span className="spread"><span>Posição vertical</span><b>{curImg.y}%</b></span><input type="range" min={0} max={100} value={curImg.y} onChange={(e) => setImg(slot, { ...curImg, y: Number(e.target.value) })} /></label>
              <Pill size="small" variant="ghost" onClick={() => setImg(slot, null)}><IconTrash width={13} /> Tirar imagem</Pill>
            </>
          )}
        </div>
        <div className="row"><label className="row"><input type="color" value={c.bg} onChange={(e) => set({ bg: e.target.value })} /> Fundo</label><label className="row"><input type="color" value={c.ink} onChange={(e) => set({ ink: e.target.value })} /> Letras</label></div>

        <p className="eyebrow" style={{ marginTop: 6 }}>Textos</p>
        <Field label="Linha acima do título (série)"><input className="input" value={c.series ?? ''} placeholder="Livro um da saga…" onChange={(e) => set({ series: e.target.value })} /></Field>
        <Field label="Posição do título">
          <select className="select" value={c.titlePos} onChange={(e) => set({ titlePos: e.target.value as Cover['titlePos'] })}><option value="alto">No alto</option><option value="centro">No centro</option><option value="baixo">Embaixo</option></select>
        </Field>
        <label className="field"><span className="spread"><span>Tamanho do título</span><b>{c.titleSize} mm</b></span><input type="range" min={7} max={22} step={0.5} value={c.titleSize} onChange={(e) => set({ titleSize: Number(e.target.value) })} /></label>
        <Field label="Título da contracapa"><input className="input" value={c.backTitle ?? ''} onChange={(e) => set({ backTitle: e.target.value })} /></Field>
        <Field label="Sinopse (contracapa)"><textarea className="textarea" rows={5} value={synopsis} onChange={(e) => { setSynopsis(e.target.value); void repos.books.update(book.id, { synopsis: e.target.value }, { silent: true }) }} /></Field>
        {c.flaps && <Field label="Orelha da direita (frases, outros livros)"><textarea className="textarea" rows={4} value={c.flapRight ?? ''} onChange={(e) => set({ flapRight: e.target.value })} /></Field>}
        {c.flaps && <p className="faint cv2-note">A orelha da esquerda usa sua foto e sua bio de Configurações › Dados da autora.</p>}
        <label className="row"><input type="checkbox" checked={c.barcode} onChange={(e) => set({ barcode: e.target.checked })} /> Reservar espaço do código de barras</label>
      </aside>

      <section className="cv2-right">
        <div className="cv2-bar">
          <Tabs id="capa-vista" value={em3d ? '3d' : 'aberta'} onChange={(v) => setEm3d(v === '3d')} items={[{ id: 'aberta', label: 'Aberta' }, { id: '3d', label: 'Em 3D' }]} />
          {!em3d && <label className="row"><input type="checkbox" checked={guides} onChange={(e) => setGuides(e.target.checked)} /> Mostrar guias</label>}
          <div className="row" style={{ marginLeft: 'auto' }}>
            <Pill size="small" onClick={downloadSvg}><IconDownload width={14} /> Molde SVG</Pill>
            <Pill size="small" onClick={downloadPng}><IconDownload width={14} /> Molde PNG 300 dpi</Pill>
            <Pill size="small" variant="primary" onClick={printCover}><IconDownload width={14} /> PDF da capa</Pill>
          </div>
        </div>
        <style>{COVER2_CSS}</style>
        {em3d && <div className="diag-stage glass cv2-stage"><Livro3D book={book} c={c} g={g} synopsis={synopsis} profile={profile} onFinish={(finish) => set({ finish })} /></div>}
        <div className="diag-stage glass cv2-stage" ref={setStage} hidden={em3d}>
          <div className="cv2-scale" style={{ width: g.W * MM * k, height: g.H * MM * k }}>
            <div style={{ transform: `scale(${k})`, transformOrigin: '0 0', width: `${g.W}mm`, height: `${g.H}mm` }}>
              <div ref={sheet} className={`cv2-sheet ${guides ? 'cv-guides-on' : ''}`} style={{ width: `${g.W}mm`, height: `${g.H}mm`, background: c.bg, color: c.ink }}>
                <ArteCapa book={book} c={c} g={g} synopsis={synopsis} profile={profile} />
                {guides && (
                  <div className="cv2-guides" aria-hidden>
                    <i className="bleed" style={{ borderWidth: `${g.b}mm` }} />
                    {g.parts.slice(1).map((p) => <i key={p.slot} className="fold" style={{ left: T(p.x) }} />)}
                    {g.parts.filter((p) => p.w > 2 * SAFE + 2).map((p) => <i key={p.slot + 's'} className="safe" style={box(p)} />)}
                  </div>
                )}
                {g.parts.map((p) => <button key={p.slot + 'h'} className={`cv2-hit ${slot === p.slot || (c.mode === 'inteira' && slot === 'inteira') ? 'on' : ''}`} style={{ left: T(p.x), top: 0, width: T(p.w), height: T(g.H) }} onClick={() => pick(p.slot)} aria-label={`Escolher ${p.label}`} />)}
              </div>
            </div>
          </div>
          <div className="cv2-labels" style={{ width: g.W * MM * k }}>
            {g.parts.map((p) => <span key={p.slot} style={{ left: p.x * MM * k, width: p.w * MM * k }}>{p.slot === 'lombada' ? `${fmt(p.w)} mm` : p.label}</span>)}
          </div>
        </div>

        <div className="cv2-table glass">
          <p className="eyebrow">Medidas recomendadas</p>
          <table>
            <thead><tr><th>Parte</th><th>Sem sangria</th><th>Com sangria</th><th>Imagem a 300 dpi</th></tr></thead>
            <tbody>
              <tr className="all"><td>Capa aberta inteira</td><td>{fmt(g.W - 2 * g.b)} × {fmt(g.th)} mm</td><td>{fmt(g.W)} × {fmt(g.H)} mm</td><td>{px(g.W)} × {px(g.H)} px</td></tr>
              {g.parts.map((p) => { const r = slotRect(g, p.slot); return <tr key={p.slot}><td>{p.slot === 'lombada' ? 'Lombada' : p.label}{p.slot.startsWith('orelha') ? (p.slot === 'orelhaEsq' ? ' (esquerda)' : ' (direita)') : ''}</td><td>{fmt(p.w)} × {fmt(g.th)} mm</td><td>{fmt(r.w)} × {fmt(r.h)} mm</td><td>{px(r.w)} × {px(r.h)} px</td></tr> })}
            </tbody>
          </table>
          <p className="faint cv2-note">Lombada calculada para {pages} páginas em {PAPERS.find((p) => p.id === c.paper)?.label} ({fmt(sp)} mm). Cada gráfica tem a sua tabela: confirme a lombada com ela antes de mandar o arquivo. Deixe textos importantes dentro da linha verde (margem de segurança de {SAFE} mm).</p>
        </div>
      </section>
    </div>
  )
}

