/**
 * Detecta aparelhos modestos (poucos núcleos/memória) ou pedido do sistema por menos movimento.
 * Nesses casos o app desliga o parallax e o vidro fosco, que custam GPU.
 * A autora pode forçar nas Configurações: efeitos "leves" ou "completos".
 */
let cached: boolean | null = null
let forced: 'auto' | 'leve' | 'completo' = 'auto'

function detect(): boolean {
  const nav = navigator as Navigator & { deviceMemory?: number }
  const cores = nav.hardwareConcurrency ?? 8
  const mem = nav.deviceMemory ?? 8
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  return reduce || cores <= 4 || mem <= 4
}

export function lowPower(): boolean {
  if (forced === 'leve') return true
  if (forced === 'completo') return false
  if (cached === null) cached = detect()
  return cached
}

/** Aparelho modesto pela detecção automática (para mostrar nas Configurações). */
export const detectedLowPower = () => (cached === null ? (cached = detect()) : cached)

export function setEffects(mode: 'auto' | 'leve' | 'completo') {
  forced = mode
  applyPerfClass()
}

/** Marca o <html> para o CSS trocar vidro fosco por fundo sólido em aparelhos modestos. */
export function applyPerfClass() {
  document.documentElement.classList.toggle('leve', lowPower())
}
