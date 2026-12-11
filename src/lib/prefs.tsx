import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { MotionConfig } from 'framer-motion'
import { db } from './db'
import { setEffects } from './perf'

/**
 * Preferências do aparelho (aparência e comportamento). Ficam no localStorage para valerem
 * desde a primeira pintura, inclusive na landing. Dados da autora ficam no perfil (IndexedDB).
 */
export type Accent = 'ouro' | 'carmesim' | 'esmeralda' | 'safira' | 'ametista' | 'rosa'
export type Fundo = 'paisagem' | 'crepusculo' | 'liso' | 'minha'

export interface Prefs {
  accent: Accent
  fundo: Fundo
  /** Força do vidro fosco no tema Glass. */
  vidro: 'leve' | 'medio' | 'forte'
  /** Quanto o fundo aparece por trás do app (0 = escondido, 100 = bem visível). */
  fundoVisivel: number
  efeitos: 'auto' | 'leve' | 'completo'
  /** Minutos sem mexer até a Caixa trancar sozinha (0 = nunca). */
  idleLock: number
  /** "- " vira travessão, "***" vira quebra de cena etc. */
  autoFormat: boolean
  /** Revisão (repetições, contradições) marcando o texto enquanto escreve. */
  revisaoAoVivo: boolean
  /** Intensidade do desfoque ao redor no modo foco. */
  focoBlur: 'leve' | 'forte'
  /** Ao abrir o app logado, qual módulo aparece primeiro. */
  inicio: 'biblioteca' | 'manuscrito'
  confirmarExcluir: boolean
}

export const DEFAULT_PREFS: Prefs = {
  accent: 'ouro', fundo: 'paisagem', vidro: 'medio', fundoVisivel: 45, efeitos: 'auto', idleLock: 15,
  autoFormat: true, revisaoAoVivo: true, focoBlur: 'forte', inicio: 'biblioteca', confirmarExcluir: true,
}

const KEY = 'cds:prefs'
const BG_KEY = 'global:fundo'

function load(): Prefs {
  try { return { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(KEY) || '{}') } } catch { return DEFAULT_PREFS }
}

interface PrefsValue {
  prefs: Prefs
  set: <K extends keyof Prefs>(k: K, v: Prefs[K]) => void
  reset: () => void
  /** Imagem de fundo escolhida pela autora (data URL), quando fundo = 'minha'. */
  customBg: string | null
  setCustomBg: (dataUrl: string | null) => Promise<void>
}

const Ctx = createContext<PrefsValue | null>(null)

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Prefs>(load)
  const [customBg, setBg] = useState<string | null>(null)

  useEffect(() => { void db.settings.get(BG_KEY).then((r) => setBg((r?.value as string) ?? null)) }, [])

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(prefs)) } catch { /* sem armazenamento */ }
    const el = document.documentElement
    el.dataset.accent = prefs.accent
    el.dataset.fundo = prefs.fundo
    el.dataset.vidro = prefs.vidro
    el.style.setProperty('--fundo-visivel', String(prefs.fundoVisivel / 100))
    setEffects(prefs.efeitos)
  }, [prefs])

  const set = useCallback(<K extends keyof Prefs>(k: K, v: Prefs[K]) => setPrefs((p) => ({ ...p, [k]: v })), [])
  const reset = useCallback(() => setPrefs(DEFAULT_PREFS), [])
  const setCustomBg = useCallback(async (url: string | null) => {
    if (url) await db.settings.put({ key: BG_KEY, value: url })
    else await db.settings.delete(BG_KEY)
    setBg(url)
  }, [])

  const value = useMemo(() => ({ prefs, set, reset, customBg, setCustomBg }), [prefs, set, reset, customBg, setCustomBg])
  return (
    <Ctx.Provider value={value}>
      <MotionConfig reducedMotion={prefs.efeitos === 'leve' ? 'always' : prefs.efeitos === 'completo' ? 'never' : 'user'}>{children}</MotionConfig>
    </Ctx.Provider>
  )
}

export function usePrefs() {
  const v = useContext(Ctx)
  if (!v) throw new Error('usePrefs fora do PrefsProvider')
  return v
}
