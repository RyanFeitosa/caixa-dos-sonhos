import { db, type Activity, type Profile } from './db'
import { importBackup } from './backup'
import { setSetting } from './repository'
import { hashPassword } from './vault'

/**
 * Livro de exemplo: um perfil pronto, com todas as ferramentas preenchidas, para conhecer a Caixa em uso.
 * Só existe na prévia online e no modo de desenvolvimento; o app instalado não leva esses dados.
 * O arquivo é gerado por exemplo/gerar.mjs.
 */
export const TEM_EXEMPLO = import.meta.env.DEV || import.meta.env.MODE === 'artifact'
export const EXEMPLO_ID = 'exemplo'
/** Senha do perfil de exemplo, mostrada na tela de quem o abre. Não protege nada de ninguém. */
export const EXEMPLO_SENHA = 'exemplo123'

const DIA = 86_400_000

/** Garante que o perfil de exemplo existe neste aparelho. Quem já mexeu nele encontra tudo como deixou. */
export async function prepararExemplo(): Promise<Profile> {
  const pronto = await db.profiles.get(EXEMPLO_ID)
  if (pronto) return pronto
  const r = await fetch('./exemplo/dados.json')
  if (!r.ok) throw new Error('Não deu para abrir o livro de exemplo. Tente de novo.')
  const d = await r.json()

  // as datas andam junto com o calendário: quem abre hoje vê "editado hoje"
  const passo = Math.floor((Date.now() - Date.parse(d.exportedAt)) / DIA) * DIA
  for (const linhas of Object.values(d.tables) as Record<string, number>[][]) for (const l of linhas) { l.createdAt += passo; l.updatedAt += passo }
  for (const s of d.stats) { const [y, m, dia] = s.date.split('-').map(Number); const n = new Date(y, m - 1, dia + passo / DIA); s.date = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}` }

  await importBackup(EXEMPLO_ID, new File([JSON.stringify(d)], 'exemplo.json'))
  if (!(await db.activity.where('ownerId').equals(EXEMPLO_ID).count())) {
    await db.activity.bulkAdd((d.atividade as Activity[]).map((a) => ({ ...a, at: a.at + passo })))
  }
  for (const [k, v] of Object.entries(d.ajustes)) await setSetting(EXEMPLO_ID, k, v)
  try { localStorage.setItem(`cds:book:${EXEMPLO_ID}`, d.livro) } catch { /* sem armazenamento */ }

  // o perfil entra por último: se algo falhar no meio, a próxima tentativa recomeça
  const h = await hashPassword(EXEMPLO_SENHA)
  const p: Profile = { id: EXEMPLO_ID, mode: 'local', passHash: h.hash, salt: h.salt, iterations: h.iterations, createdAt: Date.now() - 24 * DIA, ...d.perfil }
  await db.profiles.put(p)
  return p
}
