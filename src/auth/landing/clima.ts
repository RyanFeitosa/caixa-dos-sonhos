import type { Clima } from './faixas'

/** Partículas leves sobre a faixa aberta (chuva, pétalas, vaga-lumes…). 30 quadros por segundo, poucas dezenas de pontos. */
interface P { x: number; y: number; vx: number; vy: number; s: number; f: number; c: string }

const RECEITA: Record<Clima, { n: number; cores: string[]; vx: [number, number]; vy: [number, number]; s: [number, number]; forma: 'brilho' | 'risco' | 'petala'; pisca: number; balanco: number }> = {
  poeira: { n: 26, cores: ['#ffe9a8', '#fff6d8'], vx: [-4, 8], vy: [-16, -5], s: [1.2, 2.8], forma: 'brilho', pisca: 1.4, balanco: 8 },
  brasas: { n: 32, cores: ['#ff9a4a', '#ff5a36', '#ffd27a'], vx: [-6, 14], vy: [-52, -18], s: [1, 2.6], forma: 'brilho', pisca: 3, balanco: 14 },
  petalas: { n: 24, cores: ['#ffc3cf', '#ff9cb6', '#fff0f0'], vx: [-34, -12], vy: [18, 40], s: [3, 6], forma: 'petala', pisca: 0, balanco: 20 },
  chuva: { n: 60, cores: ['#cfdcff'], vx: [-70, -60], vy: [520, 760], s: [10, 20], forma: 'risco', pisca: 0, balanco: 0 },
  estrelas: { n: 26, cores: ['#ffffff', '#a8f6ff', '#ffd6f4'], vx: [-3, 3], vy: [-3, 3], s: [1, 3], forma: 'brilho', pisca: 2.4, balanco: 2 },
  vagalumes: { n: 26, cores: ['#f4ff9a', '#d4ff7a'], vx: [-10, 10], vy: [-10, 6], s: [1.6, 3.6], forma: 'brilho', pisca: 2, balanco: 16 },
  maresia: { n: 22, cores: ['#ffffff', '#fff2cc'], vx: [18, 46], vy: [-8, 4], s: [1, 2.4], forma: 'brilho', pisca: 1.6, balanco: 10 },
  neon: { n: 56, cores: ['#ff9ad4', '#8df8ff'], vx: [-40, -30], vy: [460, 700], s: [9, 18], forma: 'risco', pisca: 0, balanco: 0 },
}

export function criarClima(cv: HTMLCanvasElement) {
  const ctx = cv.getContext('2d')!
  let raf = 0, antes = 0, t = 0, W = 0, H = 0, x0 = 0, larg = 0, forca = 0
  let tipo: Clima = 'poeira'
  let ps: P[] = []
  const entre = ([a, b]: [number, number]) => a + Math.random() * (b - a)

  const nascer = () => {
    const r = RECEITA[tipo]
    ps = Array.from({ length: r.n }, (_, i) => ({ x: Math.random() * larg, y: Math.random() * H, vx: entre(r.vx), vy: entre(r.vy), s: entre(r.s), f: Math.random() * 6.3, c: r.cores[i % r.cores.length] }))
  }
  const quadro = (agora: number) => {
    raf = requestAnimationFrame(quadro)
    if (agora - antes < 32) return
    const dt = Math.min(0.08, (agora - antes) / 1000)
    antes = agora; t += dt; forca = Math.min(1, forca + dt * 0.9)
    const r = RECEITA[tipo]
    ctx.clearRect(0, 0, W, H)
    for (const p of ps) {
      p.x += (p.vx + Math.sin(t * 1.3 + p.f) * r.balanco) * dt; p.y += p.vy * dt
      if (p.y > H + 20) p.y = -20; else if (p.y < -20) p.y = H + 20
      if (p.x < 0) p.x += larg; else if (p.x > larg) p.x -= larg
      // Some perto das bordas rasgadas, para nunca passar por cima do papel.
      const beira = Math.max(0, Math.min(1, (Math.min(p.x, larg - p.x) - 26) / 40))
      const a = forca * beira * (r.pisca ? 0.55 + 0.45 * Math.sin(t * r.pisca + p.f * 3) : 1)
      if (a < 0.02) continue
      const x = x0 + p.x
      ctx.fillStyle = ctx.strokeStyle = p.c
      if (r.forma === 'risco') {
        ctx.globalAlpha = a * 0.32; ctx.lineWidth = 1
        ctx.beginPath(); ctx.moveTo(x, p.y); ctx.lineTo(x + (p.vx / p.vy) * p.s, p.y + p.s); ctx.stroke()
      } else if (r.forma === 'petala') {
        ctx.globalAlpha = a * 0.9
        ctx.beginPath(); ctx.ellipse(x, p.y, p.s, p.s * (0.3 + 0.35 * Math.abs(Math.sin(t * 1.6 + p.f))), t * 0.8 + p.f, 0, 6.3); ctx.fill()
      } else {
        ctx.globalAlpha = a * 0.16; ctx.beginPath(); ctx.arc(x, p.y, p.s * 3.4, 0, 6.3); ctx.fill()
        ctx.globalAlpha = a * 0.9; ctx.beginPath(); ctx.arc(x, p.y, p.s, 0, 6.3); ctx.fill()
      }
    }
    ctx.globalAlpha = 1
  }
  return {
    medir(w: number, h: number) { W = w; H = h; cv.width = w; cv.height = h },
    mudar(novo: Clima, x: number, l: number) { tipo = novo; x0 = x; larg = l; forca = -0.5; nascer() },
    ligar() { if (!raf) { antes = performance.now(); raf = requestAnimationFrame(quadro) } },
    desligar() { cancelAnimationFrame(raf); raf = 0 },
  }
}
