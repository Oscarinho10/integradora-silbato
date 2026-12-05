import { useLiveQuery } from 'dexie-react-hooks'
import {
  CheckCircle2,
  CloudOff,
  Download,
  HardDrive,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { PageHeader } from '@/components/layout/app-shell'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/feedback'
import { errorMessage } from '@/lib/api'
import {
  clearOutbox,
  db,
  resetLocalData,
  type CacheRow,
} from '@/lib/db'
import {
  downloadBootstrap,
  syncAllPending,
  useOnlineStatus,
} from '@/lib/sync'
import { formatDateTime, relativeTime } from '@/lib/utils'
import { toast } from 'sonner'

type Group = {
  matchId: string
  label: string
  items: {
    id?: number
    type: string
    createdAt: string
    minute?: number
  }[]
}

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export function SyncPage() {
  const online = useOnlineStatus()
  const [syncing, setSyncing] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null)

  useEffect(() => {
    const handler = (event: Event) => {
      event.preventDefault()
      setInstallPrompt(event as BeforeInstallPromptEvent)
    }
    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  const data = useLiveQuery(async () => {
    const items = await db.outbox.toArray()
    const matches = await db.matches.toArray()
    const cache = await db.cache.toArray()
    const matchMap = new Map(matches.map((row) => [row.id, row.data]))

    const groups: Group[] = []
    const seen = new Map<string, Group>()

    for (const item of items) {
      let group = seen.get(item.matchId)
      if (!group) {
        const match = matchMap.get(item.matchId)
        group = {
          matchId: item.matchId,
          label: match
            ? `${match.homeTeam.name} vs ${match.awayTeam.name}`
            : `Partido ${item.matchId.slice(0, 8)}`,
          items: [],
        }
        seen.set(item.matchId, group)
        groups.push(group)
      }
      group.items.push({
        id: item.id,
        type: item.type,
        createdAt: item.createdAt,
        minute: item.payload?.minute,
      })
    }

    const cacheMap = new Map(cache.map((row) => [row.key, row]))
    return {
      groups,
      items,
      matches,
      lastSync: cacheMap.get('lastSyncAt') as CacheRow | undefined,
      bootstrapAt: cacheMap.get('bootstrap.at') as CacheRow | undefined,
    }
  }, [])

  const pending = data?.items.length ?? 0

  const handleSync = async () => {
    setSyncing(true)
    try {
      const result = await syncAllPending()
      if (result.errors > 0) {
        toast.error('Algunos cambios no se pudieron subir. Revisa la conexión.')
      } else if (result.conflicts > 0) {
        toast.warning(
          `Sincronizado con ${result.conflicts} conflicto(s). Revisa la planilla.`,
        )
      } else if (result.synced > 0) {
        toast.success(`${result.synced} cambio(s) sincronizado(s)`)
      } else {
        toast.info('No hay cambios pendientes')
      }
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setSyncing(false)
    }
  }

  const handleBootstrap = async () => {
    if (!online) {
      toast.error('Necesitas conexión para descargar los datos')
      return
    }
    setDownloading(true)
    try {
      const payload = await downloadBootstrap()
      toast.success('Datos descargados', {
        description: `${payload.matches.length} partidos guardados para uso offline.`,
      })
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setDownloading(false)
    }
  }

  const handleInstall = async () => {
    if (!installPrompt) {
      toast.info('Usa el menú del navegador y elige "Instalar app" o "Agregar a inicio"')
      return
    }
    await installPrompt.prompt()
    const choice = await installPrompt.userChoice
    if (choice.outcome === 'accepted') {
      toast.success('Silbato instalada')
      setInstallPrompt(null)
    }
  }

  return (
    <div className="animate-rise">
      <PageHeader
        title="Centro de sincronización"
        description="Tus cambios viajan contigo: aquí ves lo que falta por subir y el estado del modo offline."
        actions={
          <>
            <Button
              variant="outline"
              loading={downloading}
              onClick={handleBootstrap}
            >
              <Download className="size-4" /> Descargar datos
            </Button>
            <Button
              loading={syncing}
              disabled={!online || pending === 0}
              onClick={handleSync}
            >
              <RefreshCw className="size-4" /> Sincronizar ahora
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span
              className={`grid size-10 place-items-center rounded-2xl ${
                online ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
              }`}
            >
              {online ? <Wifi className="size-5" /> : <WifiOff className="size-5" />}
            </span>
            <Badge variant={online ? 'success' : 'warning'}>
              {online ? 'En línea' : 'Offline'}
            </Badge>
          </div>
          <p className="mt-3 font-display text-lg font-semibold">
            {online ? 'Conexión estable' : 'Modo cancha'}
          </p>
          <p className="mt-0.5 text-xs text-pitch-800/50">
            {online
              ? 'Los eventos se envían al servidor al instante.'
              : 'Todo se guarda en este dispositivo.'}
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="grid size-10 place-items-center rounded-2xl bg-pitch-100 text-pitch-700">
              <HardDrive className="size-5" />
            </span>
            <span className="font-display text-3xl font-bold">{pending}</span>
          </div>
          <p className="mt-3 font-display text-lg font-semibold">
            Cambios pendientes
          </p>
          <p className="mt-0.5 text-xs text-pitch-800/50">
            {pending === 0
              ? 'Todo sincronizado.'
              : `${data?.groups.length ?? 0} partido(s) con cambios locales.`}
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="grid size-10 place-items-center rounded-2xl bg-pitch-100 text-pitch-700">
              <ShieldCheck className="size-5" />
            </span>
            <Badge variant="outline">PWA</Badge>
          </div>
          <p className="mt-3 font-display text-lg font-semibold">
            {data?.bootstrapAt ? 'Datos listos' : 'Sin datos offline'}
          </p>
          <p className="mt-0.5 text-xs text-pitch-800/50">
            {data?.bootstrapAt
              ? `${data.matches.length} partidos en caché · ${relativeTime(
                  String(data.bootstrapAt.value),
                )}`
              : 'Descarga los datos antes de salir a la cancha.'}
          </p>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Cola de salida</CardTitle>
              <p className="mt-1 text-xs text-pitch-800/50">
                Cada evento tiene un identificador idempotente: subirlo dos veces no duplica nada.
              </p>
            </div>
            {pending > 0 ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={async () => {
                  if (
                    window.confirm(
                      '¿Descartar los cambios locales? Esta acción no se puede deshacer.',
                    )
                  ) {
                    await clearOutbox()
                    toast.success('Cola local vaciada')
                  }
                }}
              >
                <Trash2 className="size-3.5" /> Vaciar
              </Button>
            ) : null}
          </CardHeader>
          <CardContent>
            {pending === 0 ? (
              <EmptyState
                icon={<CheckCircle2 className="size-6" />}
                title="Todo en orden"
                description="No hay cambios esperando. Los eventos registrados ya están en el servidor."
              />
            ) : (
              <div className="space-y-3">
                {(data?.groups ?? []).map((group) => (
                  <div
                    key={group.matchId}
                    className="rounded-2xl border border-pitch-900/10 bg-white p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold">{group.label}</p>
                      <Badge variant="warning">
                        {group.items.length} cambio(s)
                      </Badge>
                    </div>
                    <div className="mt-2 space-y-1">
                      {group.items.map((item, index) => (
                        <div
                          key={`${group.matchId}-${item.id ?? index}`}
                          className="flex items-center gap-2 rounded-lg bg-pitch-50/60 px-2.5 py-1.5 text-xs"
                        >
                          <span className="grid size-5 place-items-center rounded-md bg-white text-[10px] font-bold text-pitch-700 shadow-sm">
                            {item.minute ?? '—'}
                          </span>
                          <span className="font-medium">
                            {item.type === 'finalize'
                              ? 'Cierre del partido'
                              : `Evento al minuto ${item.minute ?? '—'}`}
                          </span>
                          <span className="ml-auto text-[10px] text-pitch-800/40">
                            {relativeTime(item.createdAt)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Instalar en el teléfono</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-start gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-pitch-900 text-lime-accent">
                  <Smartphone className="size-5" />
                </span>
                <div>
                  <p className="text-sm font-medium">
                    Silbato funciona como app nativa
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-pitch-800/55">
                    Instálala para abrirla a pantalla completa y usarla en la
                    cancha sin señal.
                  </p>
                </div>
              </div>
              <Button
                variant="soft"
                className="mt-3 w-full"
                onClick={handleInstall}
              >
                <Download className="size-4" />
                {installPrompt ? 'Instalar Silbato' : 'Ver instrucciones'}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Diagnóstico</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              <Row
                label="Última sincronización"
                value={
                  data?.lastSync
                    ? formatDateTime(String(data.lastSync.value))
                    : 'Aún no sincronizado'
                }
              />
              <Row
                label="Caché de datos"
                value={
                  data?.bootstrapAt
                    ? formatDateTime(String(data.bootstrapAt.value))
                    : 'Sin descarga'
                }
              />
              <Row
                label="Partidos en caché"
                value={String(data?.matches.length ?? 0)}
              />
              <Row label="Cola local" value={`${pending} cambio(s)`} />
              <Row
                label="Servidor"
                value={online ? 'Alcanzable' : 'Sin conexión'}
              />
            </CardContent>
          </Card>

          <Card className="border-red-200 bg-red-50/50">
            <CardContent className="p-4">
              <p className="text-sm font-semibold text-red-800">
                Restablecer datos locales
              </p>
              <p className="mt-1 text-xs text-red-700/70">
                Borra caché y cola de este dispositivo. No afecta al servidor.
              </p>
              <Button
                variant="outline"
                size="sm"
                className="mt-3 border-red-300 text-red-700 hover:bg-red-100"
                onClick={async () => {
                  if (
                    window.confirm(
                      '¿Borrar todos los datos guardados en este dispositivo?',
                    )
                  ) {
                    await resetLocalData()
                    toast.success('Datos locales restablecidos')
                  }
                }}
              >
                <Trash2 className="size-3.5" /> Restablecer
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      <p className="mt-6 flex items-center justify-center gap-2 text-center text-[11px] text-pitch-800/35">
        <CloudOff className="size-3.5" />
        Silbato PWA · cola idempotente con client UUID y sincronización por lote
      </p>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-pitch-900/6 pb-2 last:border-0 last:pb-0">
      <span className="text-pitch-800/45">{label}</span>
      <span className="text-right font-medium text-pitch-900">{value}</span>
    </div>
  )
}
