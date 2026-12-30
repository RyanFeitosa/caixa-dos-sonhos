import { memo, useLayoutEffect, useRef } from 'react'
import type { WbItem } from '../../../lib/db'
import { arrowHead, labelPos, linePath, smooth, strokePts, type LineGeo } from './geometria'

/** O que uma ficha do Universo mostra no quadro. */
export interface RefInfo { key: string; table: NonNullable<WbItem['ref']>['table']; id: string; kind: string; title: string; sub?: string; image?: string | null; color?: string }

export const cor = (c?: string) => (!c || c === 'tinta' ? 'var(--qb-tinta)' : c)

type Cb = { onText: (id: string, text: string) => void; onDone: () => void; onFit: (id: string, h: number) => void }

/** Texto que mede a si mesmo: o item cresce junto com o que se escreve. */
function Escrita({ it, editing, cb, placeholder }: { it: WbItem; editing: boolean; cb: Cb; placeholder: string }) {
  const m = useRef<HTMLDivElement>(null)
  const { id, w, h, text, size, type, shape } = it
  useLayoutEffect(() => {
    const el = m.current
    if (!el || (!text && !editing && type !== 'texto')) return
    // triângulo e losango só têm uma parte da caixa livre para texto
    const share = shape === 'triangulo' ? 0.5 : shape === 'losango' ? 0.5 : shape === 'elipse' ? 0.7 : 1
    const need = Math.ceil(el.offsetHeight / share)
    if (type === 'texto' ? need !== h : need > h + 1) cb.onFit(id, need)
  }, [id, w, h, text, size, type, shape, editing, cb])
  return (
    <div className="qb-escrita" style={{ fontSize: size ?? 17 }}>
      <div className="qb-medida" ref={m} style={editing ? { visibility: 'hidden' } : undefined}>{(text || (editing || type === 'texto' ? placeholder : '')) + '\u200b'}</div>
      {editing && (
        <textarea
          autoFocus value={text ?? ''} placeholder={placeholder} aria-label="Texto do item"
          onFocus={(e) => e.currentTarget.setSelectionRange(e.currentTarget.value.length, e.currentTarget.value.length)}
          onChange={(e) => cb.onText(id, e.target.value)} onBlur={cb.onDone}
          onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); e.currentTarget.blur() } }}
        />
      )}
    </div>
  )
}

function Contorno({ it }: { it: WbItem }) {
  const { w, h } = it, p = 1.5
  const s = { fill: it.filled ? `color-mix(in srgb, ${cor(it.color)} 24%, var(--qb-papel))` : 'none', stroke: cor(it.color), strokeWidth: 2.5, strokeLinejoin: 'round' as const, strokeDasharray: it.dashed ? '10 8' : undefined }
  return (
    <svg className="qb-contorno" width={w} height={h}>
      {it.shape === 'elipse' ? <ellipse cx={w / 2} cy={h / 2} rx={Math.max(1, w / 2 - p)} ry={Math.max(1, h / 2 - p)} {...s} />
        : it.shape === 'triangulo' ? <path d={`M${w / 2},${p} L${w - p},${h - p} L${p},${h - p} Z`} {...s} />
        : it.shape === 'losango' ? <path d={`M${w / 2},${p} L${w - p},${h / 2} L${w / 2},${h - p} L${p},${h / 2} Z`} {...s} />
        : <rect x={p} y={p} width={Math.max(1, w - p * 2)} height={Math.max(1, h - p * 2)} rx={it.shape === 'arredondado' ? Math.min(26, h / 3) : 2} {...s} />}
    </svg>
  )
}

/** Nota, texto, forma, ficha, imagem ou traço. */
export const Item = memo(function Item({ it, sel, alvo, editing, info, cb }: { it: WbItem; sel: boolean; alvo: boolean; editing: boolean; info?: RefInfo; cb: Cb }) {
  if (it.type === 'traco') {
    const d = smooth(strokePts(it))
    return (
      <svg className="qb-solto" width="1" height="1">
        {sel && <path d={d} className="qb-halo" strokeWidth={(it.size ?? 3) + 8} />}
        <path d={d} stroke={cor(it.color)} strokeWidth={it.size ?? 3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d={d} data-id={it.id} className="qb-toque" strokeWidth={18} />
      </svg>
    )
  }
  return (
    <div
      data-id={it.id} data-vazada={it.type === 'forma' && !it.filled ? '' : undefined}
      className={`qb-item qb-${it.type} ${it.shape ? `qb-f-${it.shape}` : ''} ${sel ? 'sel' : ''} ${alvo ? 'alvo' : ''}`}
      style={{ left: it.x, top: it.y, width: it.w, height: it.h, background: it.type === 'nota' ? it.color : undefined, color: it.type === 'texto' ? cor(it.color) : undefined }}
    >
      {it.type === 'forma' && <Contorno it={it} />}
      {(it.type === 'nota' || it.type === 'forma' || it.type === 'texto') && <Escrita it={it} editing={editing} cb={cb} placeholder={it.type === 'forma' ? '' : 'Escreva…'} />}
      {it.type === 'imagem' && <img src={it.image} alt="" draggable={false} />}
      {it.type === 'ficha' && (info ? (
        <>
          <div className="qb-retrato" style={{ background: info.image ? undefined : `linear-gradient(135deg, ${info.color ?? '#7a5a2a'}, #1a1210)` }}>
            {info.image ? <img src={info.image} alt="" draggable={false} /> : <span className="display">{info.title.slice(0, 1)}</span>}
          </div>
          <div className="qb-ficha-txt"><small>{info.kind}</small><b className="display">{info.title}</b>{info.sub && <p>{info.sub}</p>}</div>
        </>
      ) : <div className="qb-ficha-txt"><small>Ficha excluída</small><p>Esta ficha não existe mais no Universo.</p></div>)}
    </div>
  )
})

/** Linha ou seta, com rótulo no meio. */
export const Linha = memo(function Linha({ it, sel, editing, cb, x1, y1, x2, y2, cx, cy }: { it: WbItem; sel: boolean; editing: boolean; cb: Cb } & LineGeo) {
  const g = { x1, y1, x2, y2, cx, cy }, d = linePath(g), m = labelPos(g, it.text ?? ''), c = cor(it.color)
  const s = { stroke: c, strokeWidth: it.size ?? 2.5, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  return (
    <>
      <svg className="qb-solto" width="1" height="1">
        {sel && <path d={d} className="qb-halo" strokeWidth={10} />}
        <path d={d} {...s} strokeDasharray={it.dashed ? '10 8' : undefined} />
        {it.arrow !== 'nenhuma' && <path d={arrowHead(x2, y2, cx, cy)} {...s} />}
        {it.arrow === 'ambos' && <path d={arrowHead(x1, y1, cx, cy)} {...s} />}
        <path d={d} data-id={it.id} className="qb-toque" strokeWidth={20} />
      </svg>
      {(editing || it.text) && (
        <div className="qb-rotulo" data-id={it.id} style={{ left: m.x, top: m.y }}>
          {editing
            ? <input autoFocus value={it.text ?? ''} size={Math.max(8, (it.text ?? '').length + 1)} placeholder="Rótulo" aria-label="Rótulo da linha" onChange={(e) => cb.onText(it.id, e.target.value)} onBlur={cb.onDone} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') { e.stopPropagation(); e.currentTarget.blur() } }} />
            : it.text}
        </div>
      )}
    </>
  )
})
