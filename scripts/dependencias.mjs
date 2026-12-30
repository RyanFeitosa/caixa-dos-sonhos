// Instala as dependências e confere se as partes nativas (feitas para cada sistema) abrem de verdade.
// Por que conferir: quando o download de uma parte nativa falha, o npm só a ignora e termina "com sucesso".
// O erro aparece depois, na hora de montar o app ("Cannot find native binding").
import { existsSync, renameSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'

// O que a montagem usa e que tem parte nativa. Cada item é aberto num processo separado.
const NATIVOS = {
  rolldown: ['--input-type=module', '-e', 'await import("rolldown")'],
  rollup: ['--input-type=module', '-e', 'await import("rollup")'],
  lightningcss: ['--input-type=module', '-e', 'await import("lightningcss")'],
  typescript: [join('node_modules', 'typescript', 'bin', 'tsc'), '--version'],
}

/** Nomes das ferramentas que não abrem neste computador (lista vazia = tudo certo). */
export const nativosQuebrados = (pasta = process.cwd()) =>
  Object.entries(NATIVOS)
    .filter(([, args]) => spawnSync(process.execPath, args, { cwd: pasta, stdio: 'ignore' }).status !== 0)
    .map(([nome]) => nome)

/**
 * Instala e só aceita o resultado se as partes nativas abrirem. Tenta, nesta ordem:
 * instalar por cima, instalar do zero e, por último, instalar do zero sem o package-lock.json.
 * Devolve { ok, quebrados }.
 */
export function instalar({ npmInstall, conferir = nativosQuebrados, avisar = console.log }) {
  const lock = 'package-lock.json'
  const lockGuardado = 'package-lock.json.antigo'
  const apagarModulos = () => rmSync('node_modules', { recursive: true, force: true, maxRetries: 5, retryDelay: 300 })
  let quebrados = []
  const tentar = () => {
    if (!npmInstall()) return false
    quebrados = conferir()
    return quebrados.length === 0
  }

  if (tentar()) return { ok: true, quebrados }

  avisar('\n  A instalação ficou incompleta. Reinstalando do zero (pode levar alguns minutos)...\n')
  apagarModulos()
  if (tentar()) return { ok: true, quebrados }

  // Sem partes quebradas, quem falhou foi o próprio npm (sem internet, por exemplo): o lock não tem culpa.
  if (!quebrados.length || !existsSync(lock)) return { ok: false, quebrados }

  avisar('\n  Ainda incompleta. Última tentativa, sem o package-lock.json...\n')
  apagarModulos()
  renameSync(lock, lockGuardado)
  let ok = false
  try {
    ok = tentar()
  } finally {
    if (ok) rmSync(lockGuardado, { force: true })
    else renameSync(lockGuardado, lock)
  }
  return { ok, quebrados }
}
