import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react'
import { MotionConfig } from 'framer-motion'
import { db } from './db'
import { setEffects } from './perf'
import { cenaDe, type CenaId } from './cenas'

/**
 * Preferências do aparelho (aparência e comportamento). Ficam no localStorage para valerem
 * desde a primeira pintura, inclusive na landing. Dados da autora ficam no perfil (IndexedDB).
 */
/** 'cenario' = a cor acompanha o cenário de fundo. */
export type Accent = 'cenario' | 'ouro' | 'carmesim' | 'esmeralda' | 'safira' | 'ametista' | 'rosa'
export type Fundo = CenaId | 'crepusculo' | 'liso' | 'minha'

export interface Prefs {
  accent: Accent
  fundo: Fundo
  /** Força do vidro fosco no tema Glass. */
  vidro: 'sem' | 'leve' | 'medio' | 'forte'
  /** Desfoque da própria pintura de fundo. */
  cenarioBlur: 'sem' | 'leve' | 'forte'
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
  /** Versão das preferências, para ajustar padrões antigos uma única vez. */
  v: number
}

export const DEFAULT_PREFS: Prefs = {
  accent: 'cenario', fundo: 'paisagem', vidro: 'medio', cenarioBlur: 'sem', fundoVisivel: 70, efeitos: 'auto', idleLock: 15,
  autoFormat: true, revisaoAoVivo: true, focoBlur: 'forte', inicio: 'biblioteca', confirmarExcluir: true, v: 2,
}

const KEY = 'cds:prefs'
const BG_KEY = 'global:fundo'

function load(): Prefs {
  try {
    const salvo = JSON.parse(localStorage.getItem(KEY) || '{}') as Partial<Prefs>
    // Quem nunca mexeu na aparência ganha os padrões novos; escolhas feitas à mão ficam como estão.
    if ((salvo.v ?? 1) < 2) {
      if (salvo.accent === 'ouro') delete salvo.accent
      if (salvo.fundoVisivel === 45) delete salvo.fundoVisivel
      delete salvo.v
    }
    return { ...DEFAULT_PREFS, ...salvo }
  } catch { return DEFAULT_PREFS }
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

  // layout effect: as cores mudam no mesmo quadro que o fundo
  useLayoutEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(prefs)) } catch { /* sem armazenamento */ }
    const el = document.documentElement
    el.dataset.accent = prefs.accent
    el.dataset.fundo = prefs.fundo
    el.dataset.vidro = prefs.vidro
    el.dataset.cenarioBlur = prefs.cenarioBlur
    const cena = cenaDe(prefs.fundo)
    if (cena && cena.id !== 'paisagem') {
      el.dataset.cena = cena.id
      el.style.setProperty('--cena-cor', cena.cor)
      el.style.setProperty('--cena-cor-clara', cena.corClara)
      el.style.setProperty('--cena-tinta', cena.tinta)
    } else delete el.dataset.cena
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
