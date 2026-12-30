// Gera exemplo/dados.json (o livro de exemplo da prévia online). Uso: node exemplo/gerar.mjs
// Precisa de playwright e ffmpeg na máquina; o app em si não depende de nenhum dos dois.
import { spawnSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { createServer } from 'vite'

const { chromium } = createRequire(import.meta.url)('playwright')

/** Trilha simples sintetizada aqui mesmo: acordes lentos e um sussurro de fogo ou de água. */
function trilha(acordes, seg, sopro) {
  const sr = 32000, n = sr * seg * acordes.length, pcm = Buffer.alloc(n * 2)
  let ruido = 0, s = 7
  for (let i = 0; i < n; i++) {
    const t = i / sr, k = Math.floor(t / seg), u = (t % seg) / seg, env = Math.sin(Math.PI * u) ** 0.7
    let v = 0
    for (const f of acordes[k]) v += (Math.sin(2 * Math.PI * f * t) + 0.35 * Math.sin(4.004 * Math.PI * f * t) + 0.12 * Math.sin(6.01 * Math.PI * f * t)) / acordes[k].length
    s = (s * 1103515245 + 12345) & 0x7fffffff
    ruido += (s / 0x3fffffff - 1 - ruido) * sopro
    pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v * env * 0.32 + ruido * 0.25 * (0.6 + 0.4 * Math.sin(t * 0.8)))) * 30000), i * 2)
  }
  const r = spawnSync('ffmpeg', ['-f', 's16le', '-ar', String(sr), '-ac', '1', '-i', '-', '-b:a', '48k', '-f', 'mp3', '-'], { input: pcm, maxBuffer: 1e8 })
  if (r.status) throw new Error(String(r.stderr))
  return r.stdout.toString('base64')
}
const sons = [
  { nome: 'A torre de Ventoalto', cap: 'cap1', b64: trilha([[146.8, 220, 293.7], [130.8, 196, 311.1], [116.5, 174.6, 293.7], [110, 164.8, 277.2]], 7, 0.04) },
  { nome: 'Subindo o Rio Lume', cap: 'cap2', b64: trilha([[196, 246.9, 293.7], [164.8, 246.9, 329.6], [130.8, 196, 329.6], [146.8, 220, 370]], 7, 0.12) },
]
const servidor = await createServer({ server: { port: 5199 }, logLevel: 'error' })
await servidor.listen()
const nav = await chromium.launch()
try {
  const p = await nav.newPage()
  p.on('pageerror', (e) => console.error(e))
  await p.goto('http://localhost:5199/')
  await p.waitForTimeout(4000) // o Vite pode recarregar a página ao preparar as dependências
  const json = await p.evaluate(async (s) => (await import('/exemplo/conteudo.ts')).montar(s), sons)
  writeFileSync(new URL('dados.json', import.meta.url), json)
  console.log('exemplo/dados.json', Math.round(json.length / 1024), 'KB')
} finally { await nav.close(); await servidor.close() }
