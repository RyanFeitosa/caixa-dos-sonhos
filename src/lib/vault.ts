/**
 * Cofre: senha do perfil com PBKDF2-SHA256 (WebCrypto). A senha nunca é guardada,
 * só o hash com sal aleatório. A chave derivada também servirá para criptografar backups.
 */
const enc = new TextEncoder()
const toB64 = (buf: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(buf as ArrayBuffer)))
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

export const PBKDF2_ITERATIONS = 310_000

export async function hashPassword(password: string, saltB64?: string, iterations = PBKDF2_ITERATIONS) {
  const salt = saltB64 ? fromB64(saltB64) : crypto.getRandomValues(new Uint8Array(16))
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256)
  return { hash: toB64(bits), salt: toB64(salt), iterations }
}

export async function verifyPassword(password: string, hash: string, salt: string, iterations: number) {
  const r = await hashPassword(password, salt, iterations)
  // comparação em tempo constante
  if (r.hash.length !== hash.length) return false
  let diff = 0
  for (let i = 0; i < hash.length; i++) diff |= r.hash.charCodeAt(i) ^ hash.charCodeAt(i)
  return diff === 0
}

export function passwordStrength(pw: string): { score: 0 | 1 | 2 | 3; label: string } {
  let s = 0
  if (pw.length >= 8) s++
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++
  if (/\d/.test(pw) || /[^\w]/.test(pw)) s++
  if (pw.length < 6) s = 0
  return { score: s as 0 | 1 | 2 | 3, label: ['Muito curta', 'Fraca', 'Boa', 'Forte'][s] }
}
