// Abre o app no computador: instala dependências e monta o app só quando precisa.
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync, statSync, readdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { instalar, nativosQuebrados } from './dependencias.mjs'

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(raiz)
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'
const run = (args) => spawnSync(npm, args, { stdio: 'inherit', shell: process.platform === 'win32' }).status === 0

const hashDe = (arquivos) => {
  const h = createHash('sha256')
  for (const f of arquivos) if (existsSync(f)) h.update(f).update(readFileSync(f))
  return h.digest('hex')
}
const lerMarca = (f) => (existsSync(f) ? readFileSync(f, 'utf8').trim() : '')

// 1) Dependências: quando node_modules não existe, package.json/lock mudaram ou alguma parte nativa não abre.
const marcaDeps = join('node_modules', '.caixa-deps')
const hashDeps = () => hashDe(['package.json', 'package-lock.json', process.version])
const emDia = existsSync('node_modules') && lerMarca(marcaDeps) === hashDeps()
const quebradosAntes = emDia ? nativosQuebrados() : []
if (!emDia || quebradosAntes.length) {
  console.log(emDia
    ? `\n  Faltam partes da instalação (${quebradosAntes.join(', ')}). Consertando sozinho...\n`
    : '\n  Instalando as dependências (só na primeira vez ou quando o app for atualizado)...\n')
  // --include: instala tudo mesmo se o npm do computador estiver configurado para pular partes.
  const npmInstall = () => run(['install', '--no-audit', '--no-fund', '--include=optional', '--include=dev'])
  let resultado
  try {
    resultado = instalar({ npmInstall })
  } catch (erro) {
    console.error(`\n  Não consegui trocar os arquivos da instalação (${erro.code ?? erro.message}).`)
    console.error('  Feche outras janelas da Caixa dos Sonhos e editores abertos nesta pasta e tente de novo.')
    process.exit(1)
  }
  if (!resultado.ok) {
    console.error('\n  Falha ao instalar as dependências.')
    if (resultado.quebrados.length) console.error(`  Não abriram: ${resultado.quebrados.join(', ')} (${process.platform} ${process.arch}, Node ${process.version}).`)
    console.error('  Confira a internet e se o antivírus não bloqueou arquivos desta pasta, e abra de novo.')
    process.exit(1)
  }
  writeFileSync(marcaDeps, hashDeps())
} else {
  console.log('  Dependências já instaladas.')
}

// 2) Build: só quando o código mudou desde a última montagem.
const fontes = []
const varrer = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); e.isDirectory() ? varrer(p) : fontes.push(p) } }
for (const d of ['src', 'public']) if (existsSync(d)) varrer(d)
fontes.sort()
const codigo = createHash('sha256')
for (const f of [...fontes, 'index.html', 'vite.config.ts', 'package.json', 'package-lock.json', 'tsconfig.app.json']) {
  if (existsSync(f)) codigo.update(f).update(String(statSync(f).size)).update(readFileSync(f))
}
const buildAgora = codigo.digest('hex')
const marcaBuild = join('dist', '.caixa-build')
if (!existsSync(join('dist', 'index.html')) || lerMarca(marcaBuild) !== buildAgora) {
  console.log('  Preparando o app (só quando algo mudou)...\n')
  if (!run(['run', 'build'])) { console.error('\n  Falha ao montar o app.'); process.exit(1) }
  writeFileSync(marcaBuild, buildAgora)
} else {
  console.log('  App já preparado.')
}

console.log('\n  Pronto! O app abre em http://localhost:4173')
console.log('  Deixe esta janela aberta enquanto usa. Para fechar, feche a janela (ou Ctrl+C).\n')
run(['run', 'local'])
