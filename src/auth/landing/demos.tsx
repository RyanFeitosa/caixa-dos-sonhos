import { useState } from 'react'

/* Demonstrações vivas da landing. São só HTML/CSS/SVG (nada de 3D nem imagens pesadas). */

/* ---------- Modo foco ---------- */
const TRECHO = [
  'A noite caiu sobre Aldoria como um manto antigo. Do alto da torre, Elyra contava os sinos do porto.',
  '— Você vem comigo? — perguntou Kairós, sem tirar os olhos do mar.',
  'Ela demorou a responder. Havia promessas que só se cumprem quando ninguém está olhando.',
  'Lá embaixo, as marés começavam a mudar de cor.',
]

export function FocusDemo() {
  const [on, setOn] = useState(false)
  return (
    <div className={`demo demo-foco ${on ? 'on' : ''}`}>
      <div className="df-app">
        <div className="df-side"><i /><i /><i /><i /><i /><i /></div>
        <div className="df-page">
          <div className="df-num">1</div>
          <div className="df-title">A maré de sal</div>
          {TRECHO.map((p, i) => <p key={i} className={i === 1 ? 'cur' : ''}>{i === 0 ? <><span className="cap">A</span>{p.slice(1)}</> : p}</p>)}
          <div className="df-foot">pág. 1 de 312 · 14 × 21 cm · EB Garamond 11,5</div>
        </div>
        <div className="df-panel"><b /><i /><i /><i /><b /><i /><i /></div>
      </div>
      <button type="button" className="lp-btn small" onClick={() => setOn((v) => !v)} aria-pressed={on}>
        {on ? 'Sair do modo foco' : 'Experimentar o modo foco'}
      </button>
    </div>
  )
}

/* ---------- Olhos do Guardião ---------- */
const SYN = ['mirou', 'fitou', 'contemplou', 'observou']
export function GuardianDemo() {
  const [words, setWords] = useState(['olhou', 'olhou', 'olhou'])
  const [open, setOpen] = useState<number | null>(null)
  const [contra, setContra] = useState<'aberta' | 'vista' | 'proposito'>('aberta')
  const rep = (i: number) => words[i] === 'olhou' && words.filter((w) => w === 'olhou').length > 1
  const W = ({ i }: { i: number }) => (
    <span className="dg-wrap">
      <button type="button" className={`dg-word ${rep(i) ? 'rep' : 'ok'}`} onClick={() => setOpen(open === i ? null : i)}>{words[i]}</button>
      {open === i && (
        <span className="dg-pop" role="dialog">
          <small>“olhou” aparece {words.filter((w) => w === 'olhou').length}× neste parágrafo</small>
          <span className="dg-chips">
            {SYN.map((s) => (
              <button key={s} type="button" onClick={() => { setWords((w) => w.map((x, k) => (k === i ? s : x))); setOpen(null) }}>{s}</button>
            ))}
          </span>
        </span>
      )}
    </span>
  )
  return (
    <div className="demo demo-guard">
      <div className="dg-page">
        <p>
          Elyra <W i={0} /> as torres, <W i={1} /> as muralhas e <W i={2} /> o mar que se perdia no escuro.
          Seus olhos <span className={`dg-contra ${contra === 'vista' ? 'flash' : ''} ${contra === 'proposito' ? 'ok' : ''}`}>azuis</span> brilhavam sob a lua.
        </p>
      </div>
      <div className={`dg-card ${contra === 'proposito' ? 'done' : ''}`}>
        {contra === 'proposito' ? (
          <p className="dg-done">Anotado: foi de propósito. O Guardião não vai mais marcar.</p>
        ) : (
          <>
            <b>Olhos de Elyra</b>
            <p>A ficha diz <em>“vermelhos”</em>. Aqui o texto diz <em>“azuis”</em>.</p>
            <div className="dg-actions">
              <button type="button" className="lp-btn small solid" onClick={() => setContra('vista')}>Ver no texto</button>
              <button type="button" className="lp-btn small" onClick={() => setContra('proposito')}>É de propósito</button>
            </div>
          </>
        )}
      </div>
      <p className="demo-hint">Toque numa palavra sublinhada.</p>
    </div>
  )
}

/* ---------- Estante ---------- */
const BOOKS = [
  { t: 'O Destino dos 7', c: '#7a1c22', d: '#3e0d12', h: 100 },
  { t: 'Cartas de Aldoria', c: '#1f4d5c', d: '#0f2a33', h: 90 },
  { t: 'A Torre de Sal', c: '#5d4a1d', d: '#33270c', h: 96 },
  { t: 'Contos do Norte', c: '#2e3d63', d: '#161f36', h: 86 },
  { t: 'Cadernos de Elyra', c: '#5a2f55', d: '#2f162c', h: 93 },
  { t: 'Mar de Vidro', c: '#235a44', d: '#103326', h: 88 },
  { t: 'Sinos do Porto', c: '#6b3b22', d: '#3a1e10', h: 97 },
]
export function ShelfDemo() {
  return (
    <div className="demo demo-shelf">
      <div className="ds-top">
        <div className="ds-ring" style={{ ['--p' as string]: 0.64 }}><span>64%</span></div>
        <div><b>O Destino dos 7</b><small>Capítulo 14 · 48.210 palavras · meta de hoje 620 / 800</small></div>
      </div>
      <div className="ds-shelf">
        {BOOKS.map((b) => (
          <div key={b.t} className="ds-book" style={{ ['--c' as string]: b.c, ['--d' as string]: b.d, height: `${b.h}%` }} tabIndex={0}>
            <span className="ds-spine">{b.t}</span>
            <span className="ds-cover"><em>{b.t}</em></span>
          </div>
        ))}
        <div className="ds-end" />
      </div>
      <p className="demo-hint">Passe o mouse ou toque num livro.</p>
    </div>
  )
}

/* ---------- Universo ---------- */
const FICHAS = [
  { n: 'Elyra', s: 'Herdeira das marés', tipo: 'Personagem', cor: '#7a1c22', attrs: [['Idade', '17 anos'], ['Olhos', 'vermelhos'], ['Cabelo', 'negro']], cit: 'citada em 14 de 14 capítulos' },
  { n: 'Kairós', s: 'Guardião do sino', tipo: 'Personagem', cor: '#1f4d5c', attrs: [['Idade', '23 anos'], ['Olhos', 'cinzentos'], ['Espécie', 'humano']], cit: 'citado em 11 de 14 capítulos' },
  { n: 'Aldoria', s: 'Reino costeiro', tipo: 'Local', cor: '#5d4a1d', attrs: [['Capital', 'Porto dos Sinos'], ['Clima', 'marítimo'], ['Regente', 'a Rainha Velha']], cit: 'citado em 9 de 14 capítulos' },
]
export function UniverseDemo() {
  const [sel, setSel] = useState(0)
  const f = FICHAS[sel]
  return (
    <div className="demo demo-uni">
      <div className="du-cards">
        {FICHAS.map((x, i) => (
          <button key={x.n} type="button" className={`du-card ${i === sel ? 'on' : ''}`} onClick={() => setSel(i)}>
            <span className="du-portrait" style={{ ['--c' as string]: x.cor }}>{x.n[0]}</span>
            <b>{x.n}</b><small>{x.tipo}</small>
          </button>
        ))}
      </div>
      <div className="du-sheet" key={f.n}>
        <span className="du-portrait big" style={{ ['--c' as string]: f.cor }}>{f.n[0]}</span>
        <div>
          <b>{f.n}</b><em>{f.s}</em>
          <dl>{f.attrs.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          <small>{f.cit}</small>
        </div>
      </div>
    </div>
  )
}

/* ---------- Roteiro / relações ---------- */
const LEG = [
  { k: 'amor', l: 'Amor', c: '#e0708a' },
  { k: 'rival', l: 'Rivalidade', c: '#e0a24a' },
  { k: 'leal', l: 'Lealdade', c: '#6fc0a0' },
  { k: 'causa', l: 'Causa', c: '#86a8ff' },
]
export function PlotDemo() {
  const cards = [
    { x: 20, y: 24, t: 'O sino toca três vezes', s: 'Cap. 1' },
    { x: 250, y: 10, t: 'Elyra foge do palácio', s: 'Cap. 4' },
    { x: 60, y: 170, t: 'Kairós jura proteção', s: 'Cap. 6' },
    { x: 290, y: 160, t: 'A traição no porto', s: 'Cap. 9' },
  ]
  const links: [number, number, string][] = [[0, 1, '#86a8ff'], [1, 3, '#e0a24a'], [2, 1, '#e0708a'], [2, 3, '#6fc0a0']]
  const cx = (i: number) => cards[i].x + 80
  const cy = (i: number) => cards[i].y + 34
  return (
    <div className="demo demo-plot">
      <svg viewBox="0 0 470 260" className="dp-svg">
        {links.map(([a, b, c], i) => (
          <path key={i} d={`M${cx(a)} ${cy(a)} C ${(cx(a) + cx(b)) / 2} ${cy(a)}, ${(cx(a) + cx(b)) / 2} ${cy(b)}, ${cx(b)} ${cy(b)}`} stroke={c} className="dp-link" style={{ animationDelay: `${i * 0.25}s` }} />
        ))}
        {cards.map((c, i) => (
          <g key={i} transform={`translate(${c.x} ${c.y})`} className="dp-card">
            <rect width="160" height="68" rx="12" />
            <text x="14" y="26" className="dp-s">{c.s}</text>
            <text x="14" y="48" className="dp-t">{c.t}</text>
          </g>
        ))}
      </svg>
      <div className="dp-legend">{LEG.map((l) => <span key={l.k}><i style={{ background: l.c }} />{l.l}</span>)}</div>
    </div>
  )
}

/* ---------- Mapa em pergaminho ---------- */
export function MapDemo() {
  const mountains = [[150, 120], [175, 110], [200, 124], [168, 140], [192, 146], [330, 210], [352, 200], [372, 214]]
  const trees = [[110, 200], [124, 210], [100, 220], [138, 222], [116, 236], [250, 250], [264, 262], [240, 266]]
  return (
    <div className="demo demo-map">
      <svg viewBox="0 0 480 320" className="dm-svg">
        <defs>
          <radialGradient id="dm-paper" cx="50%" cy="45%" r="70%"><stop offset="0" stopColor="#efe0bf" /><stop offset="1" stopColor="#cdb284" /></radialGradient>
        </defs>
        <rect width="480" height="320" rx="14" fill="url(#dm-paper)" />
        {/* mar: linhas de onda */}
        {[40, 70, 270, 295].map((y, i) => <path key={i} d={`M${i < 2 ? 380 : 20} ${y} q10 -6 20 0 t20 0 t20 0`} className="dm-wave" />)}
        <path className="dm-coast" d="M60 90 C 90 50, 170 40, 230 64 S 340 60, 380 100 S 430 190, 400 240 S 300 300, 220 288 S 90 280, 70 230 S 30 140, 60 90 Z" />
        <path className="dm-coast thin" d="M68 96 C 96 60, 170 52, 228 74 S 334 70, 372 106 S 420 190, 392 236 S 300 290, 222 280 S 96 272, 78 228 S 40 142, 68 96 Z" />
        <path className="dm-river" d="M190 150 C 210 180, 200 210, 232 240 S 262 270, 250 290" />
        {mountains.map(([x, y], i) => <path key={i} className="dm-mtn" d={`M${x - 12} ${y + 10} L${x} ${y - 10} L${x + 12} ${y + 10} M${x} ${y - 10} L${x + 3} ${y + 10}`} />)}
        {trees.map(([x, y], i) => <g key={i} className="dm-tree"><circle cx={x} cy={y} r="6" /><path d={`M${x} ${y + 6} v6`} /></g>)}
        <g className="dm-city"><circle cx="300" cy="120" r="5" /><circle cx="300" cy="120" r="9" /></g>
        <text x="300" y="104" className="dm-label">Porto dos Sinos</text>
        <text x="200" y="190" className="dm-label big">ALDORIA</text>
        <text x="410" y="40" className="dm-label it">Mar de Vidro</text>
        <g transform="translate(430 268)" className="dm-rose">
          <circle r="22" /><path d="M0 -26 L5 0 L0 26 L-5 0 Z" /><path d="M-26 0 L0 5 L26 0 L0 -5 Z" /><text y="-30">N</text>
        </g>
      </svg>
      <div className="dm-brushes">{['Mar', 'Terra', 'Montanha', 'Floresta', 'Gelo', 'Vulcão'].map((b) => <span key={b}>{b}</span>)}</div>
    </div>
  )
}

/* ---------- Capa aberta ---------- */
export function CoverDemo() {
  return (
    <div className="demo demo-cover">
      <div className="dcv-strip">
        <div className="dcv orelha"><small>orelha</small><span>90 mm</span></div>
        <div className="dcv contra"><small>contracapa</small><p>Quando os sinos de Aldoria tocam três vezes, alguém precisa partir…</p><span>140 mm</span></div>
        <div className="dcv lombada"><small>lombada</small><em>O Destino dos 7</em><span>18 mm</span></div>
        <div className="dcv capa"><small>capa</small><b>O Destino<br />dos 7</b><i>Glória</i><span>140 mm</span></div>
        <div className="dcv orelha"><small>orelha</small><span>90 mm</span></div>
      </div>
      <div className="dcv-meta">
        <span>Livro 14 × 21 cm · 312 páginas · papel pólen 80 g</span>
        <span className="tag">sangria de 5 mm em volta</span>
      </div>
    </div>
  )
}
