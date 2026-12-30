import { AnimatePresence, motion } from 'framer-motion'
import { Suspense, useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useSession } from '../auth/session'
import { db } from '../lib/db'
import { syncEngine } from '../lib/sync'
import { IconGear, IconGlass, IconLock, IconMoon, IconOut, IconPlus, IconSun } from '../components/icons'
import { EXEMPLO_ID, EXEMPLO_SENHA } from '../lib/exemplo'
import { usePrefs } from '../lib/prefs'
import { Logo } from '../components/Logo'
import { Pill } from '../components/ui'
import { PlayerProvider } from '../modules/musica/player'
import { MiniPlayer } from '../modules/musica/MiniPlayer'
import { Reserved } from '../modules/reservado/Reserved'
import { NovoLivro, NovoLivroCtx } from '../modules/novolivro/NovoLivro'
import { DEFAULT_MODULE, MODULES, findModule } from './modules'


/** Navegação lateral recolhível (no celular vira uma barra inferior). */
function SideNav({ active, go, collapsed, toggle }: { active: string; go: (id: string) => void; collapsed: boolean; toggle: () => void }) {
  return (
    <nav className={`sidenav glass glass-strong ${collapsed ? 'collapsed' : ''}`} aria-label="Módulos">
      <div className="sidenav-head">
        <Logo size={34} />
        {!collapsed && <Logo variant="texto" size={24} className="sidenav-brand" />}
        <button className="sidenav-toggle" onClick={toggle} aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'} title={collapsed ? 'Expandir' : 'Recolher'}>
          {collapsed ? '»' : '«'}
        </button>
      </div>
      <div className="sidenav-items">
        {MODULES.map((m, i) => (
          <span key={m.id} style={{ display: 'contents' }}>
            {(i === 7 || m.id === 'configuracoes') && <span className="sidenav-sep" />}
            <button
              className={`navitem ${m.reserved ? 'reserved' : ''}`}
              aria-current={active === m.id ? 'page' : undefined}
              title={m.reserved ? `${m.title} (em breve)` : m.title}
              onClick={() => go(m.id)}
            >
              {active === m.id && <motion.i layoutId="nav-active" className="active-bg" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}
              <m.Icon />
              <span className="navlabel">{m.label}</span>
              {m.reserved && <small className="navsoon">em breve</small>}
            </button>
          </span>
        ))}
      </div>
    </nav>
  )
}

function LockScreen() {
  const { profile, unlock, signOut } = useSession()
  const [pw, setPw] = useState('')
  const [err, setErr] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const ok = await unlock(pw)
    setErr(!ok)
    if (ok) setPw('')
  }
  return (
    <motion.div className="lock-screen" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.form className="auth glass glass-strong" onSubmit={submit} initial={{ scale: 0.95, y: 20 }} animate={{ scale: 1, y: 0 }}>
        <div style={{ display: 'grid', placeItems: 'center', marginBottom: 6 }}><Logo variant="completo" size={120} /></div>
        <h2 className="display">Caixa fechada</h2>
        <p className="sub">{profile?.name}, digite sua senha para continuar.</p>
        {profile?.id === EXEMPLO_ID && <p className="note">Perfil de exemplo. Senha: <b>{EXEMPLO_SENHA}</b></p>}
        <div style={{ display: 'grid', gap: 12 }}>
          <input className="input" type="password" autoFocus value={pw} onChange={(e) => setPw(e.target.value)} aria-label="Senha" />
          {err && <p className="error">Senha incorreta.</p>}
          <Pill variant="primary" type="submit">Abrir</Pill>
          <Pill type="button" variant="ghost" onClick={signOut}>Trocar de perfil</Pill>
        </div>
      </motion.form>
    </motion.div>
  )
}

function SyncBadge() {
  const { profile } = useSession()
  const pending = useLiveQuery(() => (profile ? syncEngine.pending(profile.id) : 0), [profile?.id]) ?? 0
  return (
    <span className="sync-dot" title={`${pending} alterações aguardando o backup online (em breve)`}>
      <i /> <span>Salvo neste aparelho{pending ? ` · ${pending} na fila de sync` : ''}</span>
    </span>
  )
}

const THEME_NAME = { escuro: 'Obsidiana', claro: 'Pergaminho', glass: 'Vidro' } as const

export function Workspace({ route, go }: { route: string; go: (h: string) => void }) {
  const { profile, book, books, setBookId, theme, toggleTheme, lock, locked, signOut, setActiveChapterId } = useSession()
  const [menu, setMenu] = useState(false)
  const [criando, setCriando] = useState(false)
  const [collapsed, setCollapsed] = useState(() => { try { return localStorage.getItem('cds:nav') === '1' } catch { return false } })
  const toggleNav = () => setCollapsed((c) => { try { localStorage.setItem('cds:nav', c ? '0' : '1') } catch { /* */ } return !c })
  const mod = findModule(route) ?? findModule(DEFAULT_MODULE)!
  const lastActivity = useRef(Date.now())
  const { prefs } = usePrefs()
  const idleMs = prefs.idleLock * 60 * 1000

  useEffect(() => { if (!findModule(route)) go(DEFAULT_MODULE) }, [route, go])

  // Bloqueio automático por inatividade (privacidade).
  useEffect(() => {
    const bump = () => { lastActivity.current = Date.now() }
    const evs = ['pointerdown', 'keydown', 'pointermove']
    evs.forEach((e) => window.addEventListener(e, bump, { passive: true }))
    const t = idleMs ? window.setInterval(() => { if (Date.now() - lastActivity.current > idleMs) lock() }, 30_000) : 0
    return () => { evs.forEach((e) => window.removeEventListener(e, bump)); window.clearInterval(t) }
  }, [lock, idleMs])

  const newBook = useCallback(() => { setMenu(false); setCriando(true) }, [])

  const words = useLiveQuery(async () => {
    if (!book) return 0
    const ch = await db.chapters.where('bookId').equals(book.id).toArray()
    return ch.filter((c) => !c.deletedAt).reduce((s, c) => s + c.wordCount, 0)
  }, [book?.id]) ?? 0

  return (
    <NovoLivroCtx.Provider value={newBook}>
    <PlayerProvider>
      <div className={`ws ${collapsed ? 'nav-collapsed' : ''}`}>
        <header className="ws-top">
          <div className="left">
            <button className="book-switch" onClick={() => setMenu((m) => !m)} aria-expanded={menu} aria-haspopup="menu">
              <span className="swatch" style={{ background: book?.coverColor ?? '#5a1a1f' }} />
              <span style={{ textAlign: 'left' }}>
                <b>{book?.title ?? 'Sem livro'}</b>
                <small>{words.toLocaleString('pt-BR')} palavras</small>
              </span>
            </button>
          </div>
          <div className="right">
            <SyncBadge />
            <Pill size="small" variant="ghost" className="icon" onClick={toggleTheme} aria-label={`Tema atual: ${THEME_NAME[theme]}. Trocar tema`} title={`Tema: ${THEME_NAME[theme]} (clique para trocar)`}>
              {theme === 'escuro' ? <IconMoon width={18} /> : theme === 'claro' ? <IconSun width={18} /> : <IconGlass width={18} />}
            </Pill>
            <Pill size="small" variant="ghost" className="icon" onClick={() => go('configuracoes')} aria-label="Configurações" title="Configurações"><IconGear width={18} /></Pill>
            <Pill size="small" variant="ghost" className="icon" onClick={lock} aria-label="Fechar a Caixa (bloquear)" title="Bloquear"><IconLock width={18} /></Pill>
            <Pill size="small" variant="ghost" className="icon" onClick={signOut} aria-label="Sair" title="Sair"><IconOut width={18} /></Pill>
          </div>
          <AnimatePresence>
            {menu && (
              <motion.div className="menu glass glass-strong" role="menu" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
                {books.map((b) => (
                  <button key={b.id} className="item" role="menuitem" onClick={() => { setBookId(b.id); setMenu(false) }}>
                    <span className="swatch" style={{ width: 22, height: 30, borderRadius: '2px 5px 5px 2px', background: b.coverColor, flex: 'none' }} />
                    <span><b className="serif" style={{ fontSize: 17 }}>{b.title}</b><br /><small className="faint">{b.genre || 'Livro'}</small></span>
                  </button>
                ))}
                <button className="item" role="menuitem" onClick={newBook}><IconPlus /> Novo livro</button>
              </motion.div>
            )}
          </AnimatePresence>
        </header>

        <main className="ws-main" style={locked ? { visibility: 'hidden' } : undefined} onClick={() => menu && setMenu(false)}>
          <AnimatePresence mode="wait">
            <motion.div
              key={mod.id + (book?.id ?? '')}
              className="module"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0, transitionEnd: { transform: 'none' } }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            >
              {!book ? (
                <div className="empty"><h3>Nenhum livro ainda</h3><Pill variant="primary" onClick={newBook}>Criar meu primeiro livro</Pill></div>
              ) : mod.reserved ? (
                <Reserved mod={mod} />
              ) : mod.component ? (
                <Suspense fallback={<div className="empty"><h3>Abrindo…</h3></div>}>
                  <mod.component />
                </Suspense>
              ) : null}
            </motion.div>
          </AnimatePresence>
        </main>

        <MiniPlayer onOpen={() => go('musica')} />
        <SideNav active={mod.id} go={go} collapsed={collapsed} toggle={toggleNav} />
        {criando && profile && (
          <NovoLivro
            onClose={() => setCriando(false)}
            onCreated={(b, chapterId) => { setCriando(false); setBookId(b.id); setActiveChapterId(chapterId); go('manuscrito') }}
          />
        )}
        <AnimatePresence>{locked && <LockScreen />}</AnimatePresence>
      </div>
    </PlayerProvider>
    </NovoLivroCtx.Provider>
  )
}
