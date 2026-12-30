import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useRef, useState } from 'react'
import { repos } from '../../../lib/repository'
import type { Language } from '../../../lib/db'
import { Empty, Pill, downloadBlob, useToast } from '../../../components/ui'
import { IconPlus, IconTrash, IconBrush, IconUndo } from '../../../components/icons'
import {
  STYLES, VARIETIES, drawnPath, glyphPath, inventoryFor, langName, namesWithMeaning, phonemeCounts, phonemes, styleOf, translate,
  type Variety, type WordOut,
} from './engine'

type P = { bookId: string; ownerId: string }

const newSeed = () => (Math.random() * 2 ** 31) >>> 0

/** Glifos de uma palavra ou frase, lado a lado, como SVG. */
export function Script({ lang, text, size = 28, color = 'currentColor' }: { lang: Language; text: string; size?: number; color?: string }) {
  const words = text.split(/\s+/).filter(Boolean)
  const W = 20, gap = 2, space = 12
  let x = 0
  const items: { d: string; x: number }[] = []
  for (const w of words) {
    for (const ph of phonemes(w.replace(/[^\p{L}']/gu, ''), lang)) {
      const drawn = lang.drawn?.[ph]
      items.push({ d: drawn?.length ? drawnPath(drawn) : glyphPath(lang, ph), x })
      x += W + gap
    }
    x += space
  }
  const total = Math.max(20, x - space - gap)
  return (
    <svg className="lg-script" viewBox={`-2 0 ${total + 4} 28`} height={size} width={(size / 28) * (total + 4)} aria-label={text} role="img">
      {items.map((it, i) => <path key={i} d={it.d} transform={`translate(${it.x} 0)`} fill="none" stroke={color} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />)}
    </svg>
  )
}

async function svgToPng(svg: SVGSVGElement, scale = 3): Promise<Blob> {
  const clone = svg.cloneNode(true) as SVGSVGElement
  clone.querySelectorAll('path').forEach((p) => p.setAttribute('stroke', '#2a1c10'))
  const w = Number(svg.getAttribute('width')), h = Number(svg.getAttribute('height'))
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml' }))
  const img = new Image()
  await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url })
  const c = document.createElement('canvas')
  c.width = Math.ceil(w * scale) + 40; c.height = Math.ceil(h * scale) + 40
  const g = c.getContext('2d')!
  g.fillStyle = '#f4ead6'; g.fillRect(0, 0, c.width, c.height)
  g.drawImage(img, 20, 20, w * scale, h * scale)
  URL.revokeObjectURL(url)
  return new Promise((res) => c.toBlob((b) => res(b!), 'image/png'))
}

export function Linguas({ bookId, ownerId }: P) {
  const toast = useToast()
  const list = useLiveQuery(() => repos.languages.listByBook(bookId), [bookId])
  const [selId, setSelId] = useState<string | null>(() => localStorage.getItem('cds:lingua'))
  const [cur, setCur] = useState<Language | null>(null)
  const [history, setHistory] = useState<Language[]>([])
  const [style, setStyle] = useState('boreal')
  const [sentence, setSentence] = useState('A rainha viu o mar')
  const [variety, setVariety] = useState<Variety>('padrao')
  const [draw, setDraw] = useState<string | null>(null)
  const [nameOffset, setNameOffset] = useState(0)
  const saveT = useRef<number | undefined>(undefined)
  const outRef = useRef<HTMLDivElement>(null)

  const sel = list?.find((l) => l.id === selId) ?? list?.[0] ?? null
  useEffect(() => { if (sel && sel.id !== cur?.id) { setCur(sel); setHistory([]); setStyle(sel.style) } }, [sel, cur?.id])
  useEffect(() => { if (sel) try { localStorage.setItem('cds:lingua', sel.id) } catch { /* */ } }, [sel])

  const persist = (next: Language, now = false) => {
    setCur(next)
    window.clearTimeout(saveT.current)
    const go = () => { const { id, name, style, seed, num, speakers, consonants, vowels, drawn, lexicon } = next; void repos.languages.update(id, { name, style, seed, num, speakers, consonants, vowels, drawn, lexicon }, { silent: true }) }
    if (now) go(); else saveT.current = window.setTimeout(go, 400)
  }

  const create = async (st = style) => {
    const seed = newSeed()
    const inv = inventoryFor(st, seed)
    const core = { seed, style: st, ...inv }
    const l = await repos.languages.create(ownerId, { bookId, name: langName(core), style: st, seed, num: 1000 + (seed % 9000), speakers: '', ...inv, drawn: {}, lexicon: {} })
    setSelId(l.id); setCur(l); setHistory([])
  }

  const reroll = () => {
    if (!cur) return
    setHistory((h) => [...h.slice(-9), cur])
    const seed = newSeed()
    const inv = inventoryFor(cur.style, seed)
    persist({ ...cur, seed, num: 1000 + (seed % 9000), ...inv, name: langName({ seed, style: cur.style, ...inv }), drawn: {} }, true)
  }
  const back = () => {
    const prev = history[history.length - 1]
    if (!prev || !cur) return
    setHistory((h) => h.slice(0, -1))
    persist({ ...prev, id: cur.id, speakers: cur.speakers, lexicon: cur.lexicon }, true)
  }
  const pickStyle = (st: string) => {
    setStyle(st)
    if (!cur || cur.style === st) return
    setHistory((h) => [...h.slice(-9), cur])
    const inv = inventoryFor(st, cur.seed)
    persist({ ...cur, style: st, ...inv, name: langName({ seed: cur.seed, style: st, ...inv }), drawn: {} }, true)
  }

  const words: WordOut[] = useMemo(() => (cur ? translate(cur, sentence, variety) : []), [cur, sentence, variety])
  const counts = useMemo(() => (cur ? phonemeCounts(cur) : new Map<string, number>()), [cur])
  const names = useMemo(() => (cur ? namesWithMeaning(cur, 8, nameOffset) : []), [cur, nameOffset])

  if (!list) return null

  const head = (
    <div className="lg-head">
      <div>
        <p className="eyebrow">Idiomas do mundo</p>
        <h2 className="display">Crie uma língua com som, escrita e sentido</h2>
        <p className="muted">Escolha um estilo sonoro. A língua nasce com alfabeto próprio, fonemas e um tradutor. Se quiser, desenhe as letras à mão.</p>
      </div>
      <div className="lg-styles" role="radiogroup" aria-label="Estilo sonoro">
        {STYLES.map((s) => <button key={s.id} role="radio" aria-checked={(cur?.style ?? style) === s.id} className={`chip ${(cur?.style ?? style) === s.id ? 'on' : ''}`} onClick={() => pickStyle(s.id)}>{s.label}</button>)}
      </div>
    </div>
  )

  if (list.length === 0 || !cur) {
    return (
      <div className="lg">
        {head}
        <Empty title="Nenhuma língua ainda" action={<Pill variant="primary" onClick={() => create()}>Criar a primeira língua ({styleOf(style).label})</Pill>}>
          Os povos de "O Destino dos 7" podem falar do seu jeito.
        </Empty>
      </div>
    )
  }

  const st = styleOf(cur.style)
  const romanized = words.map((w) => w.word).join(' ')
  const romanUp = romanized.toUpperCase() + (romanized ? '.' : '')
  const allCons = [...new Set([...st.consonants, ...cur.consonants])]
  const allVows = [...new Set([...st.vowels, ...cur.vowels])]
  const alphabet = [...cur.consonants, ...cur.vowels]

  const toggle = (kind: 'consonants' | 'vowels', ph: string) => {
    const has = cur[kind].includes(ph)
    if (has && cur[kind].length <= 2) return toast('A língua precisa de pelo menos dois sons desse tipo.')
    persist({ ...cur, [kind]: has ? cur[kind].filter((x) => x !== ph) : [...cur[kind], ph] }, true)
  }
  const fix = (w: WordOut) => {
    const lemma = w.gloss.split(' · ')[0]
    const base = w.sylls.join('')
    persist({ ...cur, lexicon: { ...(cur.lexicon ?? {}), [lemma]: base } }, true)
    toast(`"${lemma}" agora é sempre "${base}".`)
  }
  const unfix = (k: string) => { const lx = { ...(cur.lexicon ?? {}) }; delete lx[k]; persist({ ...cur, lexicon: lx }, true) }

  const copyGlyphs = async () => {
    const svg = outRef.current?.querySelector('svg')
    if (!svg) return
    const png = await svgToPng(svg as SVGSVGElement)
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })])
      toast('A frase na escrita da língua foi copiada como imagem.')
    } catch {
      downloadBlob(png, `${cur.name}-frase.png`)
      toast('Seu navegador não deixou copiar imagem: baixei o PNG.')
    }
  }
  const copyLatin = async () => {
    try { await navigator.clipboard.writeText(romanUp); toast('Copiado em letras nossas.') } catch { toast(romanUp) }
  }
  const remove = async () => {
    if (!confirm(`Excluir a língua ${cur.name}?`)) return
    await repos.languages.remove(cur.id)
    setSelId(null); setCur(null)
  }

  return (
    <div className="lg">
      {head}

      <div className="lg-langs">
        {list.map((l) => <button key={l.id} className={`chip ${l.id === cur.id ? 'on' : ''}`} onClick={() => setSelId(l.id)}>{l.name}</button>)}
        <button className="chip" onClick={() => create(cur.style)}><IconPlus width={14} /> idioma</button>
        <button className="chip" onClick={() => setDraw(alphabet[0])}><IconBrush width={14} /> Desenhe o seu (a escrita, à mão)</button>
      </div>

      <label className="lg-who">
        <span>Quem fala esta língua</span>
        <input className="input" value={cur.speakers ?? ''} placeholder="Os povos do norte, a corte de Elyra…" onChange={(e) => persist({ ...cur, speakers: e.target.value })} />
      </label>

      <div className="lg-grid">
        <section className="panel glass lg-card">
          <p className="eyebrow">A língua · Língua nº {cur.num}</p>
          <input className="lg-name display" value={cur.name} aria-label="Nome da língua" onChange={(e) => persist({ ...cur, name: e.target.value })} />
          <div className="lg-name-glyph"><Script lang={cur} text={cur.name} size={40} /></div>
          <p className="lg-note"><b>{st.label.toUpperCase()}</b> · {st.note}</p>
          <div className="row">
            <Pill size="small" variant="primary" onClick={reroll}>Sortear outra língua</Pill>
            <Pill size="small" variant="ghost" onClick={back} disabled={!history.length}><IconUndo width={14} /> Voltar à anterior</Pill>
            <Pill size="small" variant="ghost" onClick={remove} aria-label="Excluir língua"><IconTrash width={14} /></Pill>
          </div>

          <h4>Consoantes</h4>
          <div className="lg-phs">
            {allCons.map((c) => <button key={c} className={`lg-ph ${cur.consonants.includes(c) ? 'on' : ''}`} onClick={() => toggle('consonants', c)} title={cur.consonants.includes(c) ? 'Toque para tirar da língua' : 'Toque para pôr na língua'}>{c}{cur.consonants.includes(c) && <small>{counts.get(c) ?? 0}</small>}</button>)}
          </div>
          <h4>Vogais</h4>
          <div className="lg-phs">
            {allVows.map((v) => <button key={v} className={`lg-ph ${cur.vowels.includes(v) ? 'on' : ''}`} onClick={() => toggle('vowels', v)}>{v}{cur.vowels.includes(v) && <small>{counts.get(v) ?? 0}</small>}</button>)}
          </div>
          <p className="faint" style={{ fontSize: 12 }}>O número é quantas vezes o som aparece numa amostra de palavras. Tirar ou pôr um som muda as palavras novas.</p>
        </section>

        <section className="panel glass lg-card">
          <p className="eyebrow">Alfabeto</p>
          <div className="lg-alpha">
            {alphabet.map((ph) => (
              <button key={ph} className={`lg-letter ${cur.drawn?.[ph]?.length ? 'drawn' : ''}`} onClick={() => setDraw(ph)} title="Desenhar à mão">
                <Script lang={cur} text={ph} size={34} />
                <span>{ph}</span>
              </button>
            ))}
          </div>
          <p className="faint" style={{ fontSize: 12 }}>Toque numa letra para desenhar a sua versão. As letras desenhadas ficam com um ponto dourado.</p>

          <p className="eyebrow" style={{ marginTop: 18 }}>Nomes com significado</p>
          <ul className="lg-names">
            {names.map((n) => <li key={n.name + n.meaning}><b>{n.name}</b><span className="faint">{n.meaning}</span></li>)}
          </ul>
          <Pill size="small" variant="ghost" onClick={() => setNameOffset((o) => o + 8)}>Outros nomes</Pill>
        </section>
      </div>

      <section className="panel glass lg-tr">
        <div className="spread wrap">
          <p className="eyebrow">Tradutor</p>
          <label className="row" style={{ gap: 8 }}><span className="faint">Variedade</span>
            <select className="select" value={variety} onChange={(e) => setVariety(e.target.value as Variety)}>{VARIETIES.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}</select>
          </label>
        </div>
        <input className="input lg-in" value={sentence} onChange={(e) => setSentence(e.target.value)} placeholder="Escreva uma frase em português" aria-label="Frase em português" />
        {words.length > 0 && (
          <>
            <div className="lg-out" ref={outRef}><Script lang={cur} text={romanized} size={44} /></div>
            <p className="lg-roman display">{romanUp}</p>
            <table className="lg-table">
              <thead><tr><th>Palavra</th><th>Quer dizer</th><th>Como se fala</th><th /></tr></thead>
              <tbody>
                {words.map((w, i) => (
                  <tr key={i}>
                    <td><b>{w.word}</b></td>
                    <td>{w.pt.toLowerCase()} <span className="faint">({w.gloss}){w.isNew ? ' · palavra nova' : ''}</span></td>
                    <td className="lg-say">{w.sylls.map((s, j) => <span key={j}>{j ? '·' : ''}{j === w.stress && w.sylls.length > 1 ? <b>{s.toUpperCase()}</b> : s}</span>)}</td>
                    <td>{w.isNew && <button className="chip" onClick={() => fix(w)} title="Guardar no dicionário: a palavra não muda mais">Fixar</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="row">
              <Pill size="small" onClick={copyGlyphs}>Copiar na escrita da língua</Pill>
              <Pill size="small" variant="ghost" onClick={copyLatin}>Copiar em letras nossas</Pill>
            </div>
          </>
        )}
        {Object.keys(cur.lexicon ?? {}).length > 0 && (
          <>
            <p className="eyebrow" style={{ marginTop: 16 }}>Dicionário fixado</p>
            <div className="lg-dict">
              {Object.entries(cur.lexicon ?? {}).map(([k, v]) => <span key={k} className="chip">{k} = <b>{v}</b><button onClick={() => unfix(k)} aria-label={`Soltar ${k}`}>×</button></span>)}
            </div>
          </>
        )}
      </section>

      {draw && <DrawPad lang={cur} ph={draw} alphabet={alphabet} onPick={setDraw} onClose={() => setDraw(null)} onSave={(ph, strokes) => persist({ ...cur, drawn: { ...(cur.drawn ?? {}), [ph]: strokes } }, true)} />}
    </div>
  )
}

/** Prancheta para desenhar uma letra à mão (traços normalizados 0..1). */
function DrawPad({ lang, ph, alphabet, onPick, onClose, onSave }: { lang: Language; ph: string; alphabet: string[]; onPick: (p: string) => void; onClose: () => void; onSave: (ph: string, s: number[][][]) => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [strokes, setStrokes] = useState<number[][][]>(() => lang.drawn?.[ph] ?? [])
  const cur = useRef<number[][] | null>(null)
  useEffect(() => { setStrokes(lang.drawn?.[ph] ?? []) }, [ph, lang.drawn])

  useEffect(() => {
    const c = ref.current; if (!c) return
    const g = c.getContext('2d')!
    g.clearRect(0, 0, c.width, c.height)
    g.strokeStyle = 'rgba(180,150,100,.25)'; g.lineWidth = 1
    g.beginPath(); g.moveTo(0, c.height * 0.5); g.lineTo(c.width, c.height * 0.5); g.moveTo(c.width / 2, 0); g.lineTo(c.width / 2, c.height); g.stroke()
    g.strokeStyle = '#2a1c10'; g.lineWidth = 9; g.lineCap = 'round'; g.lineJoin = 'round'
    for (const s of strokes) { g.beginPath(); s.forEach(([x, y], i) => (i ? g.lineTo(x * c.width, y * c.height) : g.moveTo(x * c.width, y * c.height))); if (s.length === 1) g.lineTo(s[0][0] * c.width + 0.1, s[0][1] * c.height); g.stroke() }
  }, [strokes])

  const pt = (e: React.PointerEvent) => { const r = ref.current!.getBoundingClientRect(); return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))] }
  return (
    <div className="lg-draw-wrap" onClick={onClose}>
      <div className="lg-draw panel glass glass-strong" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={`Desenhar a letra ${ph}`}>
        <div className="spread"><h3>Desenhe a letra “{ph}”</h3><button className="pill small ghost" onClick={onClose}>Fechar</button></div>
        <div className="lg-draw-row">
          <canvas ref={ref} width={300} height={420} className="lg-canvas"
            onPointerDown={(e) => { (e.target as Element).setPointerCapture(e.pointerId); cur.current = [pt(e)]; setStrokes((s) => [...s, cur.current!]) }}
            onPointerMove={(e) => { if (!cur.current) return; const p = pt(e); const last = cur.current[cur.current.length - 1]; if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 0.012) return; cur.current = [...cur.current, p]; setStrokes((s) => [...s.slice(0, -1), cur.current!]) }}
            onPointerUp={() => { cur.current = null }} />
          <div className="lg-draw-side">
            <p className="faint">Gerada</p>
            <svg viewBox="0 0 20 28" width={60} height={84}><path d={glyphPath(lang, ph)} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" /></svg>
            <p className="faint">Outras letras</p>
            <div className="lg-draw-letters">{alphabet.map((a) => <button key={a} className={`chip ${a === ph ? 'on' : ''}`} onClick={() => onPick(a)}>{a}</button>)}</div>
          </div>
        </div>
        <div className="row">
          <Pill size="small" variant="primary" onClick={() => { onSave(ph, strokes.filter((s) => s.length)); const i = alphabet.indexOf(ph); if (i < alphabet.length - 1) onPick(alphabet[i + 1]) }}>Salvar e próxima</Pill>
          <Pill size="small" variant="ghost" onClick={() => setStrokes((s) => s.slice(0, -1))}>Desfazer traço</Pill>
          <Pill size="small" variant="ghost" onClick={() => setStrokes([])}>Limpar</Pill>
          <Pill size="small" variant="ghost" onClick={() => { onSave(ph, []); setStrokes([]) }}>Usar a gerada</Pill>
        </div>
      </div>
    </div>
  )
}
