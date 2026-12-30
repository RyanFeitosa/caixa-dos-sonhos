import { AnimatePresence, motion } from 'framer-motion'
import { Suspense, useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useSession } from '../auth/session'
import { db } from '../lib/db'
import { syncEngine } from '../lib/sync'
import { IconChevron, IconExpand, IconGear, IconLock, IconOut, IconPalette, IconPlus, IconSearch } from '../components/icons'
import { Paleta } from '../components/Paleta'
import { EXEMPLO_ID, EXEMPLO_SENHA } from '../lib/exemplo'
import { usePrefs } from '../lib/prefs'
import { Logo } from '../components/Logo'
import { Pill } from '../components/ui'
import { PlayerProvider } from '../modules/musica/player'
import { MiniPlayer } from '../modules/musica/MiniPlayer'
import { Reserved } from '../modules/reservado/Reserved'
import { NovoLivro, NovoLivroCtx } from '../modules/novolivro/NovoLivro'
import { Busca } from './Busca'
import { Dock } from './Dock'
import { DEFAULT_MODULE, findModule } from './modules'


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
      <i /> <span>Salvo neste aparelho</span>
    </span>
  )
}

type Aberto = 'livros' | 'paleta' | 'perfil' | null

const telaCheia = () => {
  if (document.fullscreenElement) void document.exitFullscreen()
  else void document.documentElement.requestFullscreen?.().catch(() => {})
}

export function Workspace({ route, go }: { route: string; go: (h: string) => void }) {
  const { profile, book, books, setBookId, lock, locked, signOut, setActiveChapterId } = useSession()
  const [aberto, setAberto] = useState<Aberto>(null)
  const [busca, setBusca] = useState(false)
  /** Muda quando a busca leva a uma ficha: a tela reabre mesmo que já fosse a atual. */
  const [visita, setVisita] = useState(0)
  const topo = useRef<HTMLElement>(null)
  const [criando, setCriando] = useState(false)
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

  const newBook = useCallback(() => { setAberto(null); setCriando(true) }, [])
  const alternar = (a: Aberto) => setAberto((x) => (x === a ? null : a))
  const irDaBusca = useCallback((id: string) => { setVisita((v) => v + 1); go(id) }, [go])

  // Painéis do topo fecham com Esc ou com um clique fora; Ctrl/Cmd+K abre a busca.
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAberto(null)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && !locked) { e.preventDefault(); setAberto(null); setBusca((b) => !b) }
    }
    const fora = (e: PointerEvent) => { if (!topo.current?.contains(e.target as Node)) setAberto(null) }
    window.addEventListener('keydown', tecla)
    window.addEventListener('pointerdown', fora)
    return () => { window.removeEventListener('keydown', tecla); window.removeEventListener('pointerdown', fora) }
  }, [locked])
  useEffect(() => { if (locked) { setBusca(false); setAberto(null) } }, [locked])

  const words = useLiveQuery(async () => {
    if (!book) return 0
    const ch = await db.chapters.where('bookId').equals(book.id).toArray()
    return ch.filter((c) => !c.deletedAt).reduce((s, c) => s + c.wordCount, 0)
  }, [book?.id]) ?? 0

  return (
    <NovoLivroCtx.Provider value={newBook}>
    <PlayerProvider>
      <div className="ws">
        <header className="ws-top" ref={topo}>
          <div className="topo glass glass-strong">
            <button type="button" className="topo-marca" onClick={() => go('biblioteca')} aria-label="Caixa dos Sonhos: ir para a Biblioteca">
              <Logo size={34} /><Logo variant="texto" size={22} className="topo-nome" />
            </button>
            <button type="button" className="book-switch" onClick={() => alternar('livros')} aria-expanded={aberto === 'livros'} aria-haspopup="menu">
              <span className="swatch" style={{ background: book?.coverColor ?? '#5a1a1f' }} />
              <span><b>{book?.title ?? 'Sem livro'}</b><small>{words.toLocaleString('pt-BR')} palavras</small></span>
              <IconChevron width={14} className="book-seta" />
            </button>
            <button type="button" className="topo-busca" onClick={() => setBusca(true)} aria-label="Buscar"><IconSearch width={17} /><span>Buscar</span><kbd>Ctrl K</kbd></button>
            <span className="topo-vao" />
            <SyncBadge />
            <button type="button" className="topo-btn" onClick={() => alternar('paleta')} aria-expanded={aberto === 'paleta'} aria-label="Paleta: cenário e cores"><IconPalette width={19} /><span>Paleta</span></button>
            {document.fullscreenEnabled && <button type="button" className="topo-btn topo-cheia" onClick={telaCheia} aria-label="Tela cheia" title="Tela cheia"><IconExpand width={18} /></button>}
            <Pill size="small" variant="primary" className="topo-novo" onClick={newBook} aria-label="Novo livro"><IconPlus width={17} /><span>Novo</span></Pill>
            <button type="button" className="topo-perfil" onClick={() => alternar('perfil')} aria-expanded={aberto === 'perfil'} aria-label="Seu perfil">
              {profile?.photo ? <img src={profile.photo} alt="" /> : (profile?.penName || profile?.name || '?').slice(0, 1).toUpperCase()}
            </button>
          </div>
          <AnimatePresence>
            {aberto && (
              <motion.div key={aberto} className={`menu glass glass-strong menu-${aberto}`} role={aberto === 'paleta' ? 'dialog' : 'menu'} aria-label={{ livros: 'Trocar de livro', paleta: 'Paleta', perfil: 'Perfil' }[aberto]}
                initial={{ opacity: 0, y: -10, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
                {aberto === 'livros' && (
                  <>
                    {books.map((b) => (
                      <button key={b.id} className={`item ${b.id === book?.id ? 'on' : ''}`} role="menuitem" onClick={() => { setBookId(b.id); setAberto(null) }}>
                        <span className="swatch" style={{ background: b.coverColor }} />
                        <span><b className="serif">{b.title}</b><small>{b.genre || 'Livro'}</small></span>
                      </button>
                    ))}
                    <button className="item" role="menuitem" onClick={newBook}><IconPlus /> Novo livro</button>
                  </>
                )}
                {aberto === 'paleta' && <Paleta />}
                {aberto === 'perfil' && (
                  <>
                    <p className="menu-quem"><b className="serif">{profile?.penName || profile?.name}</b><small>Seus livros ficam só neste aparelho.</small></p>
                    <button className="item" role="menuitem" onClick={() => { setAberto(null); go('configuracoes') }}><IconGear width={19} /> Configurações</button>
                    <button className="item" role="menuitem" onClick={() => { setAberto(null); lock() }}><IconLock width={19} /> Trancar a Caixa</button>
                    <button className="item" role="menuitem" onClick={signOut}><IconOut width={19} /> Sair</button>
                  </>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </header>

        <main className="ws-main" style={locked ? { visibility: 'hidden' } : undefined}>
          <AnimatePresence mode="wait">
            <motion.div
              key={mod.id + (mod.id === 'biblioteca' ? '' : (book?.id ?? '')) + visita}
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
        <Dock active={mod.id} go={go} />
        <AnimatePresence>{busca && profile && <Busca onClose={() => setBusca(false)} go={irDaBusca} />}</AnimatePresence>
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
