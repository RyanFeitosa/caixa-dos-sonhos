import { useEffect, useMemo, useRef, useState } from 'react'
import { repos } from '../../lib/repository'
import type { Character, Relation } from '../../lib/db'
import { findContradictions, type ChapterText } from '../../lib/guardian'
import { readImage, useToast } from '../../components/ui'
import { IconPlus, IconTrash, IconChevron, IconImage, IconX } from '../../components/icons'
import type { Citation } from './citations'
import { linksOf } from './Quadro'

const IDENT = [
  { k: 'especie', label: 'Espécie / raça', ph: 'Humana, élfica…' },
  { k: 'pronome', label: 'Ele ou ela', ph: 'ela' },
  { k: 'idade', label: 'Idade', ph: '17 anos' },
  { k: 'origem', label: 'Origem', ph: 'Reino de…' },
  { k: 'ocupacao', label: 'Ocupação', ph: 'Herdeira, ferreira…' },
]
const LOOK = [
  { k: 'olhos', label: 'Olhos', ph: 'vermelhos' },
  { k: 'cabelo', label: 'Cabelo', ph: 'negro, cacheado' },
  { k: 'pele', label: 'Pele', ph: 'negra' },
  { k: 'altura', label: 'Altura', ph: '1,70 m' },
  { k: 'marcas', label: 'Marcas', ph: 'cicatriz no queixo' },
]
const KNOWN = new Set([...IDENT, ...LOOK].map((a) => a.k))
const TEXTS: { k: keyof Character; label: string; ph: string }[] = [
  { k: 'physical', label: 'Descrição física', ph: 'Como os outros a veem quando ela entra na sala…' },
  { k: 'personality', label: 'Personalidade', ph: 'Temperamento, manias, jeito de falar…' },
  { k: 'bio', label: 'Biografia', ph: 'De onde veio, o que viveu até a história começar…' },
  { k: 'desires', label: 'Desejos', ph: '' },
  { k: 'fears', label: 'Medos', ph: '' },
  { k: 'traumas', label: 'Traumas', ph: '' },
  { k: 'arc', label: 'Arco da personagem', ph: 'Quem ela é no começo e quem se torna no fim.' },
  { k: 'lore', label: 'Lore individual', ph: 'Linhagem, poderes, segredos…' },
  { k: 'notes', label: 'Notas', ph: 'Qualquer coisa que você não quer esquecer.' },
]

interface Props {
  char: Character
  list: Character[]
  groups: string[]
  texts: ChapterText[]
  cite?: Citation
  rels: Relation[]
  bookTitle: string
  onNav: (id: string | null) => void
  onOpenChapter: (id: string) => void
  onOpenBoard: () => void
}

export function Ficha({ char, list, groups, texts, cite, rels, bookTitle, onNav, onOpenChapter, onOpenBoard }: Props) {
  const toast = useToast()
  const [c, setC] = useState<Character>(char)
  const [status, setStatus] = useState<'salvo' | 'salvando'>('salvo')
  const [showEmpty, setShowEmpty] = useState(false)
  const [alias, setAlias] = useState('')
  const [newAttr, setNewAttr] = useState<string | null>(null)
  const [zoom, setZoom] = useState(false)
  const t = useRef<number | undefined>(undefined)
  const pending = useRef<Character | null>(null)

  const flush = () => {
    window.clearTimeout(t.current)
    const p = pending.current
    if (!p) return
    pending.current = null
    const { id, ownerId: _o, createdAt: _c, updatedAt: _u, deletedAt: _d, bookId: _b, ...patch } = p
    void repos.characters.update(id, { ...patch, name: p.name.trim() || 'Sem nome', aliases: (p.aliases ?? []).map((a) => a.trim()).filter(Boolean) }).then(() => setStatus('salvo'))
  }
  useEffect(() => { setC(char); setShowEmpty(false) }, [char.id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => flush(), [char.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const set = (patch: Partial<Character>) => {
    const next = { ...c, ...patch }
    setC(next); pending.current = next; setStatus('salvando')
    window.clearTimeout(t.current); t.current = window.setTimeout(flush, 600)
  }
  const setAttr = (k: string, v: string) => set({ attrs: { ...(c.attrs ?? {}), [k]: v } })

  const idx = list.findIndex((x) => x.id === c.id)
  const go = (d: number) => { flush(); const n = list[(idx + d + list.length) % list.length]; if (n) onNav(n.id) }

  const issues = useMemo(() => {
    try { return findContradictions(texts, [char]).filter((i) => i.charId === char.id).slice(0, 4) } catch { return [] }
  }, [texts, char])
  const links = linksOf(c.id, rels, list)

  const custom = Object.keys(c.attrs ?? {}).filter((k) => !KNOWN.has(k))
  const fieldList = [...IDENT, ...LOOK]
  const emptyCount = fieldList.filter((f) => !(c.attrs?.[f.k] ?? '').trim()).length + (c.group ? 0 : 1)
  const shown = (k: string) => showEmpty || !!(c.attrs?.[k] ?? '').trim()

  const imgs = [c.portrait, ...(c.gallery ?? [])].filter(Boolean) as string[]
  const addImg = async (f?: File) => {
    if (!f) return
    const d = await readImage(f, 900)
    if (!c.portrait) set({ portrait: d }); else set({ gallery: [...(c.gallery ?? []), d] })
  }
  const makeMain = (i: number) => {
    if (i === 0) return
    const all = [...imgs]; const [m] = all.splice(i, 1)
    set({ portrait: m, gallery: all })
  }
  const dropImg = (i: number) => {
    const all = imgs.filter((_, j) => j !== i)
    set({ portrait: all[0] ?? null, gallery: all.slice(1) })
  }
  const remove = async () => {
    if (!confirm(`Excluir a ficha de ${c.name}?`)) return
    pending.current = null
    await repos.characters.remove(c.id); toast(`${c.name} saiu do elenco.`); onNav(null)
  }

  const max = Math.max(1, ...(cite?.perChapter ?? [1]))

  return (
    <div className="fc">
      <div className="fc-top">
        <button className="chip" onClick={() => { flush(); onNav(null) }}><IconChevron width={14} style={{ transform: 'rotate(180deg)' }} /> Personagens</button>
        <span className="faint">{idx + 1} de {list.length}</span>
        <button className="chip icon" onClick={() => go(-1)} aria-label="Anterior"><IconChevron width={14} style={{ transform: 'rotate(180deg)' }} /></button>
        <button className="chip icon" onClick={() => go(1)} aria-label="Próxima"><IconChevron width={14} /></button>
        <span className={`fc-status ${status}`}>{status === 'salvo' ? 'Salvo' : 'Salvando…'}</span>
        <button className="chip danger" onClick={remove} style={{ marginLeft: 'auto' }}><IconTrash width={13} /> Excluir</button>
      </div>

      <div className="fc-carousel" role="list">
        {list.map((x) => (
          <button key={x.id} role="listitem" className={`fc-av ${x.id === c.id ? 'on' : ''}`} onClick={() => { flush(); onNav(x.id) }} title={x.name}>
            <span style={{ background: x.portrait ? `center/cover url(${x.portrait})` : `linear-gradient(135deg, ${x.color ?? '#9b1c24'}, #0008)` }}>{x.portrait ? '' : x.name.slice(0, 1)}</span>
            <small>{x.name.split(' ')[0]}</small>
          </button>
        ))}
      </div>

      <div className="fc-grid">
        <aside className="fc-left">
          <div className="fc-portrait" style={{ background: imgs[0] ? undefined : `linear-gradient(135deg, ${c.color ?? '#9b1c24'}, #0008)` }}>
            {imgs[0] ? <img src={imgs[0]} alt={`Retrato de ${c.name}`} onClick={() => setZoom(true)} /> : <span className="display">{c.name.slice(0, 1)}</span>}
            <label className="fc-portrait-btn"><IconImage width={14} /> {imgs[0] ? 'Outra imagem' : 'Pôr retrato'}<input type="file" accept="image/*" hidden onChange={(e) => { void addImg(e.target.files?.[0]); e.target.value = '' }} /></label>
          </div>
          <div className="fc-thumbs">
            {imgs.map((src, i) => (
              <div key={i} className={`fc-thumb ${i === 0 ? 'on' : ''}`}>
                <button onClick={() => makeMain(i)} title={i ? 'Usar como retrato principal' : 'Retrato principal'}><img src={src} alt="" /></button>
                <button className="x" onClick={() => dropImg(i)} aria-label="Tirar imagem"><IconX width={10} /></button>
              </div>
            ))}
            <label className="fc-thumb add" title="Adicionar imagem"><IconPlus width={16} /><input type="file" accept="image/*" hidden onChange={(e) => { void addImg(e.target.files?.[0]); e.target.value = '' }} /></label>
          </div>

          <section className="fc-box">
            <p className="eyebrow">Frase marcante</p>
            <textarea className="fc-quote" rows={3} value={c.quote ?? ''} placeholder="“Uma frase que só ela diria.”" onChange={(e) => set({ quote: e.target.value })} />
          </section>

          <section className="fc-box">
            <p className="eyebrow">No manuscrito</p>
            {texts.length === 0 ? <p className="muted">Ainda não há capítulos.</p> : (
              <>
                <p className="fc-cite"><b>Citada em {cite?.chapters ?? 0} de {texts.length} capítulos</b>{cite?.total ? ` · ${cite.total} vezes` : ''}</p>
                <div className="fc-strip">
                  {texts.map((tx, i) => {
                    const n = cite?.perChapter[i] ?? 0
                    return <button key={tx.id} className={n ? 'on' : ''} style={n ? { opacity: 0.35 + 0.65 * (n / max) } : undefined} title={`${tx.title || `Capítulo ${i + 1}`}: ${n} ${n === 1 ? 'vez' : 'vezes'}`} onClick={() => onOpenChapter(tx.id)} aria-label={`Capítulo ${i + 1}, ${n} menções`} />
                  })}
                </div>
                <p className="faint fc-forms">Procurei por: {(cite?.forms ?? [c.name]).join(', ')}</p>
              </>
            )}
          </section>

          {(issues.length > 0 || (texts.length > 0 && !cite?.chapters)) && (
            <section className="fc-box fc-check">
              <p className="eyebrow">Para conferir</p>
              {texts.length > 0 && !cite?.chapters && <p>{c.name} ainda não aparece em nenhum capítulo. Se ela tem outro nome no texto, adicione como apelido.</p>}
              {issues.map((i) => (
                <button key={i.id} className="fc-issue" onClick={() => onOpenChapter(i.chapterId)}>
                  <b>{i.title}</b>
                  <span>{i.snippet[0]}<mark>{i.snippet[1]}</mark>{i.snippet[2]}</span>
                </button>
              ))}
            </section>
          )}
        </aside>

        <div className="fc-main">
          <div className="fc-tags">
            <span className="chip on">Personagem</span>
            {c.group && <span className="chip">{c.group}</span>}
            <span className="chip">{bookTitle}</span>
            <label className="fc-color" title="Cor no quadro de relações"><input type="color" value={c.color ?? '#9b1c24'} onChange={(e) => set({ color: e.target.value })} /><i style={{ background: c.color ?? '#9b1c24' }} /></label>
          </div>
          <input className="fc-name display" value={c.name} onChange={(e) => set({ name: e.target.value })} aria-label="Nome" />
          <input className="fc-sub" value={c.role ?? ''} onChange={(e) => set({ role: e.target.value })} placeholder="Quem ela é na história (protagonista, mentora, a herdeira perdida…)" aria-label="Papel" />

          <section className="fc-sec">
            <h4>Identidade</h4>
            <div className="fc-fields">
              {(showEmpty || c.group) && (
                <label className="fc-f"><span>Grupo / subdivisão</span>
                  <input list="fc-groups" value={c.group ?? ''} placeholder="Casa, ordem, povo…" onChange={(e) => set({ group: e.target.value })} />
                  <datalist id="fc-groups">{groups.map((g) => <option key={g} value={g} />)}</datalist>
                </label>
              )}
              {IDENT.filter((f) => shown(f.k)).map((f) => <label key={f.k} className="fc-f"><span>{f.label}</span><input value={c.attrs?.[f.k] ?? ''} placeholder={f.ph} onChange={(e) => setAttr(f.k, e.target.value)} /></label>)}
            </div>
          </section>
          <section className="fc-sec">
            <h4>Aparência</h4>
            <div className="fc-fields">
              {LOOK.filter((f) => shown(f.k)).map((f) => <label key={f.k} className="fc-f"><span>{f.label}</span><input value={c.attrs?.[f.k] ?? ''} placeholder={f.ph} onChange={(e) => setAttr(f.k, e.target.value)} /></label>)}
              {custom.map((k) => (
                <label key={k} className="fc-f custom"><span>{k}<button onClick={(e) => { e.preventDefault(); const a = { ...(c.attrs ?? {}) }; delete a[k]; set({ attrs: a }) }} aria-label={`Tirar ${k}`}>×</button></span><input value={c.attrs?.[k] ?? ''} onChange={(e) => setAttr(k, e.target.value)} /></label>
              ))}
            </div>
            <div className="row" style={{ marginTop: 8 }}>
              {emptyCount > 0 && <button className="chip" onClick={() => setShowEmpty((s) => !s)}>{showEmpty ? 'Esconder campos vazios' : `+ ${emptyCount} campos vazios`}</button>}
              {newAttr === null
                ? <button className="chip" onClick={() => setNewAttr('')}><IconPlus width={13} /> Atributo</button>
                : <form className="row" onSubmit={(e) => { e.preventDefault(); const k = newAttr.trim(); if (k) setAttr(k, ''); setNewAttr(null) }}>
                    <input className="input fc-attr-in" autoFocus value={newAttr} placeholder="Nome do atributo (ex.: Mão)" onChange={(e) => setNewAttr(e.target.value)} onBlur={() => { const k = newAttr.trim(); if (k) setAttr(k, ''); setNewAttr(null) }} />
                  </form>}
            </div>
            <p className="faint fc-hint">O Guardião compara idade, olhos, cabelo e pele com o texto e avisa quando algo não bate.</p>
          </section>

          <section className="fc-sec">
            <h4>Apelidos e outros nomes</h4>
            <div className="fc-aliases">
              {(c.aliases ?? []).filter(Boolean).map((a, i) => <span key={i} className="chip on">{a}<button onClick={() => set({ aliases: (c.aliases ?? []).filter((_, j) => j !== i) })} aria-label={`Tirar ${a}`}>×</button></span>)}
              <form onSubmit={(e) => { e.preventDefault(); if (alias.trim()) { set({ aliases: [...(c.aliases ?? []), alias.trim()] }); setAlias('') } }}>
                <input className="fc-alias-in" value={alias} placeholder="+ apelido" onChange={(e) => setAlias(e.target.value)} />
              </form>
            </div>
          </section>

          {TEXTS.map((f) => (
            <details key={String(f.k)} className="fc-text" open={!!(c[f.k] as string) || f.k === 'physical'}>
              <summary>{f.label}</summary>
              <textarea className="textarea" rows={4} value={(c[f.k] as string) ?? ''} placeholder={f.ph} onChange={(e) => set({ [f.k]: e.target.value } as Partial<Character>)} />
            </details>
          ))}

          <section className="fc-sec">
            <div className="spread"><h4>Ligações</h4><button className="chip" onClick={() => { flush(); onOpenBoard() }}>Abrir no quadro de relações</button></div>
            {links.length === 0 ? <p className="muted">Nenhuma ligação ainda. No quadro de relações você liga personagens com cores (amor, inimizade, família…).</p> : (
              <div className="fc-links">
                {links.map(({ rel, other }) => (
                  <button key={rel.id} className="fc-link" onClick={() => { flush(); onNav(other!.id) }}>
                    <span className="fc-link-av" style={{ background: other!.portrait ? `center/cover url(${other!.portrait})` : other!.color }} />
                    <span><b>{other!.name}</b><small>{rel.note || rel.kind}</small></span>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {zoom && imgs[0] && <div className="fc-zoom" onClick={() => setZoom(false)}><img src={imgs[0]} alt={`Retrato de ${c.name}`} /></div>}
    </div>
  )
}
