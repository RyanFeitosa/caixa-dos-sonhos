import type { TreeNode, TreeRef } from '../../../lib/db'
import { Field, readImage, useToast } from '../../../components/ui'
import { IconImage, IconPlus, IconTrash, IconX } from '../../../components/icons'
import { matesOf, subtree } from './layout'
import { COLORS, REF_LABEL, type faceOf, type KindDef, type Sheet } from './tipos'

interface Props {
  node: TreeNode
  nodes: TreeNode[]
  faces: Map<string, ReturnType<typeof faceOf>>
  def: KindDef
  sheets: Sheet[]
  onPatch: (p: Partial<TreeNode>, group?: string) => void
  onClose: () => void
  onChild: () => void
  onSibling: () => void
  onMate: () => void
  onMove: (target: string | null) => void
  onShift: (d: -1 | 1) => void
  onRemove: () => void
  onOpenRef: (r: TreeRef) => void
  onCreateSheet: (type: 'char' | 'place') => Promise<void>
}

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()

/** Edição do item tocado: ramos, ficha ligada, texto, imagem e lugar na árvore. */
export function Painel({ node, nodes, faces, def, sheets, onPatch, onClose, onChild, onSibling, onMate, onMove, onShift, onRemove, onOpenRef, onCreateSheet }: Props) {
  const toast = useToast()
  const f = faces.get(node.id)!
  const gen = def.id === 'genealogica'
  const parent = nodes.find((n) => n.id === node.parentId)
  const parentMates = parent ? matesOf(nodes, parent.id) : []
  const below = subtree(nodes, node.id)
  const title = (n: TreeNode) => faces.get(n.id)!.title
  const others = nodes.filter((n) => !below.has(n.id))

  // o nome digitado procura fichas; sem nome, sugere as que ainda não estão na árvore
  const used = new Set(nodes.map((n) => n.ref?.id).filter(Boolean))
  const term = fold(node.title)
  const free = sheets.filter((s) => !used.has(s.ref.id))
  const match = (term ? free.filter((s) => fold(s.name).includes(term)) : gen ? free.filter((s) => s.ref.type === 'char') : free).slice(0, 6)
  const link = (s: Sheet) => onPatch({ ref: s.ref, title: s.name })

  return (
    <aside className="av-panel av-ui" aria-label={`Editar ${f.title}`}>
      <div className="av-panel-head">
        <span className="eyebrow">{f.sheet ? REF_LABEL[f.sheet.ref.type] : node.mateOf ? 'Par' : def.child}</span>
        <button className="av-x" onClick={onClose} aria-label="Fechar"><IconX width={16} /></button>
      </div>

      {f.sheet ? (
        <div className="av-linked">
          <b className="display">{f.title}</b>
          <div className="row">
            <button className="chip on" onClick={() => onOpenRef(f.sheet!.ref)}>{f.sheet.ref.type === 'char' ? 'Abrir ficha' : f.sheet.ref.type === 'place' ? 'Ir para Locais' : 'Ir para as regras'}</button>
            <button className="chip" onClick={() => onPatch({ ref: null, title: f.title })}>Desligar da ficha</button>
          </div>
        </div>
      ) : (
        <>
          <Field label="Nome"><input className="input" autoFocus={!node.title} value={node.title} onChange={(e) => onPatch({ title: e.target.value }, 'title')} placeholder={def.child} /></Field>
          <div className="av-sheets">
            {match.length > 0 && <p className="faint">Ligar a uma ficha</p>}
            <div className="row">
              {match.map((s) => <button key={s.ref.id} className="chip" onClick={() => link(s)} title={REF_LABEL[s.ref.type]}><i className="av-dot" style={{ background: s.image ? `center/cover url(${s.image})` : s.color ?? '#8a6a2f' }} /> {s.name}</button>)}
              {term && !sheets.some((s) => fold(s.name) === term) && <>
                <button className="chip" onClick={() => void onCreateSheet('char')}><IconPlus width={12} /> Ficha de personagem</button>
                {!gen && <button className="chip" onClick={() => void onCreateSheet('place')}><IconPlus width={12} /> Ficha de local</button>}
              </>}
            </div>
          </div>
        </>
      )}

      <div className="av-grow">
        <button className="chip on" onClick={onChild}><IconPlus width={13} /> {gen ? 'Filha ou filho' : 'Ramo'}</button>
        {!node.mateOf && <button className="chip on" onClick={onSibling}><IconPlus width={13} /> {node.parentId ? 'Ao lado' : 'Outra raiz'}</button>}
        {gen && <button className="chip on" onClick={onMate}><IconPlus width={13} /> Par</button>}
      </div>

      <Field label={def.tag}><input className="input" value={node.tag ?? ''} onChange={(e) => onPatch({ tag: e.target.value }, 'tag')} placeholder={def.tagHint} /></Field>
      <Field label="Descrição"><textarea className="textarea" rows={3} value={node.text ?? ''} onChange={(e) => onPatch({ text: e.target.value }, 'text')} placeholder={f.sheet?.text ? 'Vazio: usa o texto da ficha' : 'O que é, de onde veio, o que muda no mundo…'} /></Field>

      <div className="av-look">
        <label className="chip"><IconImage width={13} /> {node.image ? 'Trocar imagem' : 'Imagem'}<input type="file" accept="image/*" hidden onChange={async (e) => {
          const file = e.target.files?.[0]; e.target.value = ''
          if (file) try { onPatch({ image: await readImage(file, 520) }) } catch { toast('Não consegui abrir essa imagem.') }
        }} /></label>
        {node.image && <button className="chip" onClick={() => onPatch({ image: null })}>Tirar</button>}
        <span className="av-colors">{COLORS.map((c) => <button key={c} style={{ background: c }} className={f.color === c ? 'on' : ''} onClick={() => onPatch({ color: c })} aria-label={`Cor ${c}`} />)}</span>
      </div>

      <details className="av-place">
        <summary>Lugar na árvore</summary>
        {!node.mateOf && <Field label={gen ? 'Descende de' : 'Nasce de'}>
          <select className="select" value={parent ? node.coParent ?? parent.id : ''} onChange={(e) => onMove(e.target.value || null)}>
            <option value="">Ninguém (é raiz)</option>
            {others.map((n) => <option key={n.id} value={n.id}>{title(n)}</option>)}
          </select>
        </Field>}
        {gen && parentMates.length > 0 && <Field label={`Com qual par de ${title(parent!)}`}>
          <select className="select" value={node.coParent ?? ''} onChange={(e) => onPatch({ coParent: e.target.value || null })}>
            <option value="">Nenhum ou desconhecido</option>
            {parentMates.map((m) => <option key={m.id} value={m.id}>{title(m)}</option>)}
          </select>
        </Field>}
        {!gen && <div className="av-also">
          <Field label="Também depende de">
            <select className="select" value="" onChange={(e) => e.target.value && onPatch({ also: [...(node.also ?? []), e.target.value] })}>
              <option value="">Escolher outro item…</option>
              {others.filter((n) => n.id !== node.parentId && !node.also?.includes(n.id)).map((n) => <option key={n.id} value={n.id}>{title(n)}</option>)}
            </select>
          </Field>
          <div className="row">{node.also?.map((id) => { const n = nodes.find((x) => x.id === id); return n && <button key={id} className="chip" onClick={() => onPatch({ also: node.also!.filter((a) => a !== id) })} aria-label={`Tirar ${title(n)}`}>{title(n)} ×</button> })}</div>
        </div>}
        <div className="row"><button className="chip" onClick={() => onShift(-1)}>← Antes</button><button className="chip" onClick={() => onShift(1)}>Depois →</button></div>
      </details>

      <button className="chip danger av-del" onClick={onRemove}><IconTrash width={13} /> {below.size > 1 ? `Excluir com ${below.size - 1} ${below.size === 2 ? 'item ligado' : 'itens ligados'}` : 'Excluir item'}</button>
    </aside>
  )
}
