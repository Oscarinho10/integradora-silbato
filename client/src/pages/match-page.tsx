import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock,
  CloudOff,
  Flag,
  MapPin,
  RefreshCw,
  Settings2,
  Shield,
  Trash2,
  User,
  WifiOff,
  Zap,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Badge, statusBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog } from '@/components/ui/dialog'
import { EmptyState, PageLoader, TeamCrest } from '@/components/ui/feedback'
import { Field, Input, Select, Textarea } from '@/components/ui/input'
import { api, errorMessage } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import {
  cacheMatch,
  db,
  getCachedMatch,
  queueEvent,
  queueFinalize,
  type OutboxItem,
} from '@/lib/db'
import { pushMatchOutbox, useOnlineStatus } from '@/lib/sync'
import type {
  EventType,
  Match,
  Player,
  Venue,
} from '@/lib/types'
import { useCachedQuery } from '@/lib/use-cached-query'
import { formatDateTime, formatTime } from '@/lib/utils'
import { toast } from 'sonner'

type DisplayEvent = {
  key: string
  minute: number
  typeCode: string
  typeName: string
  playerName: string
  teamId: string
  pending: boolean
  eventId?: string
}

const GOAL_CODES = ['goal', 'penalty']

const EVENT_STYLES: Record<
  string,
  { icon: typeof Zap; className: string; label: string }
> = {
  goal: { icon: Zap, className: 'bg-emerald-100 text-emerald-700', label: 'Gol' },
  penalty: { icon: Zap, className: 'bg-emerald-100 text-emerald-700', label: 'Penal' },
  own_goal: { icon: Zap, className: 'bg-orange-100 text-orange-700', label: 'Autogol' },
  yellow_card: {
    icon: Shield,
    className: 'bg-amber-100 text-amber-700',
    label: 'Amarilla',
  },
  red_card: { icon: Shield, className: 'bg-red-100 text-red-700', label: 'Roja' },
  substitution: {
    icon: RefreshCw,
    className: 'bg-sky-100 text-sky-700',
    label: 'Cambio',
  },
  injury: { icon: User, className: 'bg-pitch-100 text-pitch-700', label: 'Lesión' },
}

export function MatchPage() {
  const { id = '' } = useParams()
  const { user, hasRole } = useAuth()
  const online = useOnlineStatus()
  const queryClient = useQueryClient()

  const [teamId, setTeamId] = useState('')
  const [playerId, setPlayerId] = useState('')
  const [eventTypeId, setEventTypeId] = useState('')
  const [minute, setMinute] = useState('1')
  const [notes, setNotes] = useState('')
  const [formError, setFormError] = useState('')
  const [adminOpen, setAdminOpen] = useState(false)
  const [adminForm, setAdminForm] = useState({ venueId: '', refereeId: '', scheduledAt: '' })
  const [syncing, setSyncing] = useState(false)

  const matchQuery = useQuery({
    queryKey: ['match', id],
    queryFn: async () => {
      const { data } = await api.get<Match>(`/matches/${id}`)
      await cacheMatch(data)
      return data
    },
    retry: online ? 1 : 0,
  })

  const [cached, setCached] = useState<Match | null>(null)
  useEffect(() => {
    if (!matchQuery.data && matchQuery.isError) {
      void getCachedMatch(id).then(setCached)
    }
  }, [matchQuery.data, matchQuery.isError, id])

  const match = matchQuery.data ?? cached

  const { data: eventTypes = [] } = useCachedQuery<EventType[]>(
    'catalogs-event-types',
    async () => (await api.get<EventType[]>('/catalogs/event-types')).data,
    { staleTime: 5 * 60 * 1000 },
  )

  const { data: venues = [] } = useCachedQuery<Venue[]>(
    'catalogs-venues',
    async () => (await api.get<Venue[]>('/catalogs/venues')).data,
    { staleTime: 5 * 60 * 1000 },
  )

  const { data: referees = [] } = useQuery({
    queryKey: ['referees'],
    queryFn: async () =>
      (await api.get<{ id: string; name: string }[]>('/users/referees')).data,
    enabled: hasRole('superadmin', 'organizer'),
  })

  const outbox = useLiveQuery(
    () => db.outbox.where('matchId').equals(id).sortBy('createdAt'),
    [id],
    [] as OutboxItem[],
  )

  useEffect(() => {
    if (!match) return
    const home = match.homeTeam.players ?? []
    const away = match.awayTeam.players ?? []
    if (!teamId) setTeamId(match.homeTeamId)
    if (!eventTypeId && eventTypes.length > 0) {
      setEventTypeId(
        eventTypes.find((type) => type.code === 'goal')?.id ?? eventTypes[0].id,
      )
    }
    if (home.length + away.length === 0) setPlayerId('')
  }, [match, teamId, eventTypeId, eventTypes])

  const teams = match ? [match.homeTeam, match.awayTeam] : []
  const players: Player[] =
    match && teamId === match.homeTeamId
      ? (match.homeTeam.players ?? [])
      : match && teamId === match.awayTeamId
        ? (match.awayTeam.players ?? [])
        : []

  const isReferee = hasRole('referee') && match?.refereeId === user?.id
  const canManage =
    hasRole('superadmin', 'organizer') || isReferee
  const finalized =
    match?.status.code === 'finalized' ||
    Boolean(outbox?.some((item) => item.type === 'finalize'))

  const pendingEvents = (outbox ?? []).filter(
    (item) => item.type === 'event' && item.payload,
  )
  const pendingFinalize = Boolean(
    outbox?.some((item) => item.type === 'finalize'),
  )

  const mergedEvents = useMemo<DisplayEvent[]>(() => {
    if (!match) return []
    const applied: DisplayEvent[] = (match.events ?? []).map((event) => ({
      key: event.id,
      minute: event.minute,
      typeCode: event.eventType?.code ?? 'event',
      typeName: event.eventType?.name ?? 'Evento',
      playerName: event.player
        ? `${event.player.firstName} ${event.player.lastName}`
        : 'Sin jugador',
      teamId: event.teamId,
      pending: false,
      eventId: event.id,
    }))

    const local: DisplayEvent[] = pendingEvents.map((item) => {
      const payload = item.payload!
      const type = eventTypes.find((entry) => entry.id === payload.eventTypeId)
      const allPlayers = [
        ...(match.homeTeam.players ?? []),
        ...(match.awayTeam.players ?? []),
      ]
      const player = allPlayers.find((entry) => entry.id === payload.playerId)
      return {
        key: item.clientUuid,
        minute: payload.minute,
        typeCode: type?.code ?? 'event',
        typeName: type?.name ?? 'Evento',
        playerName: player
          ? `${player.firstName} ${player.lastName}`
          : 'Sin jugador',
        teamId: payload.teamId,
        pending: true,
      }
    })

    return [...applied, ...local].sort(
      (a, b) => a.minute - b.minute || a.key.localeCompare(b.key),
    )
  }, [match, pendingEvents, eventTypes])

  const displayScore = useMemo(() => {
    if (!match) return { home: 0, away: 0 }
    let home = match.homeScore
    let away = match.awayScore

    for (const item of pendingEvents) {
      const payload = item.payload!
      const type = eventTypes.find((entry) => entry.id === payload.eventTypeId)
      if (!type) continue
      if (GOAL_CODES.includes(type.code)) {
        if (payload.teamId === match.homeTeamId) home += 1
        if (payload.teamId === match.awayTeamId) away += 1
      }
      if (type.code === 'own_goal') {
        if (payload.teamId === match.homeTeamId) away += 1
        if (payload.teamId === match.awayTeamId) home += 1
      }
    }

    return { home, away }
  }, [match, pendingEvents, eventTypes])

  const addEvent = useMutation({
    mutationFn: async () => {
      const payload = {
        teamId,
        playerId: playerId || undefined,
        eventTypeId,
        minute: Number(minute),
        notes: notes || undefined,
        clientUuid: crypto.randomUUID(),
      }

      if (!online) {
        await queueEvent(id, payload)
        return { local: true }
      }

      try {
        await api.post(`/matches/${id}/events`, payload)
        return { local: false }
      } catch (error) {
        if (!navigator.onLine) {
          await queueEvent(id, payload)
          return { local: true }
        }
        throw error
      }
    },
    onSuccess: async (result) => {
      if (result.local) {
        toast.success('Evento guardado en el dispositivo', {
          description: 'Se sincronizará al recuperar la conexión.',
        })
      } else {
        toast.success('Evento registrado')
        await queryClient.invalidateQueries({ queryKey: ['match', id] })
        void queryClient.invalidateQueries({ queryKey: ['overview'] })
      }
      setMinute((value) => String(Math.min(Number(value || 0) + 1, 130)))
      setNotes('')
      setFormError('')
    },
    onError: (error) => setFormError(errorMessage(error)),
  })

  const removeEvent = useMutation({
    mutationFn: async (eventId: string) =>
      api.delete(`/matches/${id}/events/${eventId}`),
    onSuccess: async () => {
      toast.success('Evento eliminado')
      await queryClient.invalidateQueries({ queryKey: ['match', id] })
      void queryClient.invalidateQueries({ queryKey: ['overview'] })
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const finalize = useMutation({
    mutationFn: async () => {
      if (!online) {
        await queueFinalize(id)
        return { local: true }
      }
      try {
        const { data } = await api.post<Match>(`/matches/${id}/finalize`)
        await cacheMatch(data)
        return { local: false, match: data }
      } catch (error) {
        if (!navigator.onLine) {
          await queueFinalize(id)
          return { local: true }
        }
        throw error
      }
    },
    onSuccess: async (result) => {
      if (result.local) {
        toast.success('Resultado guardado sin conexión', {
          description: 'El partido se cerrará al sincronizar.',
        })
      } else {
        toast.success('Partido finalizado · tabla actualizada')
        if (result.match) {
          queryClient.setQueryData(['match', id], result.match)
        }
        await queryClient.invalidateQueries({ queryKey: ['match', id] })
        void queryClient.invalidateQueries({ queryKey: ['overview'] })
        void queryClient.invalidateQueries({ queryKey: ['tournaments'] })
      }
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const updateMatch = useMutation({
    mutationFn: async () => {
      const { data } = await api.patch<Match>(`/matches/${id}`, {
        venueId: adminForm.venueId || undefined,
        refereeId: adminForm.refereeId || undefined,
        scheduledAt: adminForm.scheduledAt
          ? new Date(adminForm.scheduledAt).toISOString()
          : undefined,
      })
      return data
    },
    onSuccess: async () => {
      toast.success('Partido actualizado')
      setAdminOpen(false)
      await queryClient.invalidateQueries({ queryKey: ['match', id] })
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const handleSync = async () => {
    setSyncing(true)
    try {
      const result = await pushMatchOutbox(id)
      if (result) {
        queryClient.setQueryData(['match', id], result.match)
        if (result.conflicts.length > 0) {
          toast.warning(
            `${result.conflicts.length} evento(s) con conflicto, revisa el centro de sincronización`,
          )
        } else {
          toast.success('Cambios sincronizados')
        }
        await queryClient.invalidateQueries({ queryKey: ['match', id] })
      } else {
        toast.info('No hay cambios pendientes')
      }
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setSyncing(false)
    }
  }

  if (matchQuery.isLoading && !match) {
    return <PageLoader label="Abriendo planilla…" />
  }

  if (!match) {
    return (
      <EmptyState
        icon={<Flag className="size-6" />}
        title="Partido no disponible"
        description={
          online
            ? 'No se pudo cargar este partido.'
            : 'Este partido no está guardado en el dispositivo. Ábrelo una vez con internet.'
        }
        action={
          <Link to="/partidos">
            <Button variant="outline">Volver a partidos</Button>
          </Link>
        }
      />
    )
  }

  const homeEvents = mergedEvents.filter(
    (event) => event.teamId === match.homeTeamId,
  )
  const awayEvents = mergedEvents.filter(
    (event) => event.teamId === match.awayTeamId,
  )

  return (
    <div className="animate-rise">
      <div className="mb-4 flex items-center justify-between">
        <Link
          to="/partidos"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-pitch-800/50 transition hover:text-pitch-800"
        >
          <ArrowLeft className="size-3.5" /> Partidos
        </Link>
        <div className="flex items-center gap-2">
          {!online ? (
            <Badge variant="warning">
              <WifiOff className="size-3" /> Modo cancha
            </Badge>
          ) : null}
          {outbox && outbox.length > 0 ? (
            <Button
              size="sm"
              variant="outline"
              loading={syncing}
              onClick={handleSync}
            >
              <RefreshCw className="size-3.5" /> Sincronizar ({outbox.length})
            </Button>
          ) : null}
          {hasRole('superadmin', 'organizer') ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setAdminForm({
                  venueId: match.venueId ?? '',
                  refereeId: match.refereeId ?? '',
                  scheduledAt: match.scheduledAt.slice(0, 16),
                })
                setAdminOpen(true)
              }}
            >
              <Settings2 className="size-3.5" /> Administrar
            </Button>
          ) : null}
        </div>
      </div>

      <div className="relative overflow-hidden rounded-3xl bg-pitch-950 p-5 text-white shadow-lift sm:p-7">
        <div className="pitch-lines absolute inset-0 opacity-40" aria-hidden />
        <div
          className="absolute left-1/2 top-0 h-40 w-80 -translate-x-1/2 rounded-full bg-lime-accent/10 blur-3xl"
          aria-hidden
        />

        <div className="relative flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/50">
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays className="size-3.5" />
            {formatDateTime(match.scheduledAt)} · Jornada {match.round}
          </span>
          <div className="flex items-center gap-2">
            {statusBadge(
              finalized && match.status.code !== 'finalized'
                ? 'finalized'
                : match.status.code,
            )}
            {pendingEvents.length > 0 ? (
              <Badge variant="warning">{pendingEvents.length} sin subir</Badge>
            ) : null}
          </div>
        </div>

        <div className="relative mt-5 grid grid-cols-[1fr_auto_1fr] items-center gap-1 sm:mt-6 sm:gap-6">
          <div className="flex min-w-0 flex-col items-center gap-1.5 text-center sm:flex-row sm:gap-2 sm:text-left">
            <TeamCrest
              name={match.homeTeam.name}
              color={match.homeTeam.color}
              size="lg"
              className="size-10 text-xs sm:size-14 sm:text-base"
            />
            <div className="min-w-0">
              <p className="w-full truncate font-display text-sm font-semibold leading-tight sm:text-2xl">
                {match.homeTeam.name}
              </p>
              <p className="text-[10px] uppercase tracking-widest text-white/35">
                Local
              </p>
            </div>
          </div>

          <div className="min-w-0 px-0.5 text-center sm:px-0">
            <p className="whitespace-nowrap font-display text-3xl font-bold tracking-[0.12em] text-lime-accent sm:text-6xl">
              {displayScore.home} – {displayScore.away}
            </p>
            <p className="mt-1 text-[10px] uppercase tracking-widest text-white/35">
              {finalized ? 'Final' : match.status.code === 'live' ? 'En juego' : 'Por jugar'}
            </p>
          </div>

          <div className="flex min-w-0 flex-col items-center gap-1.5 text-center sm:flex-row-reverse sm:gap-2 sm:text-right">
            <TeamCrest
              name={match.awayTeam.name}
              color={match.awayTeam.color}
              size="lg"
              className="size-10 text-xs sm:size-14 sm:text-base"
            />
            <div className="min-w-0">
              <p className="w-full truncate font-display text-sm font-semibold leading-tight sm:text-2xl">
                {match.awayTeam.name}
              </p>
              <p className="text-[10px] uppercase tracking-widest text-white/35">
                Visita
              </p>
            </div>
          </div>
        </div>

        <div className="relative mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/10 pt-4 text-[11px] text-white/50">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="size-3.5" />
            {match.venue?.name ?? 'Sede por definir'}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <User className="size-3.5" />
            {match.referee?.name ?? 'Sin árbitro asignado'}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="size-3.5" />
            {formatTime(match.scheduledAt)}
          </span>

          {canManage && !finalized ? (
            <Button
              variant="accent"
              size="sm"
              className="ml-auto"
              loading={finalize.isPending}
              onClick={() => {
                if (
                  window.confirm(
                    '¿Finalizar el partido? La tabla y las estadísticas se actualizarán con el marcador actual.',
                  )
                ) {
                  finalize.mutate()
                }
              }}
            >
              <CheckCircle2 className="size-4" /> Finalizar partido
            </Button>
          ) : null}
          {pendingFinalize ? (
            <Badge variant="warning" className="ml-auto">
              Cierre pendiente de subir
            </Badge>
          ) : null}
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.35fr_1fr]">
        <div className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Planilla de eventos</CardTitle>
              <span className="text-[11px] text-pitch-800/45">
                {mergedEvents.length} eventos
              </span>
            </CardHeader>
            <CardContent>
              {mergedEvents.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-pitch-900/15 bg-pitch-50/40 px-5 py-10 text-center">
                  <Zap className="mx-auto size-6 text-pitch-500" />
                  <p className="mt-2 font-display text-base font-semibold">
                    El partido aún no tiene eventos
                  </p>
                  <p className="mt-1 text-xs text-pitch-800/50">
                    {canManage
                      ? 'Registra el primer gol o tarjeta desde el panel de la derecha.'
                      : 'El árbitro registrará los eventos desde la cancha.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-5">
                  <EventColumn
                    title={match.homeTeam.name}
                    color={match.homeTeam.color}
                    events={homeEvents}
                    canManage={canManage}
                    onDelete={(eventId) => removeEvent.mutate(eventId)}
                  />
                  <EventColumn
                    title={match.awayTeam.name}
                    color={match.awayTeam.color}
                    events={awayEvents}
                    canManage={canManage}
                    onDelete={(eventId) => removeEvent.mutate(eventId)}
                  />
                </div>
              )}
            </CardContent>
          </Card>

          {outbox && outbox.length > 0 ? (
            <Card className="border-amber-300/60 bg-amber-50/70">
              <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <CloudOff className="mt-0.5 size-5 text-amber-700" />
                  <div>
                    <p className="text-sm font-semibold text-amber-950">
                      {outbox.length} cambio(s) guardados en este dispositivo
                    </p>
                    <p className="text-xs text-amber-900/60">
                      {online
                        ? 'Ya hay conexión: sincroniza para actualizar la tabla.'
                        : 'Puedes cerrar la app. Los cambios no se pierden.'}
                    </p>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="border-amber-400 bg-white"
                  loading={syncing}
                  onClick={handleSync}
                >
                  <RefreshCw className="size-3.5" /> Sincronizar
                </Button>
              </CardContent>
            </Card>
          ) : null}
        </div>

        <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          {canManage && !finalized ? (
            <Card>
              <CardHeader>
                <CardTitle>Registrar evento</CardTitle>
                <p className="mt-1 text-xs text-pitch-800/50">
                  {online
                    ? 'Se guarda en el servidor y recalcula el marcador.'
                    : 'Sin señal: se guarda localmente y se sube al sincronizar.'}
                </p>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-pitch-800/70">
                    Equipo
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {teams.map((team) => (
                      <button
                        key={team.id}
                        type="button"
                        onClick={() => {
                          setTeamId(team.id)
                          setPlayerId('')
                        }}
                        className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-medium transition ${
                          teamId === team.id
                            ? 'border-pitch-900 bg-pitch-900 text-white'
                            : 'border-pitch-900/12 bg-white hover:border-pitch-500/40'
                        }`}
                      >
                        <span
                          className="size-2.5 rounded-full"
                          style={{ backgroundColor: team.color ?? '#25694b' }}
                        />
                        <span className="truncate">{team.name}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-pitch-800/70">
                    Tipo de evento
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {eventTypes.map((type) => {
                      const style = EVENT_STYLES[type.code]
                      const active = eventTypeId === type.id
                      return (
                        <button
                          key={type.id}
                          type="button"
                          onClick={() => setEventTypeId(type.id)}
                          className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-left text-[11px] font-medium transition ${
                            active
                              ? 'border-pitch-900 bg-pitch-900 text-white'
                              : 'border-pitch-900/12 bg-white hover:border-pitch-500/40'
                          }`}
                        >
                          <span
                            className={`grid size-5 shrink-0 place-items-center rounded-md ${
                              active ? 'bg-white/15 text-white' : style?.className ?? 'bg-pitch-100 text-pitch-700'
                            }`}
                          >
                            {style ? <style.icon className="size-3" /> : <Flag className="size-3" />}
                          </span>
                          <span className="truncate">{type.name}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-[1fr_5rem] gap-2">
                  <Field label="Jugador">
                    <Select
                      value={playerId}
                      onChange={(event) => setPlayerId(event.target.value)}
                    >
                      <option value="">Sin jugador</option>
                      {players.map((player) => (
                        <option key={player.id} value={player.id}>
                          {player.jerseyNumber ? `#${player.jerseyNumber} ` : ''}
                          {player.firstName} {player.lastName}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Minuto">
                    <Input
                      type="number"
                      min={0}
                      max={130}
                      value={minute}
                      onChange={(event) => setMinute(event.target.value)}
                    />
                  </Field>
                </div>

                <Field label="Nota (opcional)">
                  <Textarea
                    className="min-h-16"
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    placeholder="Detalle para la cédula arbitral…"
                    maxLength={255}
                  />
                </Field>

                {formError ? (
                  <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
                    {formError}
                  </p>
                ) : null}

                <Button
                  className="w-full"
                  size="lg"
                  loading={addEvent.isPending}
                  onClick={() => {
                    setFormError('')
                    if (!eventTypeId) {
                      setFormError('Selecciona un tipo de evento')
                      return
                    }
                    addEvent.mutate()
                  }}
                >
                  <Zap className="size-4" /> Registrar evento
                </Button>
                {!online ? (
                  <p className="flex items-center justify-center gap-1.5 text-center text-[11px] text-amber-700">
                    <WifiOff className="size-3" /> Sin conexión · guardado local
                  </p>
                ) : null}
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>Contexto</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <InfoRow label="Torneo" value={match.tournament?.name ?? '—'} />
              <InfoRow label="Temporada" value={match.tournament?.season ?? '—'} />
              <InfoRow label="Jornada" value={`Jornada ${match.round}`} />
              <InfoRow
                label="Estado"
                value={finalized ? 'Finalizado' : match.status.name}
              />
              <InfoRow
                label="Árbitro"
                value={match.referee?.name ?? 'Por asignar'}
              />
              <InfoRow
                label="Versión"
                value={`v${match.version} · ${match.events?.length ?? 0} eventos`}
              />
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog
        open={adminOpen}
        onClose={() => setAdminOpen(false)}
        title="Administrar partido"
        description="Ajusta sede, árbitro y horario del encuentro."
        footer={
          <>
            <Button variant="ghost" onClick={() => setAdminOpen(false)}>
              Cancelar
            </Button>
            <Button
              loading={updateMatch.isPending}
              onClick={() => updateMatch.mutate()}
            >
              Guardar cambios
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Sede">
            <Select
              value={adminForm.venueId}
              onChange={(event) =>
                setAdminForm({ ...adminForm, venueId: event.target.value })
              }
            >
              <option value="">Sin sede</option>
              {venues.map((venue) => (
                <option key={venue.id} value={venue.id}>
                  {venue.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Árbitro">
            <Select
              value={adminForm.refereeId}
              onChange={(event) =>
                setAdminForm({ ...adminForm, refereeId: event.target.value })
              }
            >
              <option value="">Sin asignar</option>
              {referees.map((referee) => (
                <option key={referee.id} value={referee.id}>
                  {referee.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Fecha y hora">
            <Input
              type="datetime-local"
              value={adminForm.scheduledAt}
              onChange={(event) =>
                setAdminForm({ ...adminForm, scheduledAt: event.target.value })
              }
            />
          </Field>
        </div>
      </Dialog>
    </div>
  )
}

function EventColumn({
  title,
  color,
  events,
  canManage,
  onDelete,
}: {
  title: string
  color?: string | null
  events: DisplayEvent[]
  canManage: boolean
  onDelete: (eventId: string) => void
}) {
  if (events.length === 0) return null

  return (
    <div>
      <div className="mb-2 flex items-center gap-2">
        <span
          className="size-2.5 rounded-full"
          style={{ backgroundColor: color ?? '#25694b' }}
        />
        <p className="text-xs font-semibold uppercase tracking-wider text-pitch-800/55">
          {title}
        </p>
        <span className="h-px flex-1 bg-pitch-900/8" />
      </div>
      <div className="space-y-1">
        {events.map((event) => {
          const style = EVENT_STYLES[event.typeCode]
          const Icon = style?.icon ?? Flag
          return (
            <div
              key={event.key}
              className="group flex items-center gap-3 rounded-xl px-2 py-1.5 transition hover:bg-pitch-50"
            >
              <span className="w-7 text-center font-display text-xs font-bold text-pitch-800/45">
                {event.minute}'
              </span>
              <span
                className={`grid size-7 shrink-0 place-items-center rounded-lg ${
                  style?.className ?? 'bg-pitch-100 text-pitch-700'
                }`}
              >
                <Icon className="size-3.5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{event.playerName}</p>
                <p className="text-[10px] uppercase tracking-wider text-pitch-800/40">
                  {event.typeName}
                </p>
              </div>
              {event.pending ? (
                <Badge variant="warning">Local</Badge>
              ) : null}
              {canManage && event.eventId ? (
                <button
                  type="button"
                  onClick={() => onDelete(event.eventId!)}
                  className="grid size-7 place-items-center rounded-lg text-pitch-800/25 opacity-0 transition hover:bg-red-50 hover:text-red-600 group-hover:opacity-100"
                  aria-label="Eliminar evento"
                >
                  <Trash2 className="size-3.5" />
                </button>
              ) : null}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-pitch-900/6 pb-2 last:border-0 last:pb-0">
      <span className="text-xs text-pitch-800/45">{label}</span>
      <span className="truncate text-right text-xs font-medium text-pitch-900">
        {value}
      </span>
    </div>
  )
}
