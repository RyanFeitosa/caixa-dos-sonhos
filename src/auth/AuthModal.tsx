import { motion } from 'framer-motion'
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState, type FormEvent } from 'react'
import { db } from '../lib/db'
import { passwordStrength } from '../lib/vault'
import { IconX } from '../components/icons'
import { Field, Pill, Tabs } from '../components/ui'
import { Logo } from '../components/Logo'
import { useSession } from './session'

type Tab = 'local' | 'conta'

function PasswordPair({ pw, setPw, pw2, setPw2 }: { pw: string; setPw: (s: string) => void; pw2: string; setPw2: (s: string) => void }) {
  const st = passwordStrength(pw)
  return (
    <>
      <Field label="Senha">
        <input className="input" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} required minLength={6} />
      </Field>
      {pw && (
        <div className="row" style={{ gap: 8 }}>
          <div className="strength" style={{ flex: 1 }}><i style={{ width: `${(st.score + 1) * 25}%`, background: st.score >= 2 ? 'var(--gold)' : 'var(--crimson)' }} /></div>
          <small className="faint">{st.label}</small>
        </div>
      )}
      <Field label="Repita a senha">
        <input className="input" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} required />
      </Field>
    </>
  )
}

export function AuthModal({ onClose }: { onClose: () => void }) {
  const { signIn, signInByEmail, createProfile } = useSession()
  const profiles = useLiveQuery(() => db.profiles.orderBy('id').toArray(), []) ?? null
  const [tab, setTab] = useState<Tab>('local')
  const [creating, setCreating] = useState(false)
  const [contaMode, setContaMode] = useState<'entrar' | 'criar'>('entrar')
  const [selected, setSelected] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (profiles && profiles.length && !selected) {
      const recent = [...profiles].sort((a, b) => (b.lastLoginAt ?? 0) - (a.lastLoginAt ?? 0))[0]
      setSelected(recent.id)
    }
  }, [profiles, selected])

  useEffect(() => { setErr(null); setPw(''); setPw2('') }, [tab, creating, contaMode])
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])

  const hasProfiles = !!profiles?.length
  const showCreateLocal = tab === 'local' && (creating || !hasProfiles)

  async function run(fn: () => Promise<boolean | void>) {
    setBusy(true); setErr(null)
    try {
      const ok = await fn()
      if (ok === false) setErr('Senha incorreta. Tente de novo com calma.')
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Algo deu errado.')
    } finally { setBusy(false) }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (tab === 'local' && !showCreateLocal) {
      if (!selected) return
      return run(() => signIn(selected, pw))
    }
    if (tab === 'conta' && contaMode === 'entrar') {
      return run(async () => {
        const ok = await signInByEmail(email, pw)
        if (!ok) {
          const exists = await db.profiles.where('email').equals(email.trim().toLowerCase()).count()
          if (!exists) throw new Error('Nenhuma conta com esse e-mail neste aparelho. Crie a conta para começar.')
        }
        return ok
      })
    }
    if (pw.length < 6) return setErr('A senha precisa de pelo menos 6 caracteres.')
    if (pw !== pw2) return setErr('As senhas não são iguais.')
    if (tab === 'conta') {
      return run(async () => {
        const dup = await db.profiles.where('email').equals(email.trim().toLowerCase()).count()
        if (dup) throw new Error('Já existe uma conta com esse e-mail neste aparelho. Use "Entrar".')
        await createProfile({ name, email, password: pw, mode: 'conta' })
      })
    }
    return run(async () => { await createProfile({ name: name || 'Visitante', password: pw, mode: 'local' }) })
  }

  return (
    <motion.div className="overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }} onClick={onClose}>
      <motion.div
        className="auth glass glass-strong" role="dialog" aria-modal="true" aria-label="Acessar a Caixa dos Sonhos"
        initial={{ opacity: 0, y: 30, scale: 0.96, filter: 'blur(10px)' }} animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
        exit={{ opacity: 0, y: 20, scale: 0.97, filter: 'blur(8px)' }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
      >
        <Pill size="small" variant="ghost" className="icon close" onClick={onClose} aria-label="Fechar"><IconX /></Pill>
        <div style={{ display: 'grid', placeItems: 'center', marginBottom: 6 }}><Logo variant="completo" size={120} /></div>
        <h2 className="display">Abrir a Caixa</h2>
        <p className="sub">Sua história espera por você.</p>

        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 18 }}>
          <Tabs id="auth" value={tab} onChange={setTab} items={[{ id: 'local', label: 'Modo local' }, { id: 'conta', label: 'Conta' }]} />
        </div>

        <form onSubmit={submit}>
          {tab === 'local' && !showCreateLocal && (
            <>
              <div style={{ display: 'grid', gap: 8 }}>
                {profiles!.map((p) => (
                  <button type="button" key={p.id} className={`profile-btn ${selected === p.id ? 'on' : ''}`} onClick={() => setSelected(p.id)}>
                    <span className="avatar">{p.name.slice(0, 1).toUpperCase()}</span>
                    <span><b>{p.name}</b><br /><small className="faint">{p.mode === 'conta' ? p.email : 'Perfil local'}</small></span>
                  </button>
                ))}
              </div>
              <Field label="Senha">
                <input className="input" type="password" autoComplete="current-password" autoFocus value={pw} onChange={(e) => setPw(e.target.value)} required />
              </Field>
              {err && <p className="error">{err}</p>}
              <Pill variant="primary" type="submit" disabled={busy || !pw}>{busy ? 'Abrindo…' : 'Entrar'}</Pill>
              <div className="divider">ou</div>
              <Pill type="button" variant="ghost" onClick={() => setCreating(true)}>Criar outro perfil neste aparelho</Pill>
            </>
          )}

          {showCreateLocal && (
            <>
              <p className="note">Acesso rápido: comece a escrever agora, sem e-mail. Tudo fica salvo só neste aparelho e protegido pela sua senha.</p>
              <Field label="Como quer ser chamada?">
                <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Glória" autoFocus />
              </Field>
              <PasswordPair pw={pw} setPw={setPw} pw2={pw2} setPw2={setPw2} />
              {err && <p className="error">{err}</p>}
              <Pill variant="primary" type="submit" disabled={busy}>{busy ? 'Preparando sua Caixa…' : 'Entrar como visitante (modo local)'}</Pill>
              {hasProfiles && <Pill type="button" variant="ghost" onClick={() => setCreating(false)}>Voltar aos perfis</Pill>}
            </>
          )}

          {tab === 'conta' && (
            <>
              <div className="row" style={{ justifyContent: 'center' }}>
                <button type="button" className={`chip ${contaMode === 'entrar' ? 'on' : ''}`} onClick={() => setContaMode('entrar')}>Entrar</button>
                <button type="button" className={`chip ${contaMode === 'criar' ? 'on' : ''}`} onClick={() => setContaMode('criar')}>Criar conta</button>
              </div>
              {contaMode === 'criar' && (
                <Field label="Nome">
                  <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Glória" required />
                </Field>
              )}
              <Field label="E-mail">
                <input className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </Field>
              {contaMode === 'entrar' ? (
                <Field label="Senha">
                  <input className="input" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} required />
                </Field>
              ) : (
                <PasswordPair pw={pw} setPw={setPw} pw2={pw2} setPw2={setPw2} />
              )}
              {err && <p className="error">{err}</p>}
              <Pill variant="primary" type="submit" disabled={busy}>{busy ? 'Um instante…' : contaMode === 'entrar' ? 'Entrar' : 'Criar conta'}</Pill>
              <p className="note">A conta guarda seu e-mail para o backup e a sincronização online, que chegam numa próxima etapa. Por enquanto, tudo fica salvo neste aparelho.</p>
            </>
          )}
        </form>
      </motion.div>
    </motion.div>
  )
}
