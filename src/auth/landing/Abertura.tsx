import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import textoRaw from '../../assets/brand/texto.svg?raw'
import { lowPower } from '../../lib/perf'
import { criarClima } from './clima'
import { arteDe, FAIXAS, letrasDe, medir, rasgar, rng } from './faixas'

/**
 * Abertura da tela inicial: oito cenas em faixas de papel rasgado, uma por gênero.
 * A faixa escolhida se abre, e o preenchimento do nome e o texto acompanham.
 *
 * Desempenho: as faixas ficam num único <canvas> que só é redesenhado enquanto algo se move
 * (abertura de faixa ou paralaxe). Parado, não gasta nada. As partículas têm canvas próprio, pequeno,
 * e somem em aparelhos modestos, com movimento reduzido ou quando a abertura sai da tela.
 */

// O nome vem do logotipo oficial: a primeira linha ("Caixa dos") e a segunda ("Sonhos") são separadas pela altura.
const NOME = (() => {
  const d = [...textoRaw.matchAll(/ d="([^"]+)"/g)].map((m) => m[1]).join('')
  const linhas = { cima: '', baixo: '' }
  for (const p of d.split(/(?=M)/)) {
    const ys = [...p.matchAll(/-?[\d.]+/g)].map(Number).filter((_, i) => i % 2 === 1)
    if (ys.length) linhas[Math.min(...ys) > 930 ? 'baixo' : 'cima'] += p
  }
  return linhas
})()

const RASGOS = FAIXAS.map((_, i) => rasgar(i + 1))
const DURACAO = 950
const suavizar = (t: number) => 1 - (1 - t) ** 4
const reduzido = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Borda de papel rasgado na horizontal (topo e base da abertura). */
function Papel({ lado, seed }: { lado: 'topo' | 'base'; seed: number }) {
  const [frente, fundo] = useMemo(() => {
    const r = rng(seed)
    const linha = (extra: number) => {
      let y = 0, d = ''
      for (let x = 0; x <= 2600; x += 13) {
        y = y * 0.86 + (r() - 0.5) * 5
        d += `L${x} ${(22 + Math.sin(x / 90) * 3 + Math.sin(x / 37 + seed) * 2 + y + extra * (0.6 + r() * 0.8)).toFixed(1)}`
      }
      return `M0 0${d}L2600 0z`
    }
    return [linha(0), linha(6)]
  }, [seed])
  return (
    <svg className={`ab-papel ${lado}`} viewBox="0 0 2600 40" width="2600" height="40" aria-hidden="true">
      <path d={fundo} className="crua" /><path d={frente} className="lisa" />
    </svg>
  )
}

function Nome({ ativa }: { ativa: number }) {
  const id = useId()
  // Guarda a cena anterior para dissolver uma na outra dentro das letras.
  const [par, setPar] = useState({ atual: ativa, antes: ativa })
  if (par.atual !== ativa) setPar({ atual: ativa, antes: par.atual })
  return (
    <h1 className="ab-nome" aria-label="Caixa dos Sonhos">
      <svg viewBox="121 838 1004 342" aria-hidden="true">
        <defs><clipPath id={id}><path d={NOME.baixo} clipRule="evenodd" /></clipPath></defs>
        <path d={NOME.cima} className="ab-cima" fillRule="evenodd" />
        <path d={NOME.baixo} className="ab-sombra" />
        <g clipPath={`url(#${id})`}>
          <rect x="121" y="930" width="1004" height="250" fill={FAIXAS[ativa].base} />
          {par.antes !== par.atual && <image key={`a${par.antes}`} href={letrasDe(FAIXAS[par.antes])} x="125" y="915" width="996" height="265" preserveAspectRatio="xMidYMid slice" />}
          <image key={`b${par.atual}`} className="ab-tinta" href={letrasDe(FAIXAS[par.atual])} x="125" y="915" width="996" height="265" preserveAspectRatio="xMidYMid slice" />
        </g>
        <path d={NOME.baixo} className="ab-contorno" />
      </svg>
    </h1>
  )
}

export function Abertura({ children }: { children: ReactNode }) {
  const raiz = useRef<HTMLElement>(null)
  const tela = useRef<HTMLCanvasElement>(null)
  const ar = useRef<HTMLCanvasElement>(null)
  const [ativa, setAtiva] = useState(0)
  const [largura, setLargura] = useState(() => window.innerWidth)
  const [pausada, setPausada] = useState(reduzido)
  const ativaRef = useRef(0)
  const ultimoGesto = useRef(0)
  const motor = useRef<{ abrir: (i: number) => void } | null>(null)

  const escolher = useCallback((i: number, gesto = true) => {
    const n = (i + FAIXAS.length) % FAIXAS.length
    if (gesto) ultimoGesto.current = performance.now()
    if (n === ativaRef.current) return
    ativaRef.current = n
    setAtiva(n)
    motor.current?.abrir(n)
  }, [])

  useLayoutEffect(() => {
    const el = raiz.current!, cv = tela.current!, ctx = cv.getContext('2d')!
    const leve = lowPower()
    const parado = reduzido()
    const clima = leve ? null : criarClima(ar.current!)
    let W = 0, H = 0, dpr = 1, raf = 0, inicio = 0, visivel = true, vivo = true
    let de = medir(el.clientWidth, ativaRef.current), para = de, agora = de
    let px = 0, alvoPx = 0
    const imgs: (HTMLImageElement | null)[] = FAIXAS.map(() => null)

    const desenhar = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const xs = [-agora.desvio]
      agora.larguras.forEach((l, i) => xs.push(xs[i] + l))
      const escala = Math.max(H / 1000, agora.aberta / 1160) * 1.05
      const iw = 1200 * escala, ih = 1000 * escala
      const k = Math.min(1, W / 1100) * 0.45 + 0.55
      const borda = (i: number, campo: 'tinta' | 'papel') => {
        for (const p of RASGOS[i]) ctx.lineTo(xs[i + 1] + p[campo] * k, p.y * H)
      }
      const fina = Math.min(...agora.larguras)
      // Da direita para a esquerda: cada folha fica por cima da seguinte e projeta sombra nela.
      for (let i = FAIXAS.length - 1; i >= 0; i--) {
        const x0 = xs[i] - 34, x1 = xs[i + 1] + 40
        if (x1 < 0 || x0 > W) continue
        const ultima = i === FAIXAS.length - 1
        if (!ultima) {
          ctx.lineJoin = 'round'
          for (const [lw, a] of [[40, 0.04], [32, 0.05], [25, 0.06], [18, 0.08], [12, 0.1], [7, 0.14]] as const) {
            ctx.beginPath(); borda(i, 'papel')
            ctx.lineWidth = lw; ctx.strokeStyle = `rgba(4,3,10,${a})`; ctx.stroke()
          }
          ctx.beginPath(); ctx.moveTo(x0, 0); borda(i, 'papel'); ctx.lineTo(x0, H); ctx.closePath()
          ctx.fillStyle = '#d9ccb4'; ctx.fill()
          ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(90,72,50,.55)'; ctx.stroke()
        }
        ctx.save()
        ctx.beginPath(); ctx.moveTo(x0, 0)
        if (ultima) { ctx.lineTo(W + 40, 0); ctx.lineTo(W + 40, H) } else borda(i, 'tinta')
        ctx.lineTo(x0, H); ctx.closePath(); ctx.clip()
        ctx.fillStyle = FAIXAS[i].base; ctx.fillRect(x0, 0, x1 - x0 + 40, H)
        const meio = (xs[i] + xs[i + 1]) / 2
        const im = imgs[i]
        if (im) ctx.drawImage(im, meio - iw / 2 + px, (H - ih) / 2, iw, ih)
        const abertura = Math.min(1, (agora.larguras[i] - fina) / Math.max(1, agora.aberta - fina))
        const veu = 0.26 * (1 - abertura)
        if (veu > 0.01) { ctx.fillStyle = `rgba(8,6,20,${veu.toFixed(3)})`; ctx.fillRect(x0, 0, x1 - x0 + 40, H) }
        ctx.restore()
      }
    }

    const quadro = (t: number) => {
      raf = 0
      let segue = false
      if (inicio) {
        const p = Math.min(1, (t - inicio) / DURACAO), e = suavizar(p)
        const m = (a: number, b: number) => a + (b - a) * e
        agora = { larguras: para.larguras.map((l, i) => m(de.larguras[i], l)), desvio: m(de.desvio, para.desvio), aberta: para.aberta }
        if (p < 1) segue = true; else { inicio = 0; agora = para }
      }
      if (Math.abs(alvoPx - px) > 0.15) { px += (alvoPx - px) * 0.09; segue = true }
      desenhar()
      if (segue) pedir()
    }
    const pedir = () => { if (!raf && vivo) raf = requestAnimationFrame(quadro) }

    const soltarClima = () => {
      const x = para.larguras.slice(0, ativaRef.current).reduce((a, b) => a + b, 0) - para.desvio
      clima?.mudar(FAIXAS[ativaRef.current].clima, x, para.larguras[ativaRef.current])
    }
    const ajustar = () => {
      W = el.clientWidth; H = el.clientHeight
      dpr = Math.min(window.devicePixelRatio || 1, leve ? 1 : 1.5)
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr)
      inicio = 0
      de = para = agora = medir(W, ativaRef.current)
      setLargura(W)
      clima?.medir(W, H)
      soltarClima()
      desenhar()
    }
    motor.current = {
      abrir: (i) => {
        de = { ...agora, larguras: [...agora.larguras] }; para = medir(W, i)
        if (parado) { de = agora = para; inicio = 0 } else inicio = performance.now()
        soltarClima(); pedir()
      },
    }

    // A cena aberta carrega primeiro; as outras vêm em seguida, já com a página utilizável.
    const carregar = async (i: number) => {
      const im = new Image()
      im.src = arteDe(FAIXAS[i])
      try { await im.decode() } catch { return }
      if (!vivo) return
      imgs[i] = im; pedir()
      new Image().src = letrasDe(FAIXAS[i])
    }
    void carregar(ativaRef.current).then(() => { if (vivo) FAIXAS.forEach((_, i) => { if (!imgs[i]) void carregar(i) }) })

    // Só o movimento real do mouse escolhe faixa: quando as faixas andam sob um mouse parado, nada muda.
    let espera = 0
    const mover = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      const cx = e.clientX
      ultimoGesto.current = performance.now()
      if (!leve) { alvoPx = (0.5 - cx / W) * 26; pedir() }
      window.clearTimeout(espera)
      if ((e.target as Element).closest('.ab-acoes, .ab-pausa')) return
      espera = window.setTimeout(() => {
        let x = -para.desvio
        const i = para.larguras.findIndex((l) => (x += l) > cx)
        if (i >= 0) escolher(i)
      }, 70)
    }
    const sair = () => { window.clearTimeout(espera); alvoPx = 0; pedir() }

    // Arrastar com o dedo passa para a faixa vizinha.
    let toque: { x: number; y: number } | null = null
    const tocar = (e: TouchEvent) => { toque = { x: e.touches[0].clientX, y: e.touches[0].clientY } }
    const soltar = (e: TouchEvent) => {
      if (!toque) return
      const dx = e.changedTouches[0].clientX - toque.x, dy = e.changedTouches[0].clientY - toque.y
      toque = null
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.4) escolher(ativaRef.current + (dx < 0 ? 1 : -1))
    }

    const ligar = () => { if (visivel && !document.hidden) clima?.ligar(); else clima?.desligar() }
    const io = new IntersectionObserver(([e]) => { visivel = e.isIntersecting; el.dataset.visivel = String(visivel); ligar() }, { threshold: 0.15 })
    const ro = new ResizeObserver(() => { if (el.clientWidth !== W || el.clientHeight !== H) ajustar() })
    ajustar(); ligar()
    io.observe(el); ro.observe(el)
    el.addEventListener('pointermove', mover, { passive: true })
    el.addEventListener('pointerleave', sair)
    el.addEventListener('touchstart', tocar, { passive: true })
    el.addEventListener('touchend', soltar, { passive: true })
    document.addEventListener('visibilitychange', ligar)
    return () => {
      vivo = false; motor.current = null
      cancelAnimationFrame(raf); window.clearTimeout(espera); clima?.desligar()
      io.disconnect(); ro.disconnect()
      el.removeEventListener('pointermove', mover); el.removeEventListener('pointerleave', sair)
      el.removeEventListener('touchstart', tocar); el.removeEventListener('touchend', soltar)
      document.removeEventListener('visibilitychange', ligar)
    }
  }, [escolher])

  // Passa sozinha para a próxima cena, e espera quando a pessoa está mexendo.
  useEffect(() => {
    if (pausada) return
    const t = window.setTimeout(function passo() {
      const folga = performance.now() - ultimoGesto.current
      const ocupada = document.hidden || raiz.current?.dataset.visivel === 'false' || raiz.current?.querySelector(':focus-visible') || document.querySelector('[role="dialog"]')
      if (!ocupada && (ultimoGesto.current === 0 || folga > 7000)) escolher(ativaRef.current + 1, false)
      else id = window.setTimeout(passo, 1500)
    }, 6000)
    let id = t
    return () => { window.clearTimeout(t); window.clearTimeout(id) }
  }, [ativa, pausada, escolher])

  const teclas = (e: KeyboardEvent<HTMLDivElement>) => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (!d) return
    e.preventDefault()
    const n = (ativaRef.current + d + FAIXAS.length) % FAIXAS.length
    escolher(n)
    e.currentTarget.querySelectorAll('button')[n]?.focus()
  }

  const m = medir(largura, ativa)
  const faixa = FAIXAS[ativa]
  let x = -m.desvio
  return (
    <section className="ab" id="lp-topo" ref={raiz}>
      <canvas ref={tela} className="ab-tela" aria-hidden="true" />
      <canvas ref={ar} className="ab-ar" aria-hidden="true" />
      <div className="ab-penumbra" aria-hidden="true" />

      <div className="ab-faixas" role="group" aria-label="Gêneros" onKeyDown={teclas}>
        {FAIXAS.map((f, i) => {
          const left = x
          x += m.larguras[i]
          return (
            <button
              key={f.arte} type="button" aria-pressed={i === ativa} aria-label={f.nome} tabIndex={i === ativa ? 0 : -1}
              className={`ab-faixa ${i === ativa ? 'on' : ''}`} style={{ left, width: m.larguras[i] }} onClick={() => escolher(i)}
            >
              <span aria-hidden="true">{f.nome}</span>
            </button>
          )
        })}
      </div>

      <div className="ab-centro">
        <p className="ab-lema">Ateliê de escrita e criação de mundos</p>
        <Nome ativa={ativa} />
        <p className="ab-genero">
          <span>Aqui você escreve</span>
          <b key={ativa}>{faixa.nome}</b>
          <i key={`f${ativa}`}>{faixa.frase}</i>
        </p>
        <div className="ab-acoes">{children}</div>
      </div>

      <button type="button" className="ab-pausa" aria-label={pausada ? 'Passar as cenas sozinho' : 'Parar de passar as cenas'} title={pausada ? 'Passar as cenas sozinho' : 'Parar de passar as cenas'} onClick={() => setPausada((p) => !p)}>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">{pausada ? <path d="M8 5v14l11-7z" /> : <path d="M7 5h3.500v14H7zM13.500 5H17v14h-3.500z" />}</svg>
      </button>

      <div className="ab-aviso"><Papel lado="topo" seed={11} /><p>Funciona sem internet, no computador e no celular</p></div>
      <Papel lado="base" seed={29} />
    </section>
  )
}
