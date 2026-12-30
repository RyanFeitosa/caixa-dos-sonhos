import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type PointerEvent, type Ref } from 'react'
import type { Era } from '../../../lib/db'
import { lowPower } from '../../../lib/perf'
import { endOf, eraAt, eraEnd, fmtYear, layout, rangeOf, startOf, tickStep, type Dated } from './time'
import { Emblem, TINTS } from './kinds'

export interface Cam { c: number; k: number } // c = ano no centro; k = pixels por ano
export interface EixoHandle { goTo: (t: number, k?: number) => void; frame: (a: number, b: number) => void; fit: () => void; zoom: (f: number) => void; center: () => number }

const CARD_H = 62
const K_MAX = 1600
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

/** O eixo do tempo: arrastar percorre, pinça ou Ctrl + roda aproxima. Só desenha o que está na tela. */
export function Eixo({ ref, events, whole, eras, selected, onEvent, onEra, onGroup, onAddAt, onCenter }: {
  ref?: Ref<EixoHandle>; events: Dated[]; /** Todos os da linha, para a escala não mudar durante a busca. */ whole: Dated[]; eras: Era[]; selected: Set<string>
  onEvent: (id: string) => void; onEra: (id: string) => void; onGroup: (ids: string[]) => void
  onAddAt: (year: number) => void; onCenter: (t: number) => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [cam, setCamRaw] = useState<Cam | null>(null)
  const range = useMemo(() => rangeOf(whole, eras), [whole, eras])
  const [lo, hi] = range

  const fitCam = useCallback((a: number, b: number, h: number): Cam => ({ c: (a + b) / 2, k: clamp(h / (b - a), 1e-7, K_MAX) }), [])
  const live = useRef({ cam: null as Cam | null, lo, hi, h: 0 })
  live.current.lo = lo; live.current.hi = hi; live.current.h = size.h
  const setCam = useCallback((f: (c: Cam) => Cam) => {
    const L = live.current
    if (!L.cam || !L.h) return
    const n = f(L.cam)
    const k = clamp(n.k, (L.h / (L.hi - L.lo)) * 0.8, K_MAX)
    L.cam = { k, c: clamp(n.c, L.lo, L.hi) }
    setCamRaw(L.cam)
  }, [])

  useEffect(() => {
    const el = box.current!
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  // enquadra a linha inteira na primeira vez
  useEffect(() => {
    if (!size.h || live.current.cam) return
    live.current.cam = fitCam(lo, hi, size.h)
    setCamRaw(live.current.cam)
  }, [size.h, lo, hi, fitCam])
  // a linha mudou de tamanho: mantém a câmera dentro dela
  useEffect(() => { setCam((c) => c) }, [lo, hi, size.h, setCam])

  const center = cam?.c
  useEffect(() => { if (center !== undefined) onCenter(center) }, [center, onCenter])

  const anim = useRef(0)
  useEffect(() => () => cancelAnimationFrame(anim.current), [])
  const fly = useCallback((to: Cam) => {
    cancelAnimationFrame(anim.current)
    const from = live.current.cam
    if (!from || lowPower()) return setCam(() => to)
    const t0 = performance.now()
    const step = (now: number) => {
      const p = clamp((now - t0) / 380, 0, 1), e = 1 - (1 - p) ** 3
      setCam(() => ({ c: from.c + (to.c - from.c) * e, k: from.k * (to.k / from.k) ** e }))
      if (p < 1) anim.current = requestAnimationFrame(step)
    }
    anim.current = requestAnimationFrame(step)
  }, [setCam])

  const zoomAt = useCallback((f: number, py: number) => {
    cancelAnimationFrame(anim.current)
    setCam((c) => {
      const L = live.current
      const k = clamp(c.k * f, (L.h / (L.hi - L.lo)) * 0.8, K_MAX)
      const t = c.c + (py - L.h / 2) / c.k
      return { k, c: t - (py - L.h / 2) / k }
    })
  }, [setCam])

  useImperativeHandle(ref, () => ({
    goTo: (t, k) => { const c = live.current.cam; if (c) fly({ c: t, k: k ?? c.k }) },
    frame: (a, b) => { const m = (b - a) * 0.2 || 0.2; fly(fitCam(a - m, b + m, live.current.h)) },
    fit: () => fly(fitCam(live.current.lo, live.current.hi, live.current.h)),
    zoom: (f) => { const c = live.current.cam; if (c) fly({ c: c.c, k: c.k * f }) },
    center: () => live.current.cam?.c ?? 0,
  }), [fly, fitCam])

  useEffect(() => {
    const el = box.current!
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      cancelAnimationFrame(anim.current)
      const dy = e.deltaY * (e.deltaMode === 1 ? 18 : 1)
      if (e.ctrlKey || e.metaKey) zoomAt(Math.exp(-dy * 0.004), e.clientY - el.getBoundingClientRect().top)
      else setCam((c) => ({ ...c, c: c.c + dy / c.k }))
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [setCam, zoomAt])

  /* ---- arrastar e pinça ---- */
  const ptrs = useRef(new Map<number, { x: number; y: number }>())
  const moved = useRef(false)
  const down = (e: PointerEvent) => {
    if (e.button) return
    cancelAnimationFrame(anim.current)
    if (!ptrs.current.size) moved.current = false
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
  }
  const move = (e: PointerEvent) => {
    const p = ptrs.current.get(e.pointerId)
    if (!p) return
    const next = { x: e.clientX, y: e.clientY }
    if (ptrs.current.size === 2) {
      const o = [...ptrs.current].find(([id]) => id !== e.pointerId)![1]
      const d0 = Math.hypot(p.x - o.x, p.y - o.y), d1 = Math.hypot(next.x - o.x, next.y - o.y)
      const top = box.current!.getBoundingClientRect().top
      if (d0 > 8) zoomAt(d1 / d0, (next.y + o.y) / 2 - top)
      moved.current = true
      ptrs.current.set(e.pointerId, next)
      return
    }
    if (!moved.current && Math.abs(next.y - p.y) < 5) return
    if (!moved.current) { moved.current = true; box.current!.setPointerCapture(e.pointerId) }
    ptrs.current.set(e.pointerId, next)
    setCam((c) => ({ ...c, c: c.c - (next.y - p.y) / c.k }))
  }
  const up = (e: PointerEvent) => { ptrs.current.delete(e.pointerId) }

  const { w, h } = size
  const two = w >= 540
  const k = cam?.k ?? 1
  const { slots, bars } = useMemo(() => layout(events, k, CARD_H, two), [events, k, two])
  const Y = (t: number) => (t - (cam?.c ?? 0)) * k + h / 2
  const axis = two ? Math.round((w - 34 + 40) / 2) : 78
  const barW = two ? 34 : 26
  const half = barW / 2
  const laneX = (side: 0 | 1, lane: number) => axis + (side ? 1 : -1) * (half + 11 + lane * 9)
  const lanesUsed = [0, 1].map((s) => bars.reduce((m, b) => (b.side === s ? Math.max(m, b.lane + 1) : m), 0))
  const cardGap = (s: 0 | 1) => half + 16 + lanesUsed[s] * 9
  const cardW = (s: 0 | 1) => Math.max(120, Math.min(300, (s ? w - 34 - axis : axis - 56) - cardGap(s)))

  const step = tickStep(k)
  const ticks: number[] = []
  if (cam && h) {
    const a = cam.c - h / 2 / k, b = cam.c + h / 2 / k
    for (let i = Math.floor(a / step); i <= Math.ceil(b / step); i++) ticks.push(i)
  }
  const mini = (t: number) => ((t - lo) / (hi - lo)) * 100
  const jumpMini = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    cancelAnimationFrame(anim.current)
    setCam((c) => ({ ...c, c: lo + clamp((e.clientY - r.top) / r.height, 0, 1) * (hi - lo) }))
  }

  return (
    <div
      ref={box} className="lt-axis" tabIndex={0} role="group" aria-label="Linha do tempo. Setas percorrem, mais e menos aproximam."
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={(e) => { if (!moved.current) up(e) }}
      onClickCapture={(e) => { if (moved.current && e.detail) { e.stopPropagation(); e.preventDefault() } }}
      onDoubleClick={(e) => {
        if ((e.target as HTMLElement).closest('button, .lt-mini') || !cam) return
        onAddAt(Math.floor(cam.c + (e.clientY - box.current!.getBoundingClientRect().top - h / 2) / k))
      }}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return
        const pan = { ArrowDown: 60, ArrowUp: -60, PageDown: h * 0.8, PageUp: -h * 0.8 }[e.key]
        if (pan) { e.preventDefault(); setCam((c) => ({ ...c, c: c.c + pan / c.k })) }
        else if (e.key === '+' || e.key === '=') zoomAt(1.3, h / 2)
        else if (e.key === '-') zoomAt(1 / 1.3, h / 2)
      }}
    >
      {cam && h > 0 && (
        <>
          {ticks.map((i) => {
            const month = step < 1
            const y = Y(i * step)
            const m = ((i % 12) + 12) % 12
            const whole = !month || m === 0
            return <span key={`${step}:${i}`} className={`lt-tick ${whole ? '' : 'sub'}`} style={{ transform: `translateY(${y}px)` }}><small>{whole ? fmtYear(month ? Math.floor(i / 12) : i * step) : `mês ${m + 1}`}</small></span>
          })}

          <i className="lt-spine" style={{ left: axis - half, width: barW, top: Math.max(0, Y(lo)), bottom: Math.max(0, h - Y(hi)) }} />
          {eras.map((e) => {
            const y0 = Math.max(-2, Y(e.start)), y1 = Math.min(h + 2, Y(eraEnd(e, hi)))
            if (y1 <= 0 || y0 >= h) return null
            const len = y1 - y0
            return (
              <button key={e.id} className="lt-era" style={{ left: axis - half, width: barW, top: y0, height: Math.max(3, len), background: e.color }} onClick={() => onEra(e.id)} title={e.name} aria-label={`Era: ${e.name}`}>
                {len > 60 && <span style={{ maxHeight: len - 14 }}>{e.name}</span>}
              </button>
            )
          })}

          {bars.map(({ ev, side, lane }) => {
            const y0 = Math.max(-4, Y(startOf(ev))), y1 = Math.min(h + 4, Y(endOf(ev)))
            if (y1 < 0 || y0 > h) return null
            return <i key={ev.id} className="lt-dur" style={{ left: laneX(side, lane) - 2.5, top: y0, height: Math.max(5, y1 - y0), background: ev.color || TINTS[0], opacity: selected.size && !selected.has(ev.id) ? 0.4 : 1 }} />
          })}

          <i className="lt-now" style={{ top: h / 2 }}><small style={{ borderColor: eraAt(eras, cam.c)?.color }}>{fmtYear(Math.floor(cam.c))}</small></i>

          {slots.map((s) => {
            const y = Y(s.t)
            if (y < -CARD_H || y > h + CARD_H) return null
            const e = s.events[0], n = s.events.length
            const on = s.events.some((x) => selected.has(x.id))
            const gap = cardGap(s.side)
            const first = fmtYear(e.start.y), last = fmtYear(s.events[n - 1].start.y)
            return (
              <div key={e.id} className={`lt-slot ${s.side ? 'dir' : 'esq'}`} style={{ transform: `translateY(${y}px)`, ...(s.side ? { left: axis + half } : { right: w - axis + half }) }}>
                <i className="lt-stem" style={{ width: gap - half, background: e.color || TINTS[0] }} />
                <button className={`lt-card ${on ? 'on' : ''}`} style={{ maxWidth: cardW(s.side) }} aria-pressed={on} onClick={() => (n > 1 ? onGroup(s.events.map((x) => x.id)) : onEvent(e.id))}>
                  <Emblem kind={e.icon} color={e.color} count={n > 1 ? n : undefined} size={34} />
                  <span>
                    <b>{n > 1 ? `${n} acontecimentos` : e.title}</b>
                    <small>{n > 1 ? (first === last ? `Ano ${first}` : `Anos ${first} a ${last}`) : e.when}</small>
                  </span>
                </button>
              </div>
            )
          })}


          <div className="lt-mini" aria-hidden="true"
            onPointerDown={(e) => { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); moved.current = false; jumpMini(e) }}
            onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) jumpMini(e) }}>
            {eras.map((e) => <i key={e.id} style={{ top: `${mini(e.start)}%`, height: `${mini(eraEnd(e, hi)) - mini(e.start)}%`, background: e.color }} />)}
            {events.map((e) => <b key={e.id} style={{ top: `${mini(startOf(e))}%` }} />)}
            <u style={{ top: `${clamp(mini(cam.c - h / 2 / k), 0, 100)}%`, bottom: `${clamp(100 - mini(cam.c + h / 2 / k), 0, 100)}%` }} />
          </div>
        </>
      )}
    </div>
  )
}
