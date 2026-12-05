import Dexie, { type Table } from 'dexie'
import type { Match, PendingEvent } from './types'

export type OutboxItem = {
  id?: number
  clientUuid: string
  matchId: string
  type: 'event' | 'finalize'
  payload?: PendingEvent
  createdAt: string
}

export type CacheRow = {
  key: string
  value: unknown
  updatedAt: string
}

export type MatchCacheRow = {
  id: string
  data: Match
  updatedAt: string
}

class SilbatoDB extends Dexie {
  cache!: Table<CacheRow, string>
  outbox!: Table<OutboxItem, number>
  matches!: Table<MatchCacheRow, string>

  constructor() {
    super('silbato')
    this.version(1).stores({
      cache: 'key',
      outbox: '++id, clientUuid, matchId, type, createdAt',
      matches: 'id, updatedAt',
    })
  }
}

export const db = new SilbatoDB()

export async function cacheSet(key: string, value: unknown) {
  await db.cache.put({ key, value, updatedAt: new Date().toISOString() })
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  const row = await db.cache.get(key)
  return (row?.value as T) ?? null
}

export async function cacheMatch(match: Match) {
  await db.matches.put({
    id: match.id,
    data: match,
    updatedAt: new Date().toISOString(),
  })
}

export async function getCachedMatch(id: string) {
  const row = await db.matches.get(id)
  return row?.data ?? null
}

export async function queueEvent(
  matchId: string,
  event: PendingEvent,
): Promise<void> {
  await db.outbox.add({
    clientUuid: event.clientUuid,
    matchId,
    type: 'event',
    payload: event,
    createdAt: new Date().toISOString(),
  })
}

export async function queueFinalize(matchId: string) {
  const existing = await db.outbox
    .where('matchId')
    .equals(matchId)
    .filter((item) => item.type === 'finalize')
    .first()
  if (existing) return

  await db.outbox.add({
    clientUuid: crypto.randomUUID(),
    matchId,
    type: 'finalize',
    createdAt: new Date().toISOString(),
  })
}

export async function pendingForMatch(matchId: string) {
  return db.outbox.where('matchId').equals(matchId).sortBy('createdAt')
}

export async function pendingCount() {
  return db.outbox.count()
}

export async function clearOutbox() {
  await db.outbox.clear()
}

export async function resetLocalData() {
  await Promise.all([db.outbox.clear(), db.cache.clear(), db.matches.clear()])
}
