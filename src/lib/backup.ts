import { db, type SyncedTable } from './db'

/**
 * Backup completo do perfil em um único arquivo .json (livros, capítulos, fichas, mapas, músicas…).
 * A chave da IA nunca entra no backup. Áudios vão embutidos (base64) para o arquivo ser autossuficiente.
 */
const TABLES: SyncedTable[] = ['books', 'chapters', 'characters', 'relations', 'places', 'timeline', 'maps', 'rules', 'scenes', 'arcs', 'tracks', 'boards', 'languages', 'covers', 'entries', 'timelines', 'trees', 'whiteboards', 'plots']

interface BackupFile {
  app: 'caixa-dos-sonhos'
  version: 1
  exportedAt: string
  author: string
  tables: Partial<Record<SyncedTable, Record<string, unknown>[]>>
  stats: unknown[]
}

const blobToDataUrl = (b: Blob) => new Promise<string>((res, rej) => {
  const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(b)
})
// sem fetch: a prévia online bloqueia endereços data:
const dataUrlToBlob = (u: string) => {
  const [cab, b64] = u.split(',')
  return new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: cab.match(/^data:([^;]*)/)?.[1] })
}

export async function exportBackup(ownerId: string, author: string): Promise<Blob> {
  const out: BackupFile = { app: 'caixa-dos-sonhos', version: 1, exportedAt: new Date().toISOString(), author, tables: {}, stats: [] }
  for (const t of TABLES) {
    const rows = await db.table(t).where('ownerId').equals(ownerId).toArray()
    out.tables[t] = await Promise.all(rows.map(async (r) => {
      if (t === 'tracks' && r.blob instanceof Blob) return { ...r, blob: undefined, blobData: await blobToDataUrl(r.blob) }
      return r
    }))
  }
  out.stats = (await db.stats.toArray()).filter((s) => s.ownerId === ownerId)
  return new Blob([JSON.stringify(out)], { type: 'application/json' })
}

/** Junta o backup ao perfil atual. Registros iguais ficam com a versão mais recente. Devolve quantos entraram. */
export async function importBackup(ownerId: string, file: File): Promise<number> {
  const data = JSON.parse(await file.text()) as BackupFile
  if (data?.app !== 'caixa-dos-sonhos' || !data.tables) throw new Error('Este arquivo não é um backup da Caixa dos Sonhos.')
  let n = 0
  for (const t of TABLES) {
    const rows = data.tables[t] ?? []
    for (const raw of rows) {
      const row: Record<string, unknown> = { ...raw, ownerId }
      if (t === 'tracks' && typeof row.blobData === 'string') { row.blob = dataUrlToBlob(row.blobData); delete row.blobData }
      const cur = await db.table(t).get(row.id as string)
      if (cur && (cur.updatedAt ?? 0) > ((row.updatedAt as number) ?? 0)) continue
      await db.table(t).put(row)
      n++
    }
  }
  for (const s of (data.stats ?? []) as { id: string; bookId: string; date: string; words: number }[]) {
    const id = `${ownerId}:${s.bookId}:${s.date}`
    if (!(await db.stats.get(id))) await db.stats.put({ id, ownerId, bookId: s.bookId, date: s.date, words: s.words })
  }
  return n
}

export async function storageInfo(): Promise<{ usage: number; quota: number; persisted: boolean }> {
  const est = (await navigator.storage?.estimate?.()) ?? {}
  const persisted = (await navigator.storage?.persisted?.()) ?? false
  return { usage: est.usage ?? 0, quota: est.quota ?? 0, persisted }
}

export const fmtBytes = (b: number) => (b < 1024 ** 2 ? `${(b / 1024).toFixed(0)} KB` : b < 1024 ** 3 ? `${(b / 1024 ** 2).toFixed(1)} MB` : `${(b / 1024 ** 3).toFixed(2)} GB`)
