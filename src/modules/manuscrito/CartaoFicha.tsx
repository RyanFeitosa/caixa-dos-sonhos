import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { TYPE_LABEL, type Ent } from '../../lib/mundo'
import { Portal } from '../../components/ui'
import { IconQuill, IconX } from '../../components/icons'
import { FichaRapida, type EntCount } from './Mundo'

const ATTR: Record<string, string> = { idade: 'Idade', especie: 'Espécie', olhos: 'Olhos', cabelo: 'Cabelo', pele: 'Pele', altura: 'Altura', origem: 'Origem' }

/** Ficha que se abre em cima do texto: resumida ao pousar no nome, inteira ao tocar, editável ali mesmo. */
export function CartaoFicha({ ent, others, rect, count, pinned, onPin, onEnter, onLeave, onClose, onOpen, onPeek, onOther }: {
  ent: Ent
  others: Ent[]
  rect: DOMRect
  count?: EntCount
  /** Aberta por toque: fica até fechar. Senão, some quando o mouse sai. */
  pinned: boolean
  onPin: () => void
  onEnter: () => void
  onLeave: () => void
  onClose: () => void
  onOpen: (e: Ent) => void
  onPeek: (e: Ent) => void
  onOther: (e: Ent) => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const [full, setFull] = useState(pinned)
  const [edit, setEdit] = useState(false)
  const [pos, setPos] = useState<{ left: number; top: number; up: boolean; max: number }>({ left: rect.left, top: rect.bottom + 8, up: false, max: 420 })
  useEffect(() => { if (pinned) setFull(true) }, [pinned])

  // acompanha o tamanho do cartão (ele cresce ao abrir) sem sair da tela nem cobrir o nome
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const place = () => {
      const w = el.offsetWidth, h = el.offsetHeight
      const below = window.innerHeight - rect.bottom - 20, above = rect.top - 20
      const up = below < 300 && above > below
      // cabe no espaço livre e rola por dentro; só cobre o nome se a tela for baixa demais
      const max = Math.max(240, (up ? above : below) - 46)
      const top = up ? Math.max(12, rect.top - h - 8) : Math.max(12, Math.min(rect.bottom + 8, window.innerHeight - h - 12))
      setPos({ left: Math.max(12, Math.min(rect.left - 14, window.innerWidth - w - 12)), top, up, max })
    }
    place()
    const ro = new ResizeObserver(place)
    ro.observe(el)
    return () => ro.disconnect()
  }, [rect])
  useEffect(() => {
    if (!pinned) return
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) onClose() }
    window.addEventListener('pointerdown', out)
    return () => window.removeEventListener('pointerdown', out)
  }, [pinned, onClose])
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])

  const c = ent.char
  const chips = [...(c?.group ? [['Grupo', c.group]] : []), ...Object.entries(ATTR).map(([k, l]) => [l, c?.attrs?.[k] ?? ''])].filter(([, v]) => v.trim())
  const longs = c ? [['Frase marcante', c.quote], ['Personalidade', c.personality], ['Arco da personagem', c.arc]].filter(([, v]) => v?.trim()) as [string, string][] : []
  const more = chips.length + longs.length > 0
  const tint = ent.color ?? '#9b1c24'

  return (
    <Portal>
      <div ref={box} className={`cf ${pos.up ? 'cf-up' : ''} ${edit ? 'cf-edit' : ''}`} style={{ left: pos.left, top: pos.top }} role="dialog" aria-label={`Ficha de ${ent.name}`}
        onPointerEnter={(e) => { if (e.pointerType === 'mouse') { onEnter(); setFull(true) } }} onPointerLeave={(e) => { if (e.pointerType === 'mouse' && !pinned && !edit) onLeave() }}>
        <div className="cf-pilula"><i style={{ background: tint }} /><b>{ent.name}</b><span>{TYPE_LABEL[ent.type]}</span>{(pinned || edit) && <button onClick={onClose} aria-label="Fechar a ficha"><IconX width={13} /></button>}</div>
        <div className="cf-corpo" style={{ maxHeight: Math.min(pos.max, 580) }}>
          {edit ? <FichaRapida key={ent.id} ent={ent} count={count} voltar="Voltar à ficha" completa onBack={() => setEdit(false)} /> : (
            <>
              <div className="cf-topo">
                <span className="cf-foto" style={{ background: ent.image ? undefined : `linear-gradient(135deg, ${tint}, #0008)` }}>{ent.image ? <img src={ent.image} alt="" /> : ent.name.slice(0, 1)}</span>
                <span><b className="display">{ent.name}</b><small>{ent.sub || (c ? 'Papel ainda não definido' : 'Tipo ainda não definido')}</small></span>
              </div>
              {ent.text ? <p className={`cf-texto ${full ? 'inteiro' : ''}`}>{ent.text}</p> : !more && <p className="cf-vazio">Esta ficha ainda está em branco.</p>}
              {more && (
                <div className={`cf-mais ${full ? 'aberto' : ''}`}><div>
                  {chips.length > 0 && <dl className="cf-chips">{chips.map(([l, v]) => <div key={l}><dt>{l}</dt><dd>{v}</dd></div>)}</dl>}
                  {longs.map(([l, v]) => <p key={l} className="cf-longo"><small>{l}</small>{v}</p>)}
                </div></div>
              )}
              {full && count && count.total > 0 && <p className="cf-conta">{count.here}× neste capítulo, em {count.chapters} {count.chapters === 1 ? 'capítulo' : 'capítulos'} do livro</p>}
              {others.length > 0 && <p className="cf-conta">O mesmo nome também é de {others.map((o) => <button key={o.id} className="linkish" onClick={() => onOther(o)}>{o.name}</button>)}</p>}
              <footer className="cf-acoes">
                <button className="wp-btn" onClick={() => { onPin(); setEdit(true) }}><IconQuill width={14} /> Editar aqui</button>
                <button className="wp-btn ghost" onClick={() => onOpen(ent)}>Abrir no Universo</button>
                <button className="wp-btn ghost cf-lado" onClick={() => onPeek(ent)} title="Deixar a ficha aberta ao lado do texto">Ao lado</button>
              </footer>
            </>
          )}
        </div>
      </div>
    </Portal>
  )
}
