import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { instalar } from './dependencias.mjs'

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..')

// Simula o npm: `respostas` diz, a cada tentativa, o que o npm devolve e o que fica quebrado.
const simular = (respostas) => {
  process.chdir(mkdtempSync(join(tmpdir(), 'caixa-')))
  mkdirSync('node_modules')
  writeFileSync('node_modules/velho', '')
  writeFileSync('package-lock.json', 'original')
  const vistos = []
  const resultado = instalar({
    avisar: () => {},
    npmInstall: () => {
      vistos.push({ velho: existsSync('node_modules/velho'), lock: existsSync('package-lock.json') })
      if (!existsSync('package-lock.json')) writeFileSync('package-lock.json', 'novo')
      return respostas[vistos.length - 1].npm ?? true
    },
    conferir: () => respostas[vistos.length - 1].quebrados ?? [],
  })
  return { resultado, vistos, lock: readFileSync('package-lock.json', 'utf8'), sobrou: existsSync('package-lock.json.antigo') }
}
const ruim = { quebrados: ['rolldown'] }

test('instalação boa: uma tentativa, nada é apagado', () => {
  const r = simular([{}])
  assert.equal(r.resultado.ok, true)
  assert.deepEqual(r.vistos, [{ velho: true, lock: true }])
})

test('parte nativa faltando: apaga node_modules e reinstala, mantendo o lock', () => {
  const r = simular([ruim, {}])
  assert.equal(r.resultado.ok, true)
  assert.deepEqual(r.vistos[1], { velho: false, lock: true })
  assert.equal(r.lock, 'original')
})

test('ainda faltando: última tentativa sem o lock', () => {
  const r = simular([ruim, ruim, {}])
  assert.equal(r.resultado.ok, true)
  assert.deepEqual(r.vistos[2], { velho: false, lock: false })
  assert.equal(r.lock, 'novo')
  assert.equal(r.sobrou, false)
})

test('nada resolve: diz o que falta e devolve o lock original', () => {
  const r = simular([ruim, ruim, ruim])
  assert.deepEqual(r.resultado, { ok: false, quebrados: ['rolldown'] })
  assert.equal(r.lock, 'original')
  assert.equal(r.sobrou, false)
})

test('npm falha (sem internet): não mexe no lock', () => {
  const r = simular([{ npm: false }, { npm: false }])
  assert.equal(r.resultado.ok, false)
  assert.equal(r.vistos.length, 2)
  assert.equal(r.lock, 'original')
})

test('o package-lock.json lista as partes nativas de Windows, Mac e Linux', () => {
  const { packages } = JSON.parse(readFileSync(join(raiz, 'package-lock.json'), 'utf8'))
  const nomes = ['rolldown', 'rollup', 'lightningcss', 'typescript']
  for (const nome of nomes) {
    const opcionais = Object.keys(packages[`node_modules/${nome}`].optionalDependencies)
    for (const dep of opcionais) assert.ok(packages[`node_modules/${dep}`], `${dep} não está no lock`)
    for (const alvo of ['win32-x64', 'win32-arm64', 'darwin-arm64', 'darwin-x64', 'linux-x64']) {
      assert.ok(opcionais.some((d) => d.includes(alvo)), `${nome} sem ${alvo}`)
    }
  }
})

test('o Git não leva node_modules', { skip: !existsSync(join(raiz, '.git')) }, () => {
  const arquivos = execFileSync('git', ['ls-files'], { cwd: raiz, encoding: 'utf8' }).split('\n')
  assert.deepEqual(arquivos.filter((f) => /(^|\/)node_modules\//.test(f)), [])
})
