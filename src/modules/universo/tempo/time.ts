import type { Era, StoryDate, TimelineEvent } from '../../../lib/db'

/** Data → posição contínua em anos (mês = 1/12, dia = 1/31 de mês). Serve para calendários inventados também. */
export const toNum = (d: StoryDate): number => d.y + ((d.m ?? 1) - 1) / 12 + ((d.d ?? 1) - 1) / 372

/** Fim inclusivo: "até 65" vai ao fim do ano 65; "até o mês 3" vai ao fim do mês 3. */
export const toEndNum = (d: StoryDate): number => toNum(d) + (d.d && d.m ? 1 / 372 : d.m ? 1 / 12 : 1)

const nf = new Intl.NumberFormat('pt-BR', { useGrouping: 'min2' as unknown as boolean })
export const fmtYear = (y: number) => nf.format(y).replace('-', '−')

export function fmtDate(d: StoryDate): string {
  if (!d.m) return `Ano ${fmtYear(d.y)}`
  return d.d ? `Dia ${d.d} do mês ${d.m}, ano ${fmtYear(d.y)}` : `Mês ${d.m}, ano ${fmtYear(d.y)}`
}
export function fmtSpan(start?: StoryDate | null, end?: StoryDate | null): string {
  if (!start) return ''
  if (!end) return fmtDate(start)
  if (!start.m && !end.m) return `Anos ${fmtYear(start.y)} a ${fmtYear(end.y)}`
  const e = fmtDate(end)
  return `${fmtDate(start)} até ${e[0].toLowerCase()}${e.slice(1)}`
}
export const fmtEra = (e: Era) => `${fmtYear(e.start)} ${e.end == null ? 'em diante' : `a ${fmtYear(e.end)}`}`

/** Acha o ano em um texto livre ("Ano 1.312 da Era das Cinzas" → 1312). */
export function guessYear(text: string): number | null {
  const m = text.replace(/(\d)\.(?=\d{3}(?!\d))/g, '$1').match(/(?:^|[^\d\p{L}])([-−]?\d{1,7})(?!\d)|^([-−]?\d{1,7})/u)
  const raw = m?.[1] ?? m?.[2]
  return raw ? Number(raw.replace('−', '-')) : null
}

export type Dated = TimelineEvent & { start: StoryDate }
export const isDated = (e: TimelineEvent): e is Dated => !!e.start && Number.isFinite(e.start.y)

export const startOf = (e: Dated) => toNum(e.start)
/** Fim do acontecimento; os pontuais terminam onde começam. */
export const endOf = (e: Dated) => (e.end ? Math.max(toEndNum(e.end), startOf(e)) : startOf(e))

/** Intervalo total da linha, com uma folga nas pontas. */
export function rangeOf(events: Dated[], eras: Era[]): [number, number] {
  let lo = Infinity, hi = -Infinity
  for (const e of events) { lo = Math.min(lo, startOf(e)); hi = Math.max(hi, endOf(e)) }
  for (const e of eras) { lo = Math.min(lo, e.start); hi = Math.max(hi, e.end == null ? e.start + 1 : e.end + 1) }
  if (lo === Infinity) return [0, 100]
  const pad = Math.max((hi - lo) * 0.06, 1)
  return [lo - pad, hi + pad]
}
export const eraEnd = (e: Era, hi: number) => (e.end == null ? hi : e.end + 1)
/** Era de um instante. Se houver sobreposição, vale a que começou por último. */
export const eraAt = (eras: Era[], t: number): Era | undefined =>
  eras.filter((e) => t >= e.start && (e.end == null || t < e.end + 1)).sort((a, b) => b.start - a.start)[0]

/** Passo da régua: anos "redondos" ou meses, com pelo menos `min` px entre marcas. */
export function tickStep(k: number, min = 64): number {
  if (k / 12 >= min * 0.7) return 1 / 12
  let p = 1
  for (;;) {
    for (const s of [1, 2, 5]) if (s * p * k >= min) return s * p
    p *= 10
  }
}

export interface Slot { t: number; side: 0 | 1; events: Dated[] }
export interface Bar { ev: Dated; side: 0 | 1; lane: number }
export const LANES = 4

/**
 * Distribui os cartões dos dois lados do eixo sem sobrepor. O que não cabe em nenhum
 * dos lados vira um grupo ("7 acontecimentos"), que se abre com zoom ou com um toque.
 * Depende só do zoom (não da posição), então nada pula enquanto se percorre a linha.
 */
export function layout(events: Dated[], k: number, cardH: number, twoSides: boolean): { slots: Slot[]; bars: Bar[] } {
  const sorted = [...events].sort((a, b) => startOf(a) - startOf(b) || a.order - b.order)
  const slots: Slot[] = []
  const last: [Slot | null, Slot | null] = [null, null]
  const lanes: [number[], number[]] = [[], []]
  const bars: Bar[] = []
  let prefer: 0 | 1 = 1
  for (const ev of sorted) {
    const t = startOf(ev)
    const free = (s: 0 | 1) => !last[s] || (t - last[s]!.t) * k >= cardH
    const other = (1 - prefer) as 0 | 1
    let side: 0 | 1
    if (!twoSides) side = 1
    else side = free(prefer) ? prefer : free(other) ? other : last[0]!.t > last[1]!.t ? 0 : 1
    if (free(side)) { const s: Slot = { t, side, events: [ev] }; slots.push(s); last[side] = s }
    else last[side]!.events.push(ev)
    prefer = (1 - side) as 0 | 1
    const end = endOf(ev)
    if (end > t) {
      const l = lanes[side]
      let i = l.findIndex((busy) => busy <= t)
      if (i < 0) i = l.length < LANES ? l.length : LANES - 1
      l[i] = Math.max(l[i] ?? -Infinity, end)
      bars.push({ ev, side, lane: i })
    }
  }
  return { slots, bars }
}
