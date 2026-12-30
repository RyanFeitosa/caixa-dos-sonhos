import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, uid, type Book, type Profile } from '../lib/db'
import { repos } from '../lib/repository'
import { hashPassword, verifyPassword } from '../lib/vault'
import { EXEMPLO_ID, TEM_EXEMPLO, prepararExemplo } from '../lib/exemplo'

export type Theme = 'claro' | 'escuro' | 'glass'
export const THEMES: { id: Theme; label: string; sub: string }[] = [
  { id: 'escuro', label: 'Obsidiana', sub: 'Escuro e aconchegante, para a noite.' },
  { id: 'claro', label: 'Pergaminho', sub: 'Claro como papel antigo, para o dia.' },
  { id: 'glass', label: 'Vidro', sub: 'Painéis de vidro sobre a paisagem.' },
]

interface SessionValue {
  profile: Profile | null
  books: Book[]
  book: Book | null
  setBookId: (id: string) => void
  theme: Theme
  toggleTheme: () => void
  setTheme: (t: Theme) => void
  changePassword: (oldPw: string, newPw: string) => Promise<boolean>
  updateProfile: (patch: Partial<Profile>) => Promise<void>
  locked: boolean
  lock: () => void
  unlock: (password: string) => Promise<boolean>
  signIn: (profileId: string, password: string) => Promise<boolean>
  signInByEmail: (email: string, password: string) => Promise<boolean>
  createProfile: (p: { name: string; password: string; email?: string; mode: Profile['mode'] }) => Promise<Profile>
  /** Entra no perfil de exemplo (só na prévia). */
  openExample: () => Promise<void>
  signOut: () => void
  activeChapterId: string | null
  setActiveChapterId: (id: string | null) => void
}

const Ctx = createContext<SessionValue | null>(null)
const SESSION_KEY = 'cds:session'
const THEME_KEY = 'cds:theme'

function safeGet(store: Storage | undefined, k: string) {
  try { return store?.getItem(k) ?? null } catch { return null }
}
function safeSet(store: Storage | undefined, k: string, v: string | null) {
  try { if (v === null) store?.removeItem(k); else store?.setItem(k, v) } catch { /* armazenamento indisponível */ }
}

/** Primeira abertura: cria um livro inicial para a autora não começar numa tela vazia. */
async function seedFirstBook(ownerId: string, authorName: string) {
  const book = await repos.books.create(ownerId, {
    title: 'O Destino dos 7', subtitle: 'Livro I', author: authorName, genre: 'Fantasia medieval',
    synopsis: '', coverColor: '#5a1a1f', accentColor: '#d4af5f', wordGoal: 90000, dailyGoal: 800,
  })
  await repos.chapters.create(ownerId, { bookId: book.id, title: 'Capítulo 1', order: 1, content: '', wordCount: 0 })
  const a = await repos.characters.create(ownerId, { bookId: book.id, name: 'Elyra', role: 'Protagonista', color: '#9b1c24', gx: 0.35, gy: 0.45 })
  const b = await repos.characters.create(ownerId, { bookId: book.id, name: 'Kairós', role: '', color: '#b08a3e', gx: 0.65, gy: 0.55 })
  await repos.relations.create(ownerId, { bookId: book.id, fromId: a.id, toId: b.id, kind: 'Ligação', note: '' })
  const cols = ['ideias', 'planejadas']
  await repos.scenes.create(ownerId, { bookId: book.id, title: 'Cena de abertura', summary: 'Como o leitor conhece Elyra?', column: cols[0], order: 0, x: 60, y: 60, color: '#e9d8b4' })
  return book
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [profileId, setProfileId] = useState<string | null>(() => safeGet(globalThis.sessionStorage, SESSION_KEY))
  const [bookId, setBookIdState] = useState<string | null>(null)
  const [theme, setTheme] = useState<Theme>(() => {
    const t = safeGet(globalThis.localStorage, THEME_KEY)
    return t === 'claro' || t === 'glass' ? t : 'escuro'
  })
  const [locked, setLocked] = useState(false)
  const [activeChapterId, setActiveChapterId] = useState<string | null>(null)

  const profile = useLiveQuery(() => (profileId ? db.profiles.get(profileId) : undefined), [profileId]) ?? null
  const books = useLiveQuery(
    async () => (profileId ? (await repos.books.listByOwner(profileId)).sort((a, b) => b.updatedAt - a.updatedAt) : []),
    [profileId],
  ) ?? []

  useEffect(() => {
    document.documentElement.dataset.tema = theme
    safeSet(globalThis.localStorage, THEME_KEY, theme)
  }, [theme])

  useEffect(() => {
    if (!profileId) return
    const saved = safeGet(globalThis.localStorage, `cds:book:${profileId}`)
    if (saved && books.some((b) => b.id === saved)) setBookIdState(saved)
    else if (books.length && !books.some((b) => b.id === bookId)) setBookIdState(books[0].id)
  }, [profileId, books, bookId])

  // sessão do livro de exemplo que ficou aberta desde uma prévia anterior também recebe as novidades
  useEffect(() => { if (TEM_EXEMPLO && profileId === EXEMPLO_ID) prepararExemplo().catch(() => {}) }, [profileId])

  const setBookId = useCallback((id: string) => {
    setBookIdState(id)
    if (profileId) safeSet(globalThis.localStorage, `cds:book:${profileId}`, id)
  }, [profileId])

  const startSession = useCallback(async (p: Profile) => {
    await db.profiles.update(p.id, { lastLoginAt: Date.now() })
    safeSet(globalThis.sessionStorage, SESSION_KEY, p.id)
    setProfileId(p.id)
    setLocked(false)
  }, [])

  const signIn = useCallback(async (id: string, password: string) => {
    const p = await db.profiles.get(id)
    if (!p || !(await verifyPassword(password, p.passHash, p.salt, p.iterations))) return false
    await startSession(p)
    return true
  }, [startSession])

  const signInByEmail = useCallback(async (email: string, password: string) => {
    const p = await db.profiles.where('email').equals(email.trim().toLowerCase()).first()
    if (!p) return false
    return signIn(p.id, password)
  }, [signIn])

  const createProfile = useCallback(async ({ name, password, email, mode }: { name: string; password: string; email?: string; mode: Profile['mode'] }) => {
    const h = await hashPassword(password)
    const p: Profile = {
      id: uid(), name: name.trim() || 'Autora', email: email?.trim().toLowerCase() || undefined, mode,
      passHash: h.hash, salt: h.salt, iterations: h.iterations, createdAt: Date.now(),
    }
    await db.profiles.add(p)
    await seedFirstBook(p.id, p.name)
    await startSession(p)
    return p
  }, [startSession])

  const openExample = useCallback(async () => startSession(await prepararExemplo()), [startSession])

  const unlock = useCallback(async (password: string) => {
    if (!profile) return false
    const ok = await verifyPassword(password, profile.passHash, profile.salt, profile.iterations)
    if (ok) setLocked(false)
    return ok
  }, [profile])

  const signOut = useCallback(() => {
    safeSet(globalThis.sessionStorage, SESSION_KEY, null)
    setProfileId(null)
    setBookIdState(null)
    setLocked(false)
  }, [])

  const changePassword = useCallback(async (oldPw: string, newPw: string) => {
    if (!profile || !(await verifyPassword(oldPw, profile.passHash, profile.salt, profile.iterations))) return false
    const h = await hashPassword(newPw)
    await db.profiles.update(profile.id, { passHash: h.hash, salt: h.salt, iterations: h.iterations })
    return true
  }, [profile])

  const updateProfile = useCallback(async (patch: Partial<Profile>) => {
    if (!profile) return
    const { id: _id, passHash: _h, salt: _s, iterations: _i, ...safe } = patch
    await db.profiles.update(profile.id, safe)
  }, [profile])

  const book = books.find((b) => b.id === bookId) ?? books[0] ?? null

  const value = useMemo<SessionValue>(() => ({
    profile, books, book, setBookId, theme,
    toggleTheme: () => setTheme((t) => (t === 'escuro' ? 'claro' : t === 'claro' ? 'glass' : 'escuro')),
    setTheme, changePassword, updateProfile,
    locked, lock: () => setLocked(true), unlock, signIn, signInByEmail, createProfile, openExample, signOut,
    activeChapterId, setActiveChapterId,
  }), [profile, books, book, setBookId, theme, locked, unlock, signIn, signInByEmail, createProfile, openExample, signOut, activeChapterId, changePassword, updateProfile])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useSession() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useSession fora do SessionProvider')
  return v
}

/** Para módulos que só existem com perfil e livro ativos. */
export function useWorkspace() {
  const s = useSession()
  if (!s.profile) throw new Error('Sem perfil ativo')
  return { ...s, profile: s.profile, ownerId: s.profile.id }
}
