import { useEffect, useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { THEMES, useWorkspace, type Theme } from '../../auth/session'
import { usePrefs, type Accent, type Fundo, type Prefs } from '../../lib/prefs'
import { detectedLowPower } from '../../lib/perf'
import { repos } from '../../lib/repository'
import { setSetting } from '../../lib/repository'
import { DEFAULT_MODEL, getAIConfig, type AIConfig } from '../../lib/ai'
import { exportBackup, fmtBytes, importBackup, storageInfo } from '../../lib/backup'
import { syncEngine } from '../../lib/sync'
import { Field, ModuleHead, Pill, downloadBlob, readImage, useToast } from '../../components/ui'
import {
  IconDatabase, IconDownload, IconInfo, IconPalette, IconQuill, IconShield, IconSpark, IconUpload, IconUser,
} from '../../components/icons'
import { Logo } from '../../components/Logo'

type Sec = 'aparencia' | 'escrita' | 'autor' | 'assistente' | 'seguranca' | 'dados' | 'sobre'
const SECTIONS: { id: Sec; label: string; sub: string; Icon: typeof IconUser }[] = [
  { id: 'aparencia', label: 'Aparência', sub: 'Tema, cores e fundo', Icon: IconPalette },
  { id: 'escrita', label: 'Escrita', sub: 'Editor, foco e metas', Icon: IconQuill },
  { id: 'autor', label: 'Dados da autora', sub: 'Nome, bio e redes', Icon: IconUser },
  { id: 'assistente', label: 'Assistente de IA', sub: 'Chave e modelo', Icon: IconSpark },
  { id: 'seguranca', label: 'Segurança', sub: 'Senha e bloqueio', Icon: IconShield },
  { id: 'dados', label: 'Dados e backup', sub: 'Exportar e importar', Icon: IconDatabase },
  { id: 'sobre', label: 'Sobre', sub: 'Versão e atalhos', Icon: IconInfo },
]

const ACCENTS: { id: Accent; label: string; color: string }[] = [
  { id: 'ouro', label: 'Ouro', color: '#d6b062' }, { id: 'carmesim', label: 'Carmesim', color: '#c4343e' },
  { id: 'esmeralda', label: 'Esmeralda', color: '#3fae7f' }, { id: 'safira', label: 'Safira', color: '#4f86e6' },
  { id: 'ametista', label: 'Ametista', color: '#9a6ff0' }, { id: 'rosa', label: 'Rosa', color: '#e07aa3' },
]
const FUNDOS: { id: Fundo; label: string }[] = [
  { id: 'paisagem', label: 'Paisagem' }, { id: 'crepusculo', label: 'Crepúsculo' }, { id: 'liso', label: 'Liso' }, { id: 'minha', label: 'Minha imagem' },
]

function Row({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return (
    <div className="set-row">
      <div><b>{title}</b>{sub && <small className="faint">{sub}</small>}</div>
      <div className="set-ctl">{children}</div>
    </div>
  )
}

function Seg<T extends string | number>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { id: T; label: string }[] }) {
  return (
    <div className="seg" role="radiogroup">
      {items.map((i) => (
        <button key={String(i.id)} role="radio" aria-checked={value === i.id} className={value === i.id ? 'on' : ''} onClick={() => onChange(i.id)}>{i.label}</button>
      ))}
    </div>
  )
}

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button className={`toggle ${on ? 'on' : ''}`} role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}><i /></button>
}

function Aparencia() {
  const { theme, setTheme } = useWorkspace()
  const { prefs, set, customBg, setCustomBg, reset } = usePrefs()
  const toast = useToast()
  return (
    <>
      <h3>Tema</h3>
      <div className="theme-cards">
        {THEMES.map((t) => (
          <button key={t.id} className={`theme-card ${theme === t.id ? 'on' : ''}`} onClick={() => setTheme(t.id as Theme)} aria-pressed={theme === t.id}>
            <span className={`theme-prev tp-${t.id}`}><i /><i /><i /></span>
            <b>{t.label}</b>
            <small className="faint">{t.sub}</small>
          </button>
        ))}
      </div>
      <Row title="Cor de destaque" sub="Botões, seleção e detalhes.">
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          {ACCENTS.map((a) => (
            <button key={a.id} className={`accent-dot ${prefs.accent === a.id ? 'on' : ''}`} style={{ background: a.color }} onClick={() => set('accent', a.id)} aria-label={a.label} title={a.label} />
          ))}
        </div>
      </Row>
      <Row title="Fundo" sub="A paisagem atrás do app.">
        <Seg value={prefs.fundo} onChange={(v) => set('fundo', v)} items={FUNDOS} />
      </Row>
      {prefs.fundo === 'minha' && (
        <Row title="Sua imagem de fundo" sub="Fica só neste aparelho.">
          <div className="row">
            {customBg && <img src={customBg} alt="" className="bg-thumb" />}
            <label className="pill small"><IconUpload width={16} /> Escolher imagem
              <input type="file" accept="image/*" hidden onChange={async (e) => {
                const f = e.target.files?.[0]; e.target.value = ''
                if (!f) return
                await setCustomBg(await readImage(f, 1920)); toast('Fundo atualizado.')
              }} />
            </label>
            {customBg && <Pill size="small" variant="ghost" onClick={() => void setCustomBg(null)}>Remover</Pill>}
          </div>
        </Row>
      )}
      <Row title="Quanto o fundo aparece" sub="Mais baixo deixa os painéis mais legíveis.">
        <input type="range" min={0} max={100} value={prefs.fundoVisivel} onChange={(e) => set('fundoVisivel', Number(e.target.value))} aria-label="Visibilidade do fundo" />
      </Row>
      {theme === 'glass' && (
        <Row title="Vidro fosco" sub="Quanto os painéis desfocam o que está atrás.">
          <Seg value={prefs.vidro} onChange={(v) => set('vidro', v)} items={[{ id: 'leve', label: 'Leve' }, { id: 'medio', label: 'Médio' }, { id: 'forte', label: 'Forte' }]} />
        </Row>
      )}
      <Row title="Efeitos e animações" sub={detectedLowPower() ? 'Este aparelho foi detectado como modesto: no automático, o vidro e o movimento ficam leves.' : 'No automático, o app decide pelo aparelho.'}>
        <Seg value={prefs.efeitos} onChange={(v) => set('efeitos', v)} items={[{ id: 'auto', label: 'Automático' }, { id: 'leve', label: 'Leves' }, { id: 'completo', label: 'Completos' }]} />
      </Row>
      <Row title="Ao entrar, abrir" sub="A primeira tela depois da senha.">
        <Seg value={prefs.inicio} onChange={(v) => set('inicio', v)} items={[{ id: 'biblioteca', label: 'Biblioteca' }, { id: 'manuscrito', label: 'Manuscrito' }]} />
      </Row>
      <div className="row" style={{ marginTop: 18 }}><Pill size="small" variant="ghost" onClick={() => { reset(); toast('Preferências restauradas.') }}>Restaurar padrão</Pill></div>
    </>
  )
}

function Escrita() {
  const { book } = useWorkspace()
  const { prefs, set } = usePrefs()
  const toast = useToast()
  const [goals, setGoals] = useState({ wordGoal: book?.wordGoal ?? 80000, dailyGoal: book?.dailyGoal ?? 500 })
  useEffect(() => { if (book) setGoals({ wordGoal: book.wordGoal, dailyGoal: book.dailyGoal }) }, [book])
  return (
    <>
      <Row title="Formatação automática" sub="“- ” no começo vira travessão, “--” vira —, “***” vira quebra de cena.">
        <Toggle on={prefs.autoFormat} onChange={(v) => set('autoFormat', v)} label="Formatação automática" />
      </Row>
      <Row title="Revisão enquanto escreve" sub="Marca repetições e contradições com as fichas, sem nunca alterar sozinha.">
        <Toggle on={prefs.revisaoAoVivo} onChange={(v) => set('revisaoAoVivo', v)} label="Revisão enquanto escreve" />
      </Row>
      <Row title="Modo foco" sub="Quanto o resto da tela fica borrado.">
        <Seg value={prefs.focoBlur} onChange={(v) => set('focoBlur', v)} items={[{ id: 'leve', label: 'Leve' }, { id: 'forte', label: 'Forte' }]} />
      </Row>
      <Row title="Confirmar antes de excluir" sub="Pede confirmação ao apagar capítulos, fichas e cenas.">
        <Toggle on={prefs.confirmarExcluir} onChange={(v) => set('confirmarExcluir', v)} label="Confirmar antes de excluir" />
      </Row>
      {book && (
        <>
          <h3 style={{ marginTop: 26 }}>Metas de “{book.title}”</h3>
          <div className="grid-2">
            <Field label="Meta do livro (palavras)"><input className="input" type="number" min={1} value={goals.wordGoal} onChange={(e) => setGoals({ ...goals, wordGoal: Number(e.target.value) })} /></Field>
            <Field label="Meta diária (palavras)"><input className="input" type="number" min={1} value={goals.dailyGoal} onChange={(e) => setGoals({ ...goals, dailyGoal: Number(e.target.value) })} /></Field>
          </div>
          <Pill size="small" variant="gold" onClick={async () => { await repos.books.update(book.id, { wordGoal: goals.wordGoal || 1, dailyGoal: goals.dailyGoal || 1 }); toast('Metas salvas.') }}>Salvar metas</Pill>
        </>
      )}
    </>
  )
}

function Autor() {
  const { profile, updateProfile } = useWorkspace()
  const toast = useToast()
  const [f, setF] = useState(() => ({
    name: profile.name, penName: profile.penName ?? '', bio: profile.bio ?? '', city: profile.city ?? '',
    site: profile.site ?? '', social: profile.social ?? '', email: profile.email ?? '', photo: profile.photo ?? null,
  }))
  const save = async () => {
    await updateProfile({ ...f, name: f.name.trim() || profile.name, email: f.email.trim().toLowerCase() || undefined })
    toast('Dados salvos.')
  }
  return (
    <>
      <div className="author-head">
        <label className="author-photo" title="Trocar foto">
          {f.photo ? <img src={f.photo} alt="" /> : <span>{(f.penName || f.name).slice(0, 1).toUpperCase()}</span>}
          <input type="file" accept="image/*" hidden onChange={async (e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) setF({ ...f, photo: await readImage(file, 500) }) }} />
        </label>
        <div>
          <b className="serif" style={{ fontSize: 24 }}>{f.penName || f.name}</b>
          <small className="faint" style={{ display: 'block' }}>Aparece na orelha do livro, na folha de rosto e nas exportações.</small>
          {f.photo && <button className="linkish" onClick={() => setF({ ...f, photo: null })}>Remover foto</button>}
        </div>
      </div>
      <div className="grid-2">
        <Field label="Como o app te chama"><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Nome de autora (na capa)"><input className="input" value={f.penName} onChange={(e) => setF({ ...f, penName: e.target.value })} placeholder="Ex.: R. Feitosa" /></Field>
      </div>
      <Field label="Biografia curta (orelha do livro)"><textarea className="textarea" rows={5} value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} placeholder="Quem é você, o que te move a escrever…" /></Field>
      <div className="grid-2">
        <Field label="Cidade"><input className="input" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} /></Field>
        <Field label="E-mail de contato"><input className="input" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Site"><input className="input" value={f.site} onChange={(e) => setF({ ...f, site: e.target.value })} placeholder="https://" /></Field>
        <Field label="Redes sociais"><input className="input" value={f.social} onChange={(e) => setF({ ...f, social: e.target.value })} placeholder="@seuperfil" /></Field>
      </div>
      <Pill variant="primary" onClick={save}>Salvar dados</Pill>
    </>
  )
}

function Assistente() {
  const { ownerId } = useWorkspace()
  const toast = useToast()
  const [cfg, setCfg] = useState<AIConfig>({ apiKey: '', model: DEFAULT_MODEL })
  useEffect(() => { void getAIConfig(ownerId).then(setCfg) }, [ownerId])
  return (
    <>
      <p className="muted">Sem chave, a revisão funciona offline com regras locais. Com uma chave da API da Anthropic, o Assistente usa o Claude. A chave fica guardada só neste aparelho e nunca entra no backup.</p>
      <Field label="Chave da API (Anthropic)"><input className="input" type="password" value={cfg.apiKey} onChange={(e) => setCfg({ ...cfg, apiKey: e.target.value.trim() })} placeholder="sk-ant-…" /></Field>
      <Field label="Modelo"><input className="input" value={cfg.model} onChange={(e) => setCfg({ ...cfg, model: e.target.value.trim() })} /></Field>
      <div className="row">
        <Pill variant="gold" size="small" onClick={async () => { await setSetting(ownerId, 'ai', cfg); toast('Assistente configurado.') }}>Salvar</Pill>
        {cfg.apiKey && <Pill size="small" variant="ghost" onClick={async () => { const c = { ...cfg, apiKey: '' }; setCfg(c); await setSetting(ownerId, 'ai', c); toast('Chave removida.') }}>Remover chave</Pill>}
      </div>
    </>
  )
}

function Seguranca() {
  const { changePassword, lock } = useWorkspace()
  const { prefs, set } = usePrefs()
  const toast = useToast()
  const [pw, setPw] = useState({ old: '', a: '', b: '' })
  const submit = async () => {
    if (pw.a.length < 4) return toast('A nova senha precisa ter pelo menos 4 caracteres.')
    if (pw.a !== pw.b) return toast('As senhas novas não são iguais.')
    if (!(await changePassword(pw.old, pw.a))) return toast('A senha atual está errada.')
    setPw({ old: '', a: '', b: '' })
    toast('Senha trocada.')
  }
  return (
    <>
      <Row title="Trancar sozinha" sub="Depois de quanto tempo parada a Caixa pede a senha de novo.">
        <Seg value={prefs.idleLock} onChange={(v) => set('idleLock', v)} items={[{ id: 5, label: '5 min' }, { id: 15, label: '15 min' }, { id: 30, label: '30 min' }, { id: 60, label: '1 h' }, { id: 0, label: 'Nunca' }]} />
      </Row>
      <Row title="Trancar agora" sub="Esconde tudo até digitar a senha."><Pill size="small" onClick={lock}>Trancar</Pill></Row>
      <h3 style={{ marginTop: 26 }}>Trocar senha</h3>
      <div className="grid-2">
        <Field label="Senha atual"><input className="input" type="password" value={pw.old} onChange={(e) => setPw({ ...pw, old: e.target.value })} /></Field>
        <span />
        <Field label="Nova senha"><input className="input" type="password" value={pw.a} onChange={(e) => setPw({ ...pw, a: e.target.value })} /></Field>
        <Field label="Repita a nova senha"><input className="input" type="password" value={pw.b} onChange={(e) => setPw({ ...pw, b: e.target.value })} /></Field>
      </div>
      <Pill variant="primary" onClick={submit}>Trocar senha</Pill>
      <p className="faint" style={{ marginTop: 18 }}>A senha nunca é guardada: só uma impressão digital dela (PBKDF2). Se esquecer, não há como recuperar, então faça backups.</p>
    </>
  )
}

function Dados() {
  const { ownerId, profile } = useWorkspace()
  const toast = useToast()
  const [info, setInfo] = useState<{ usage: number; quota: number; persisted: boolean } | null>(null)
  const [pending, setPending] = useState(0)
  const refresh = () => { void storageInfo().then(setInfo); void syncEngine.pending(ownerId).then(setPending) }
  useEffect(refresh, [ownerId])
  const doExport = async () => {
    const blob = await exportBackup(ownerId, profile.name)
    downloadBlob(blob, `caixa-dos-sonhos-backup-${new Date().toISOString().slice(0, 10)}.json`)
    toast('Backup baixado.')
  }
  return (
    <>
      <Row title="Espaço usado neste aparelho" sub={info ? `${fmtBytes(info.usage)} de ${fmtBytes(info.quota)} disponíveis` : 'Calculando…'}>
        <div className="bar" style={{ width: 180 }}><i style={{ width: `${info && info.quota ? Math.max(1, (info.usage / info.quota) * 100) : 0}%` }} /></div>
      </Row>
      <Row title="Proteger contra limpeza automática" sub={info?.persisted ? 'Ativado: o navegador não apaga seus dados para liberar espaço.' : 'Peça ao navegador para nunca apagar os dados da Caixa.'}>
        {info?.persisted ? <span className="tag-ok">Protegido</span> : <Pill size="small" onClick={async () => { const ok = await navigator.storage?.persist?.(); toast(ok ? 'Dados protegidos.' : 'O navegador não permitiu agora. Instalar o app ajuda.'); refresh() }}>Proteger</Pill>}
      </Row>
      <Row title="Fila de sincronização" sub="Alterações guardadas para o futuro backup online.">
        <b>{pending}</b>
      </Row>
      <h3 style={{ marginTop: 26 }}>Backup</h3>
      <p className="muted">Um arquivo com todos os livros, capítulos, fichas, mapas, cenas e músicas. Guarde no PC, num pendrive ou no Drive.</p>
      <div className="row" style={{ flexWrap: 'wrap' }}>
        <Pill variant="primary" onClick={doExport}><IconDownload width={16} /> Baixar backup</Pill>
        <label className="pill"><IconUpload width={16} /> Restaurar de um backup
          <input type="file" accept="application/json,.json" hidden onChange={async (e) => {
            const f = e.target.files?.[0]; e.target.value = ''
            if (!f) return
            try { const n = await importBackup(ownerId, f); toast(`${n} itens restaurados.`); refresh() } catch (err) { toast((err as Error).message || 'Não consegui ler o arquivo.') }
          }} />
        </label>
      </div>
      <p className="faint" style={{ marginTop: 12 }}>Restaurar junta o backup ao que já existe; quando o mesmo item aparece nos dois, fica a versão mais recente.</p>
    </>
  )
}

function Sobre() {
  return (
    <>
      <div style={{ display: 'grid', placeItems: 'center', margin: '6px 0 18px' }}><Logo variant="completo" size={140} /></div>
      <p className="serif" style={{ fontSize: 20, textAlign: 'center' }}>Feita com carinho para quem escreve mundos.</p>
      <Row title="Versão" sub="Funciona offline e guarda tudo neste aparelho."><b>1.1</b></Row>
      <h3 style={{ marginTop: 20 }}>Atalhos</h3>
      <ul className="shortcuts">
        <li><kbd>-</kbd> <kbd>espaço</kbd> no começo do parágrafo: travessão de diálogo</li>
        <li><kbd>*</kbd><kbd>*</kbd><kbd>*</kbd>: quebra de cena</li>
        <li><kbd>Esc</kbd>: sai do modo foco</li>
      </ul>
    </>
  )
}

const VIEWS: Record<Sec, () => ReactNode> = {
  aparencia: Aparencia, escrita: Escrita, autor: Autor, assistente: Assistente, seguranca: Seguranca, dados: Dados, sobre: Sobre,
}

export default function Configuracoes() {
  const [sec, setSec] = useState<Sec>('aparencia')
  const View = VIEWS[sec]
  const cur = SECTIONS.find((s) => s.id === sec)!
  return (
    <>
      <ModuleHead title="Configurações" sub="Deixe a Caixa do seu jeito." />
      <div className="settings">
        <nav className="settings-nav glass" aria-label="Seções">
          {SECTIONS.map((s) => (
            <button key={s.id} className={sec === s.id ? 'on' : ''} onClick={() => setSec(s.id)} aria-current={sec === s.id ? 'page' : undefined}>
              <s.Icon width={19} />
              <span><b>{s.label}</b><small>{s.sub}</small></span>
            </button>
          ))}
        </nav>
        <motion.section key={sec} className="settings-body glass" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
          <h2 className="display" style={{ marginTop: 0 }}>{cur.label}</h2>
          <View />
        </motion.section>
      </div>
    </>
  )
}

export type { Prefs }
