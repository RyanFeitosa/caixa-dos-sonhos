import { db, type Change } from './db'

/**
 * Camada de sincronização (preparada para a nuvem).
 *
 * O banco local é a fonte da verdade. Cada escrita gera uma entrada na outbox `changes`.
 * Quando houver backend, basta implementar um `RemoteAdapter` (Supabase, Firebase, API própria,
 * Google Drive criptografado…) e registrar com `syncEngine.setAdapter()`. Nenhuma tabela local muda.
 */
export interface RemoteRecord {
  table: string
  id: string
  updatedAt: number
  deletedAt?: number | null
  data: unknown
}

export interface RemoteAdapter {
  readonly name: string
  push(ownerId: string, records: RemoteRecord[]): Promise<void>
  pull(ownerId: string, since: number): Promise<RemoteRecord[]>
}

/** Adaptador padrão: nenhum servidor. Mantém tudo local. */
export const localOnlyAdapter: RemoteAdapter = {
  name: 'local',
  async push() {},
  async pull() { return [] },
}

export type SyncStatus = { state: 'offline' | 'idle' | 'syncing' | 'error'; pending: number; lastSync?: number; message?: string }

class SyncEngine {
  private adapter: RemoteAdapter = localOnlyAdapter
  setAdapter(a: RemoteAdapter) { this.adapter = a }
  get remoteName() { return this.adapter.name }

  async pending(ownerId: string): Promise<number> {
    return db.changes.where('[ownerId+synced]').equals([ownerId, 0]).count()
  }

  /** Envia a outbox e aplica alterações remotas (last-write-wins por `updatedAt`). */
  async run(ownerId: string): Promise<SyncStatus> {
    if (this.adapter === localOnlyAdapter) {
      return { state: 'offline', pending: await this.pending(ownerId), message: 'Modo local: os dados ficam só neste aparelho.' }
    }
    const pending = await db.changes.where('[ownerId+synced]').equals([ownerId, 0]).toArray()
    const latest = new Map<string, Change>()
    for (const c of pending) latest.set(`${c.table}:${c.recordId}`, c)
    const records: RemoteRecord[] = []
    for (const c of latest.values()) {
      const table = db.table(c.table)
      const data = await table.get(c.recordId)
      if (data) records.push({ table: c.table, id: c.recordId, updatedAt: data.updatedAt, deletedAt: data.deletedAt, data })
    }
    await this.adapter.push(ownerId, records)
    await db.changes.bulkUpdate(pending.map((c) => ({ key: c.seq!, changes: { synced: 1 as const } })))

    const lastKey = `${ownerId}:lastPull`
    const since = ((await db.settings.get(lastKey))?.value as number) ?? 0
    const incoming = await this.adapter.pull(ownerId, since)
    for (const r of incoming) {
      const table = db.table(r.table)
      const cur = await table.get(r.id)
      if (!cur || cur.updatedAt < r.updatedAt) await table.put(r.data)
    }
    await db.settings.put({ key: lastKey, value: Date.now() })
    return { state: 'idle', pending: 0, lastSync: Date.now() }
  }
}

export const syncEngine = new SyncEngine()
