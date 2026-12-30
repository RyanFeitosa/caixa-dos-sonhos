import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as RPE } from 'react'
import { createPortal } from 'react-dom'
import type { Book } from '../../lib/db'
import { Pill } from '../../components/ui'
import { Cover } from '../../components/Cover'
import { IconBrush, IconCheck, IconChevron, IconPlus, IconSort, IconX } from '../../components/icons'
import { ENFEITES, enfeite } from './enfeites'
import { LivroCss, medidas } from './LivroCss'
import {
  FILETES, FUNDOS_PRATELEIRA, MADEIRAS, MAX_ANDARES, PADRAO, TEXTURAS, arrumada, arrumar, chaveDoLivro, idDoLivro, mover, passo, repartir, tipoDoEnfeite,
  type Ordem, type Prateleira,
} from './prateleira'

const ORDENS: { id: Ordem; label: string }[] = [
  { id: 'recentes', label: 'Mexidos por último' }, { id: 'titulo', label: 'Título, de A a Z' }, { id: 'cor', label: 'Cor da lombada' }, { id: 'tamanho', label: 'Do maior ao menor' },
]
type Aba = 'madeira' | 'andares' | 'enfeites' | 'livros'
const ABAS: { id: Aba; label: string }[] = [{ id: 'madeira', label: 'Madeira' }, { id: 'andares', label: 'Andares' }, { id: 'enfeites', label: 'Enfeites' }, { id: 'livros', label: 'Livros' }]
const VAO = 3

interface Props {
  salvo: Partial<Prateleira> | undefined
  salvar: (p: Prateleira) => void
  livros: Book[]
  atual: string
  palavras: Record<string, number>
  escolher: (id: string) => void
  escrever: (id: string) => void
}

export function PrateleiraView({ salvo, salvar, livros, atual, palavras, escolher, escrever }: Props) {
  const [rascunho, setRascunho] = useState<Prateleira | null>(null)
  const doBanco = useMemo(() => arrumada(salvo, livros), [salvo, livros])
  const p = rascunho ?? doBanco
  // o rascunho vale só até o banco confirmar a gravação
  useEffect(() => { setRascunho(null) }, [salvo])
  const [montando, setMontando] = useState(false)
  const [ordens, setOrdens] = useState(false)
  const [sel, setSel] = useState<string | null>(null)
  const [arrastando, setArrastando] = useState<string | null>(null)
  const [larg, setLarg] = useState(460)
  const caixa = useRef<HTMLDivElement>(null)
  const ordensRef = useRef<HTMLDivElement>(null)
  const porId = useMemo(() => new Map(livros.map((b) => [b.id, b])), [livros])
  const mudar = (n: Prateleira) => { setRascunho(n); salvar(n) }

  useLayoutEffect(() => {
    const el = caixa.current
    if (!el) return
    const ro = new ResizeObserver(() => setLarg(el.clientWidth))
    ro.observe(el)
    setLarg(el.clientWidth)
    return () => ro.disconnect()
  }, [])
  useEffect(() => {
    if (!ordens) return
    const fora = (e: PointerEvent) => { if (!ordensRef.current?.contains(e.target as Node)) setOrdens(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOrdens(false) }
    window.addEventListener('pointerdown', fora); window.addEventListener('keydown', esc)
    return () => { window.removeEventListener('pointerdown', fora); window.removeEventListener('keydown', esc) }
  }, [ordens])

  // com três livros ou mais, o último fica de capa para a frente, a não ser que ela escolha outro
  const frente = useMemo(() => {
    if (p.frente === '-') return null
    if (p.frente) return p.frente
    const ids = p.itens.map((i) => idDoLivro(i.k)).filter((x): x is string => !!x)
    return ids.length >= 3 ? ids[ids.length - 1] : null
  }, [p])
  const largura = (k: string) => {
    const b = porId.get(idDoLivro(k) ?? '')
    if (!b) return (enfeite(tipoDoEnfeite(k))?.w ?? 0) + 12
    const m = medidas(b, palavras[b.id] ?? 0)
    return (b.id === frente ? m.w : m.d) + VAO
  }
  const linhas = repartir(p, larg - 28, largura)

  /** Livro puxado perto da borda desliza para a esquerda, para a capa não sair da tela. */
  const puxar = (e: { currentTarget: HTMLElement }, w: number) => {
    const cx = caixa.current?.getBoundingClientRect(), r = e.currentTarget.getBoundingClientRect()
    if (cx) e.currentTarget.style.setProperty('--dx', `${Math.min(0, cx.right + 14 - (r.left + w + 14))}px`)
  }

  const inicio = useRef<{ k: string; x: number; y: number; p: Prateleira; mexeu: boolean } | null>(null)
  const descer = (e: RPE, k: string) => {
    if (!montando || e.button) return
    setSel(k)
    inicio.current = { k, x: e.clientX, y: e.clientY, p, mexeu: false }
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }
  const mexer = (e: RPE) => {
    const i = inicio.current
    if (!i) return
    if (!i.mexeu && Math.hypot(e.clientX - i.x, e.clientY - i.y) < 6) return
    if (!i.mexeu) { i.mexeu = true; setArrastando(i.k) }
    const tabuas = [...(caixa.current?.querySelectorAll<HTMLElement>('[data-tabua]') ?? [])]
    const t = tabuas.find((x) => e.clientY < x.getBoundingClientRect().bottom) ?? tabuas[tabuas.length - 1]
    if (!t) return
    const a = Number(t.dataset.a)
    const vizinhos = [...t.querySelectorAll<HTMLElement>('[data-k]')].filter((x) => x.dataset.k !== i.k)
    const antes = vizinhos.find((x) => { const r = x.getBoundingClientRect(); return e.clientX < r.left + r.width / 2 })
    // no fim de uma tábua que continuou embaixo, entra antes do primeiro item da continuação
    const prox = tabuas[tabuas.indexOf(t) + 1]
    const cont = !antes && prox?.dataset.a === t.dataset.a ? [...prox.querySelectorAll<HTMLElement>('[data-k]')].find((x) => x.dataset.k !== i.k) : undefined
    const n = mover(i.p, i.k, a, (antes ?? cont)?.dataset.k ?? null)
    i.p = n
    setRascunho(n)
  }
  const soltar = () => {
    const i = inicio.current
    inicio.current = null
    setArrastando(null)
    if (i?.mexeu) mudar(i.p)
  }

  const cor = MADEIRAS.find((m) => m.id === p.madeira)?.c ?? MADEIRAS[0].c
  const filete = FILETES.find((f) => f.id === p.filete)?.c ?? 'transparent'

  return (
    <section className={`prat ${montando ? 'montando' : ''}`} aria-label="Minha prateleira">
      <div className="lib-titulo">
        <h2>Minha prateleira</h2>
        <div className="prat-acoes" ref={ordensRef}>
          <button type="button" className="txtbtn" onClick={() => setOrdens((o) => !o)} aria-expanded={ordens} aria-haspopup="menu"><IconSort width={16} /> Arrumar</button>
          <button type="button" className="txtbtn" onClick={(e) => { if (!montando && innerWidth <= 760) e.currentTarget.closest('.prat')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); setMontando((m) => !m) }} aria-expanded={montando}><IconBrush width={16} /> Personalizar</button>
          <AnimatePresence>
            {ordens && (
              <motion.div className="prat-ordens glass glass-strong menu" role="menu" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: .15 }}>
                {ORDENS.map((o) => <button key={o.id} type="button" className="item" role="menuitem" onClick={() => { mudar(arrumar(p, livros, palavras, o.id)); setOrdens(false) }}>{o.label}</button>)}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div ref={caixa} className={`prat-movel fundo-prat-${p.fundo} tex-${p.textura}`} style={{ ['--wood' as string]: cor, ['--filete' as string]: filete }}>
        {linhas.map((l, n) => (
          <div key={n} className="tabua" data-tabua data-a={l.a}>
            <div className="tabua-itens">
              {l.ks.map((k) => {
                const b = porId.get(idDoLivro(k) ?? '')
                const enf = enfeite(tipoDoEnfeite(k))
                const m = b && medidas(b, palavras[b.id] ?? 0)
                const deFrente = !!b && b.id === frente
                const nome = b?.title ?? enf?.label ?? ''
                if (!b && !enf) return null
                return (
                  <motion.div
                    key={k} layout="position" transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                    data-k={k}
                    className={`prat-item ${b ? 'eh-livro' : 'eh-enfeite'} ${deFrente ? 'de-frente' : ''} ${b?.id === atual ? 'on' : ''} ${montando && sel === k ? 'sel' : ''} ${arrastando === k ? 'arrastando' : ''}`}
                    onPointerDown={(e) => descer(e, k)} onPointerMove={mexer} onPointerUp={soltar} onPointerCancel={soltar}
                    onPointerEnter={b && !deFrente ? (e) => puxar(e, m!.w) : undefined}
                    onFocus={b && !deFrente ? (e) => puxar(e, m!.w) : undefined}
                  >
                    {b && m ? (
                      <>
                        <button type="button" className="prat-pegar" onClick={() => (montando ? setSel(k) : escolher(b.id))} aria-label={montando ? `Selecionar ${nome}` : `Pôr ${nome} em destaque`} aria-current={b.id === atual ? 'true' : undefined}>
                          {deFrente
                            ? <span className="lv-exposto" style={{ width: m.w, height: m.h, ['--d' as string]: `${m.d}px`, ['--cc' as string]: b.coverColor }}><Cover book={b} /></span>
                            : <LivroCss book={b} {...m} />}
                        </button>
                        {!montando && <button type="button" className="prat-escrever" style={{ ['--w' as string]: `${m.w}px` }} onClick={() => escrever(b.id)} aria-label={`Escrever em ${nome}`}>Escrever</button>}
                      </>
                    ) : enf && (
                      montando
                        ? <button type="button" className="prat-pegar enf" onClick={() => setSel(k)} aria-label={`Selecionar ${nome}`} style={{ width: enf.w, height: enf.h }}>{enf.arte}</button>
                        : <span className="enf" aria-hidden="true" style={{ width: enf.w, height: enf.h }}>{enf.arte}</span>
                    )}
                  </motion.div>
                )
              })}
              {l.ks.length === 0 && <p className="tabua-vazia">{montando ? 'Arraste algo para cá' : 'Andar vazio'}</p>}
            </div>
            <div className="tabua-madeira" />
          </div>
        ))}
      </div>

      {createPortal(
        <AnimatePresence>
          {montando && <Gaveta p={p} mudar={mudar} sel={sel} setSel={setSel} livros={livros} frente={frente} nomeDe={(k) => porId.get(idDoLivro(k) ?? '')?.title ?? enfeite(tipoDoEnfeite(k))?.label ?? ''} fechar={() => { setMontando(false); setSel(null) }} />}
        </AnimatePresence>, document.body)}
    </section>
  )
}

function Chips({ titulo, itens, valor, escolher }: { titulo: string; itens: { id: string; label: string; c?: string }[]; valor: string; escolher: (id: string) => void }) {
  return (
    <fieldset className="gav-campo"><legend>{titulo}</legend>
      <div className="gav-chips">{itens.map((i) => (
        <button key={i.id} type="button" className={`chip ${valor === i.id ? 'on' : ''}`} aria-pressed={valor === i.id} onClick={() => escolher(i.id)}>{i.c && i.c !== 'transparent' && <span style={{ background: i.c }} />}{i.label}</button>
      ))}</div>
    </fieldset>
  )
}

/** Gaveta lateral para montar a prateleira enquanto ela continua à vista. */
function Gaveta({ p, mudar, sel, setSel, livros, frente, nomeDe, fechar }: {
  p: Prateleira; mudar: (p: Prateleira) => void; sel: string | null; setSel: (k: string | null) => void; livros: Book[]; frente: string | null; nomeDe: (k: string) => string; fechar: () => void
}) {
  const [aba, setAba] = useState<Aba>('madeira')
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') fechar() }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  })
  const item = p.itens.find((i) => i.k === sel)
  const livroSel = sel ? idDoLivro(sel) : null
  const tirar = (k: string) => {
    const id = idDoLivro(k)
    mudar({ ...p, itens: p.itens.filter((i) => i.k !== k), fora: id ? [...p.fora, id] : p.fora })
    setSel(null)
  }
  const por = (tipo: string) => {
    let n = 0
    while (p.itens.some((i) => i.k === `enfeite:${tipo}:${n}`)) n++
    const k = `enfeite:${tipo}:${n}`
    mudar({ ...p, itens: [...p.itens, { k, a: item?.a ?? 0 }] })
    setSel(k)
  }
  const seta = (dir: 'esq' | 'dir' | 'cima' | 'baixo', rotulo: string, rot: number) => {
    const n = sel ? passo(p, sel, dir) : p
    return <button type="button" className="gav-seta" disabled={n === p} onClick={() => mudar(n)} aria-label={rotulo} title={rotulo}><IconChevron width={16} style={{ transform: `rotate(${rot}deg)` }} /></button>
  }
  return (
    <motion.aside className="gaveta glass glass-strong" role="dialog" aria-label="Montar a prateleira" initial={{ x: '-105%' }} animate={{ x: 0 }} exit={{ x: '-105%' }} transition={{ type: 'spring', stiffness: 300, damping: 34 }}>
      <header><h2>Montar a prateleira</h2><Pill size="small" variant="primary" onClick={fechar}>Pronto</Pill></header>
      <div className="gav-abas" role="tablist">
        {ABAS.map((a) => <button key={a.id} type="button" role="tab" aria-selected={aba === a.id} onClick={() => setAba(a.id)}>{a.label}{aba === a.id && <motion.i layoutId="gav-aba" />}</button>)}
      </div>
      <div className="gav-corpo">
        {item && sel ? (
          <div className="gav-sel">
            <div className="spread"><span><b>{nomeDe(sel)}</b><small>{item.a + 1}º andar</small></span><button type="button" className="iconbtn" onClick={() => setSel(null)} aria-label="Soltar"><IconX width={14} /></button></div>
            <div className="gav-setas">{seta('esq', 'Para a esquerda', 180)}{seta('dir', 'Para a direita', 0)}{seta('cima', 'Andar de cima', -90)}{seta('baixo', 'Andar de baixo', 90)}
              <button type="button" className="chip" onClick={() => tirar(sel)}>Tirar da prateleira</button></div>
            {livroSel && <button type="button" className={`chip ${frente === livroSel ? 'on' : ''}`} aria-pressed={frente === livroSel} onClick={() => mudar({ ...p, frente: frente === livroSel ? '-' : livroSel })}>{frente === livroSel && <IconCheck width={13} />} Capa para a frente</button>}
          </div>
        ) : <p className="gav-dica">Toque em um livro ou enfeite da prateleira para escolher, ou arraste para outro lugar.</p>}

        {aba === 'madeira' && (
          <>
            <fieldset className="gav-campo"><legend>Madeira</legend>
              <div className="gav-madeiras">{MADEIRAS.map((m) => <button key={m.id} type="button" className={p.madeira === m.id ? 'on' : ''} aria-pressed={p.madeira === m.id} onClick={() => mudar({ ...p, madeira: m.id })}><span className={`amostra tex-${p.textura}`} style={{ ['--wood' as string]: m.c }} />{m.label}</button>)}</div>
            </fieldset>
            <Chips titulo="Textura" itens={TEXTURAS} valor={p.textura} escolher={(textura) => mudar({ ...p, textura })} />
            <Chips titulo="Filete da tábua" itens={FILETES} valor={p.filete} escolher={(filete) => mudar({ ...p, filete })} />
            <Chips titulo="Fundo" itens={FUNDOS_PRATELEIRA} valor={p.fundo} escolher={(fundo) => mudar({ ...p, fundo })} />
          </>
        )}
        {aba === 'andares' && (
          <Chips titulo="Quantos andares" itens={Array.from({ length: MAX_ANDARES }, (_, i) => ({ id: String(i + 1), label: String(i + 1) }))} valor={String(p.andares)}
            escolher={(n) => mudar({ ...p, andares: Number(n), itens: p.itens.map((i) => ({ ...i, a: Math.min(i.a, Number(n) - 1) })) })} />
        )}
        {aba === 'enfeites' && <div className="gav-enfeites">{ENFEITES.map((e) => <button key={e.id} type="button" onClick={() => por(e.id)} aria-label={`Colocar ${e.label}`}><span className="enf" style={{ aspectRatio: `${e.w} / ${e.h}` }}>{e.arte}</span>{e.label}</button>)}</div>}
        {aba === 'livros' && (
          <ul className="plain gav-livros">{livros.map((b) => {
            const na = !p.fora.includes(b.id), k = chaveDoLivro(b.id)
            return (
              <li key={b.id}><span className="swatch" style={{ background: b.coverColor }} /><b className="ellipsis">{b.title}</b>
                <button type="button" className="chip" onClick={() => (na ? tirar(k) : mudar({ ...p, fora: p.fora.filter((x) => x !== b.id), itens: [...p.itens, { k, a: 0 }] }))}>{na ? 'Tirar' : <><IconPlus width={13} /> Colocar</>}</button></li>
            )
          })}</ul>
        )}
      </div>
      <footer><button type="button" className="linkish" onClick={() => { mudar({ ...PADRAO, itens: arrumada(undefined, livros).itens }); setSel(null) }}>Voltar ao padrão</button></footer>
    </motion.aside>
  )
}
