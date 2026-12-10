/**
 * Detecta aparelhos modestos (poucos núcleos/memória) ou pedido do sistema por menos movimento.
 * Nesses casos o app desliga o parallax e o vidro fosco, que custam GPU.
 */
let cached: boolean | null = null
export function lowPower(): boolean {
  if (cached !== null) return cached
  const nav = navigator as Navigator & { deviceMemory?: number }
  const cores = nav.hardwareConcurrency ?? 8
  const mem = nav.deviceMemory ?? 8
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  cached = reduce || cores <= 4 || mem <= 4
  return cached
}

/** Marca o <html> para o CSS trocar vidro fosco por fundo sólido em aparelhos modestos. */
export function applyPerfClass() {
  document.documentElement.classList.toggle('leve', lowPower())
}
