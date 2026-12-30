import type { Table } from 'dexie'
import { db, uid, today, type Base, type SyncedTable, type Change, type Activity } from './db'
import type {
  Book, Chapter, Character, Relation, Place, TimelineEvent, WorldMap, WorldRule, Scene, Arc, Track, Board, Language, Cover, Entry, TimelineLine, ContentTree, Whiteboard, Plot,
} from './db'

/**
 * Padrão Repositório: toda escrita passa por aqui.
 * Cada operação grava o registro, enfileira a alteração na outbox (`changes`) para a
 * sincronização futura e registra uma linha legível no histórico (`activity`).
 */
type NewOf<T> = Omit<T, keyof Base>

const TABLE_LABEL: Record<SyncedTable, string> = {
  books: 'Livro', chapters: 'Capítulo', characters: 'Personagem', relations: 'Relação',
  places: 'Local', timeline: 'Acontecimento', timelines: 'Linha do tempo', maps: 'Mapa', rules: 'Regra do mundo',
  scenes: 'Cena do roteiro', arcs: 'Arco narrativo', tracks: 'Faixa', boards: 'Quadro de relações', languages: 'Língua', covers: 'Capa', entries: 'Ficha', trees: 'Árvore', whiteboards: 'Quadro branco', plots: 'Quadro de enredo',
}

function labelOf(rec: Record<string, unknown>): string {
  return String(rec.title ?? rec.name ?? rec.kind ?? '')
}

export function createRepo<T extends Base>(name: SyncedTable) {
  const table = (db as unknown as Record<string, Table<T, string>>)[name]

  async function log(ownerId: string, recordId: string, op: Change['op'], rec: Record<string, unknown>) {
    const at = Date.now()
    await db.changes.add({ ownerId, table: name, recordId, op, at, synced: 0 })
    // Evita inundar o histórico: atualizações seguidas do mesmo registro em < 2 min viram uma só linha.
    const label = `${TABLE_LABEL[name]}: ${labelOf(rec) || 'sem título'}`
    const last = await db.activity.where('ownerId').equals(ownerId).last()
    if (op === 'update' && last && last.label === label && last.op === 'update' && at - last.at < 120_000) {
      await db.activity.update(last.seq!, { at })
      return
    }
    const act: Activity = { ownerId, table: name, label, op, at, bookId: (rec.bookId as string) ?? (name === 'books' ? recordId : undefined) }
    await db.activity.add(act)
  }

  return {
    table,
    async create(ownerId: string, data: NewOf<T>): Promise<T> {
      const now = Date.now()
      const rec = { ...data, id: uid(), ownerId, createdAt: now, updatedAt: now, deletedAt: null } as unknown as T
      await db.transaction('rw', [table, db.changes, db.activity], async () => {
        await table.add(rec)
        await log(ownerId, rec.id, 'create', rec as unknown as Record<string, unknown>)
      })
      return rec
    },
    async update(id: string, patch: Partial<NewOf<T>>, opts: { silent?: boolean } = {}): Promise<void> {
      await db.transaction('rw', [table, db.changes, db.activity], async () => {
        const cur = await table.get(id)
        if (!cur) return
        const next = { ...cur, ...patch, updatedAt: Date.now() } as T
        await table.put(next)
        if (!opts.silent) await log(cur.ownerId, id, 'update', next as unknown as Record<string, unknown>)
        else await db.changes.add({ ownerId: cur.ownerId, table: name, recordId: id, op: 'update', at: Date.now(), synced: 0 })
      })
    },
    /** Exclusão lógica: o registro permanece para que a exclusão também possa ser sincronizada. */
    async remove(id: string): Promise<void> {
      await db.transaction('rw', [table, db.changes, db.activity], async () => {
        const cur = await table.get(id)
        if (!cur) return
        await table.put({ ...cur, deletedAt: Date.now(), updatedAt: Date.now() })
        await log(cur.ownerId, id, 'delete', cur as unknown as Record<string, unknown>)
      })
    },
    async listByBook(bookId: string): Promise<T[]> {
      const rows = await table.where('bookId').equals(bookId).toArray()
      return rows.filter((r) => !r.deletedAt)
    },
    async listByOwner(ownerId: string): Promise<T[]> {
      const rows = await table.where('ownerId').equals(ownerId).toArray()
      return rows.filter((r) => !r.deletedAt)
    },
  }
}


export const repos = {
  books: createRepo<Book>('books'),
  chapters: createRepo<Chapter>('chapters'),
  characters: createRepo<Character>('characters'),
  relations: createRepo<Relation>('relations'),
  places: createRepo<Place>('places'),
  timeline: createRepo<TimelineEvent>('timeline'),
  maps: createRepo<WorldMap>('maps'),
  rules: createRepo<WorldRule>('rules'),
  scenes: createRepo<Scene>('scenes'),
  arcs: createRepo<Arc>('arcs'),
  tracks: createRepo<Track>('tracks'),
  boards: createRepo<Board>('boards'),
  languages: createRepo<Language>('languages'),
  covers: createRepo<Cover>('covers'),
  entries: createRepo<Entry>('entries'),
  timelines: createRepo<TimelineLine>('timelines'),
  trees: createRepo<ContentTree>('trees'),
  whiteboards: createRepo<Whiteboard>('whiteboards'),
  plots: createRepo<Plot>('plots'),
}

/** Soma palavras escritas hoje (delta positivo ou negativo) para o painel de metas. */
export async function addWordsToday(ownerId: string, bookId: string, delta: number) {
  if (!delta) return
  const date = today()
  const id = `${ownerId}:${bookId}:${date}`
  const cur = await db.stats.get(id)
  await db.stats.put({ id, ownerId, bookId, date, words: (cur?.words ?? 0) + delta })
}

export async function getSetting<V>(ownerId: string, key: string, fallback: V): Promise<V> {
  const row = await db.settings.get(`${ownerId}:${key}`)
  return (row?.value as V) ?? fallback
}

export async function setSetting(ownerId: string, key: string, value: unknown) {
  await db.settings.put({ key: `${ownerId}:${key}`, value })
}

export const countWords = (text: string): number => {
  const m = text.replace(/<[^>]+>/g, ' ').match(/[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu)
  return m ? m.length : 0
}
