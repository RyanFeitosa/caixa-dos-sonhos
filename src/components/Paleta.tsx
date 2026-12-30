import { useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { THEMES, useSession, type Theme } from '../auth/session'
import { CENAS, carregarCena, dissolver } from '../lib/cenas'
import { usePrefs, type Accent, type Fundo } from '../lib/prefs'
import { readImage, useToast } from './ui'
import { IconCheck, IconUpload } from './icons'

const ACENTOS: { id: Accent; label: string; color: string }[] = [
  { id: 'ouro', label: 'Ouro', color: '#d6b062' }, { id: 'carmesim', label: 'Carmesim', color: '#c4343e' },
  { id: 'esmeralda', label: 'Esmeralda', color: '#3fae7f' }, { id: 'safira', label: 'Safira', color: '#4f86e6' },
  { id: 'ametista', label: 'Ametista', color: '#9a6ff0' }, { id: 'rosa', label: 'Rosa', color: '#e07aa3' },
]

function Seg<T extends string>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: { id: T; label: string }[]; label: string }) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {items.map((i) => <button key={i.id} type="button" role="radio" aria-checked={value === i.id} className={value === i.id ? 'on' : ''} onClick={() => onChange(i.id)}>{i.label}</button>)}
    </div>
  )
}

function Linha({ titulo, sub, children }: { titulo: string; sub?: string; children: ReactNode }) {
  return <div className="pal-linha"><div><b>{titulo}</b>{sub && <small>{sub}</small>}</div>{children}</div>
}

/** Grade de cenários. Escolher um muda o fundo e, com a cor no automático, o app inteiro. */
export function Cenarios() {
  const { prefs, set, customBg, setCustomBg } = usePrefs()
  const toast = useToast()
  const [indo, setIndo] = useState<string | null>(null)
  const trocar = async (id: Fundo) => {
    if (id === prefs.fundo) return
    setIndo(id)
    await carregarCena(id)
    dissolver(() => flushSync(() => { set('fundo', id); setIndo(null) }))
  }
  const enviar = async (f?: File) => {
    if (!f) return
    try { await setCustomBg(await readImage(f, 1920)); await trocar('minha') } catch { toast('Não consegui abrir essa imagem. Tente um arquivo JPG ou PNG.') }
  }
  const atual = indo ?? prefs.fundo
  return (
    <div className="cenas" role="radiogroup" aria-label="Cenário">
      {CENAS.map((c) => (
        <button key={c.id} type="button" role="radio" aria-checked={atual === c.id} className={`cena ${atual === c.id ? 'on' : ''}`} onClick={() => void trocar(c.id)} style={{ ['--c' as string]: c.cor }}>
          <span className="cena-img"><img src={`./arte/${c.id}-mini.webp`} alt="" loading="lazy" width={240} height={135} /><i>{atual === c.id && <IconCheck width={13} />}</i></span>
          <small>{c.label}</small>
        </button>
      ))}
      <button type="button" role="radio" aria-checked={atual === 'crepusculo'} className={`cena ${atual === 'crepusculo' ? 'on' : ''}`} onClick={() => void trocar('crepusculo')}>
        <span className="cena-img fundo-crepusculo"><i>{atual === 'crepusculo' && <IconCheck width={13} />}</i></span><small>Crepúsculo</small>
      </button>
      <button type="button" role="radio" aria-checked={atual === 'liso'} className={`cena ${atual === 'liso' ? 'on' : ''}`} onClick={() => void trocar('liso')}>
        <span className="cena-img cena-lisa"><i>{atual === 'liso' && <IconCheck width={13} />}</i></span><small>Sem cenário</small>
      </button>
      {customBg && (
        <button type="button" role="radio" aria-checked={atual === 'minha'} className={`cena ${atual === 'minha' ? 'on' : ''}`} onClick={() => void trocar('minha')}>
          <span className="cena-img"><img src={customBg} alt="" /><i>{atual === 'minha' && <IconCheck width={13} />}</i></span><small>Minha imagem</small>
        </button>
      )}
      <label className="cena cena-enviar">
        <span className="cena-img"><IconUpload width={18} /></span><small>{customBg ? 'Trocar a minha' : 'Usar minha imagem'}</small>
        <input type="file" accept="image/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; void enviar(f) }} />
      </label>
    </div>
  )
}

export function Acentos() {
  const { prefs, set } = usePrefs()
  const trocar = (a: Accent) => dissolver(() => flushSync(() => set('accent', a)))
  return (
    <div className="acentos" role="radiogroup" aria-label="Cor de destaque">
      <button type="button" role="radio" aria-checked={prefs.accent === 'cenario'} className={`acento-auto ${prefs.accent === 'cenario' ? 'on' : ''}`} onClick={() => trocar('cenario')}>Do cenário</button>
      {ACENTOS.map((a) => <button key={a.id} type="button" role="radio" aria-checked={prefs.accent === a.id} className={`accent-dot ${prefs.accent === a.id ? 'on' : ''}`} style={{ background: a.color }} onClick={() => trocar(a.id)} aria-label={a.label} title={a.label} />)}
    </div>
  )
}

/** Desfoques e visibilidade: os ajustes finos que a Paleta e as Configurações dividem. */
export function AjustesDoCenario() {
  const { theme } = useSession()
  const { prefs, set } = usePrefs()
  return (
    <>
      {theme === 'glass' && (
        <Linha titulo="Desfoque dos painéis" sub="Sem desfoque é o mais rápido.">
          <Seg label="Desfoque dos painéis" value={prefs.vidro} onChange={(v) => set('vidro', v)} items={[{ id: 'sem', label: 'Sem' }, { id: 'leve', label: 'Leve' }, { id: 'medio', label: 'Médio' }, { id: 'forte', label: 'Forte' }]} />
        </Linha>
      )}
      <Linha titulo="Desfoque do cenário" sub="Deixa a pintura nítida ou suave.">
        <Seg label="Desfoque do cenário" value={prefs.cenarioBlur} onChange={(v) => set('cenarioBlur', v)} items={[{ id: 'sem', label: 'Sem' }, { id: 'leve', label: 'Leve' }, { id: 'forte', label: 'Forte' }]} />
      </Linha>
      <Linha titulo="Quanto o cenário aparece">
        <input type="range" min={0} max={100} value={prefs.fundoVisivel} onChange={(e) => set('fundoVisivel', Number(e.target.value))} aria-label="Quanto o cenário aparece" />
      </Linha>
    </>
  )
}

export function Paleta() {
  const { theme, setTheme } = useSession()
  return (
    <div className="paleta">
      <h2>Paleta</h2>
      <Cenarios />
      <div className="paleta-ajustes">
        <Linha titulo="Painéis">
          <Seg label="Painéis" value={theme} onChange={(t: Theme) => dissolver(() => flushSync(() => setTheme(t)))} items={THEMES.map((t) => ({ id: t.id, label: t.label }))} />
        </Linha>
        <Linha titulo="Cor de destaque"><Acentos /></Linha>
        <AjustesDoCenario />
      </div>
    </div>
  )
}
