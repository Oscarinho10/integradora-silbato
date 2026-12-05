import { useEffect, useState } from 'react'
import { api } from './api'
import {
  cacheSet,
  db,
  pendingForMatch,
  type OutboxItem,
} from './db'
import type { BootstrapPayload, Match, PendingEvent } from './types'

export function useOnlineStatus() {
  const [online, setOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  )

  useEffect(() => {
    const goOnline = () => setOnline(true)
    const goOffline = () => setOnline(false)
    window.addEventListener('online', goOnline)
    window.addEventListener('offline', goOffline)
    return () => {
      window.removeEventListener('online', goOnline)
      window.removeEventListener('offline', goOffline)
    }
  }, [])

  return online
}

export async function downloadBootstrap(): Promise<BootstrapPayload> {
  const { data } = await api.get<BootstrapPayload>('/sync/bootstrap')
  await cacheSet('bootstrap', data)
  await cacheSet('bootstrap.at', new Date().toISOString())
  for (const match of data.matches) {
    await db.matches.put({
      id: match.id,
      data: match,
      updatedAt: new Date().toISOString(),
    })
  }
  return data
}

const BOOTSTRAP_TTL_MS = 30 * 60 * 1000

/**
 * Descarga en segundo plano el paquete offline. Se ejecuta al iniciar sesión
 * (forzado) y al abrir la app si la caché tiene más de 30 minutos. Nunca
 * bloquea el arranque ni interrumpe la experiencia si falla.
 */
export async function bootstrapIfStale(force = false) {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return null

  if (!force) {
    const row = await db.cache.get('bootstrap.at')
    const last = row?.value ? new Date(String(row.value)).getTime() : 0
    if (Number.isFinite(last) && Date.now() - last < BOOTSTRAP_TTL_MS) {
      return null
    }
  }

  try {
    return await downloadBootstrap()
  } catch {
    return null
  }
}


export type SyncPushResponse = {
  match: Match
  results: {
    clientUuid: string | null
    status: 'applied' | 'duplicate' | 'conflict'
    eventId?: string
    code?: string
    message?: string
  }[]
  conflicts: {
    clientUuid: string | null
    status: 'conflict'
    code?: string
    message?: string
  }[]
  syncedAt: string
}

function toEventPayload(item: OutboxItem): PendingEvent | null {
  if (item.type !== 'event' || !item.payload) return null
  return item.payload
}

export async function pushMatchOutbox(
  matchId: string,
): Promise<SyncPushResponse | null> {
  const items = await pendingForMatch(matchId)
  if (items.length === 0) return null

  const events = items
    .map(toEventPayload)
    .filter((event): event is PendingEvent => Boolean(event))
  const finalize = items.some((item) => item.type === 'finalize')

  const { data } = await api.post<SyncPushResponse>('/sync/push', {
    matchId,
    events,
    finalize,
  })

  const applied = new Set(
    data.results
      .filter((result) => result.status !== 'conflict')
      .map((result) => result.clientUuid),
  )

  for (const item of items) {
    if (item.type === 'event' && !applied.has(item.clientUuid)) continue
    if (item.id !== undefined) await db.outbox.delete(item.id)
  }

  await db.matches.put({
    id: data.match.id,
    data: data.match,
    updatedAt: new Date().toISOString(),
  })
  await cacheSet('lastSyncAt', data.syncedAt)

  return data
}

export async function syncAllPending(): Promise<{
  synced: number
  conflicts: number
  errors: number
}> {
  const items = await db.outbox.toArray()
  const matchIds = [...new Set(items.map((item) => item.matchId))]
  let synced = 0
  let conflicts = 0
  let errors = 0

  for (const matchId of matchIds) {
    try {
      const result = await pushMatchOutbox(matchId)
      if (result) {
        synced += result.results.filter((r) => r.status !== 'conflict').length
        conflicts += result.conflicts.length
      }
    } catch {
      errors += 1
    }
  }

  return { synced, conflicts, errors }
}
