import { useLiveQuery } from 'dexie-react-hooks'
import { CloudOff, RefreshCw, WifiOff } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { db } from '@/lib/db'
import { useOnlineStatus } from '@/lib/sync'
import { cn } from '@/lib/utils'

export function OfflinePill() {
  const online = useOnlineStatus()
  const pending = useLiveQuery(() => db.outbox.count(), [], 0)
  const navigate = useNavigate()

  return (
    <button
      type="button"
      onClick={() => navigate('/sincronizacion')}
      className={cn(
        'group flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition',
        online
          ? 'border-pitch-900/10 bg-white text-pitch-800 hover:border-pitch-900/25'
          : 'border-amber-500/30 bg-amber-100 text-amber-900',
      )}
      title={online ? 'Conexión en línea' : 'Trabajando sin conexión'}
    >
      {online ? (
        <span className="relative flex size-2">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-60" />
          <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
        </span>
      ) : (
        <WifiOff className="size-3.5" />
      )}
      <span className="hidden sm:inline">{online ? 'En línea' : 'Sin conexión'}</span>
      {pending > 0 ? (
        <span className="flex items-center gap-1 rounded-full bg-pitch-900 px-2 py-0.5 text-[10px] text-white">
          <RefreshCw className="size-2.5" />
          {pending}
        </span>
      ) : null}
    </button>
  )
}

export function OfflineBanner() {
  const online = useOnlineStatus()
  const pending = useLiveQuery(() => db.outbox.count(), [], 0)

  if (online) return null

  return (
    <div className="flex items-center gap-3 border-b border-amber-300/60 bg-amber-100 px-4 py-2.5 text-amber-950">
      <CloudOff className="size-4 shrink-0" />
      <p className="text-xs font-medium sm:text-sm">
        Modo cancha activo: puedes seguir registrando eventos.{' '}
        {pending > 0
          ? `${pending} cambio${pending === 1 ? '' : 's'} esperando sincronización.`
          : 'Todo está guardado en este dispositivo.'}
      </p>
    </div>
  )
}
