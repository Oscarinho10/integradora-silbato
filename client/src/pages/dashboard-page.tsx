import {
  ArrowRight,
  CalendarDays,
  ChevronRight,
  CloudOff,
  Download,
  Flame,
  MapPin,
  Plus,
  Trophy,
  Users,
  WifiOff,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { OfflinePill } from '@/components/layout/offline'
import { PageHeader } from '@/components/layout/app-shell'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState, PageLoader, TeamCrest } from '@/components/ui/feedback'
import { useAuth } from '@/lib/auth'
import { api } from '@/lib/api'
import { useCachedQuery } from '@/lib/use-cached-query'
import { useOnlineStatus } from '@/lib/sync'
import {
  formatDate,
  formatDateTime,
  formatTime,
  relativeTime,
} from '@/lib/utils'
import type { Match, StandingRow, Stats, Tournament } from '@/lib/types'

type Overview = {
  tournaments: Tournament[]
  matches: Match[]
  standings: StandingRow[]
  stats: Stats
}

async function fetchOverview(
  role?: string,
  userId?: string,
): Promise<Overview> {
  const { data: tournaments } = await api.get<Tournament[]>('/tournaments')
  const active =
    tournaments
      .filter((item) => item.status === 'active')
      .sort((a, b) => (b._count?.teams ?? 0) - (a._count?.teams ?? 0))[0] ??
    tournaments[0]

  if (!active) {
    return {
      tournaments,
      matches: [],
      standings: [],
      stats: { topScorers: [], cards: [] },
    }
  }

  const [matches, standings, stats] = await Promise.all([
    role === 'referee'
      ? api
          .get<Match[]>('/matches')
          .then((res) =>
            res.data.filter((match) => match.referee?.id === userId),
          )
      : api
          .get<Match[]>(`/tournaments/${active.id}/matches`)
          .then((res) => res.data),
    api
      .get<StandingRow[]>(`/tournaments/${active.id}/standings`)
      .then((res) => res.data),
    api.get<Stats>(`/tournaments/${active.id}/stats`).then((res) => res.data),
  ])

  return { tournaments, matches, standings, stats }
}

export function DashboardPage() {
  const { user, hasRole } = useAuth()
  const online = useOnlineStatus()
  const navigate = useNavigate()
  const { data, isLoading, isError, refetch } = useCachedQuery<Overview>(
    `overview:${user?.role ?? 'guest'}:${user?.id ?? ''}`,
    () => fetchOverview(user?.role, user?.id),
  )

  if (isLoading) return <PageLoader label="Preparando el panel…" />

  const tournaments = data?.tournaments ?? []
  const matches = data?.matches ?? []
  const standings = data?.standings ?? []
  const topScorers = data?.stats?.topScorers?.slice(0, 5) ?? []

  const activeTournament =
    tournaments
      .filter((item) => item.status === 'active')
      .sort((a, b) => (b._count?.teams ?? 0) - (a._count?.teams ?? 0))[0] ??
    tournaments[0]

  const myMatches = hasRole('referee')
    ? matches.filter((match) => match.referee?.id === user?.id)
    : matches

  const upcoming = [...myMatches]
    .filter(
      (match) =>
        match.status.code === 'scheduled' || match.status.code === 'live',
    )
    .sort(
      (a, b) =>
        new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime(),
    )

  const nextMatch = upcoming[0]
  const laterMatches = upcoming.slice(1, 4)
  const recent = matches
    .filter((match) => match.status.code === 'finalized')
    .sort(
      (a, b) =>
        new Date(b.finalizedAt ?? b.scheduledAt).getTime() -
        new Date(a.finalizedAt ?? a.scheduledAt).getTime(),
    )
    .slice(0, 4)

  const hour = new Date().getHours()
  const greeting =
    hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches'
  const firstName = user?.name.split(' ')[0] ?? ''

  return (
    <div className="animate-rise">
      <PageHeader
        title={`${greeting}, ${firstName}`}
        description={
          hasRole('referee')
            ? 'Tus partidos asignados y el pulso de la jornada.'
            : 'El pulso de tu liga: calendario, tabla y estadísticas en un solo lugar.'
        }
        actions={
          <>
            {!online ? (
              <Badge variant="warning" className="h-9 px-3">
                <WifiOff className="size-3.5" /> Sin señal
              </Badge>
            ) : null}
            {hasRole('superadmin', 'organizer') ? (
              <Button onClick={() => navigate('/torneos')}>
                <Plus className="size-4" /> Nuevo torneo
              </Button>
            ) : null}
            <Button variant="outline" onClick={() => navigate('/partidos')}>
              <CalendarDays className="size-4" /> Ver calendario
            </Button>
          </>
        }
      />

      {isError && !data ? (
        <Card className="mb-6 border-amber-300 bg-amber-50">
          <CardContent className="flex flex-col items-start gap-2 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <CloudOff className="mt-0.5 size-5 text-amber-700" />
              <div>
                <p className="text-sm font-semibold text-amber-900">
                  Sin conexión y sin datos guardados
                </p>
                <p className="text-xs text-amber-800/70">
                  Abre el panel una vez con internet para habilitar el modo
                  cancha.
                </p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              Reintentar
            </Button>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[1.55fr_1fr]">
        {nextMatch ? (
          <div className="relative overflow-hidden rounded-3xl bg-pitch-950 p-5 text-white shadow-lift sm:p-7">
            <div
              className="pitch-lines absolute inset-0 opacity-50"
              aria-hidden
            />
            <div
              className="absolute -right-16 -top-16 size-64 rounded-full bg-lime-accent/15 blur-2xl"
              aria-hidden
            />

            <div className="relative flex items-center justify-between">
              <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-lime-accent">
                <span className="animate-pulse-dot size-1.5 rounded-full bg-lime-accent" />
                Próximo partido
              </div>
              <Badge
                variant={
                  nextMatch.status.code === 'live' ? 'danger' : 'outline'
                }
                className={
                  nextMatch.status.code === 'live'
                    ? ''
                    : 'border-white/20 text-white/70'
                }
              >
                {nextMatch.status.code === 'live'
                  ? 'En vivo'
                  : `Jornada ${nextMatch.round}`}
              </Badge>
            </div>

            <p className="relative mt-1 text-xs text-white/40">
              {nextMatch.tournament?.name} · {nextMatch.tournament?.season}
            </p>

            <div className="relative mt-6 flex items-center justify-between gap-3">
              <div className="flex flex-1 flex-col items-center gap-2 text-center sm:flex-row sm:text-left">
                <TeamCrest
                  name={nextMatch.homeTeam.name}
                  color={nextMatch.homeTeam.color}
                  size="lg"
                />
                <div>
                  <p className="font-display text-lg font-semibold leading-tight sm:text-xl">
                    {nextMatch.homeTeam.name}
                  </p>
                  <p className="text-[11px] uppercase tracking-wider text-white/40">
                    Local
                  </p>
                </div>
              </div>

              <div className="shrink-0 text-center">
                <p className="font-display text-3xl font-bold tracking-[0.15em] text-lime-accent sm:text-4xl">
                  {nextMatch.status.code === 'live'
                    ? `${nextMatch.homeScore} – ${nextMatch.awayScore}`
                    : 'VS'}
                </p>
                <p className="mt-1 text-[11px] text-white/50">
                  {formatTime(nextMatch.scheduledAt)}
                </p>
              </div>

              <div className="flex flex-1 flex-col items-center gap-2 text-center sm:flex-row-reverse sm:text-right">
                <TeamCrest
                  name={nextMatch.awayTeam.name}
                  color={nextMatch.awayTeam.color}
                  size="lg"
                />
                <div>
                  <p className="font-display text-lg font-semibold leading-tight sm:text-xl">
                    {nextMatch.awayTeam.name}
                  </p>
                  <p className="text-[11px] uppercase tracking-wider text-white/40">
                    Visita
                  </p>
                </div>
              </div>
            </div>

            <div className="relative mt-6 flex flex-col gap-3 border-t border-white/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-white/50">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays className="size-3.5" />
                  {formatDateTime(nextMatch.scheduledAt)}
                </span>
                {nextMatch.venue ? (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="size-3.5" />
                    {nextMatch.venue.name}
                  </span>
                ) : null}
              </div>
              <Button
                variant="accent"
                size="sm"
                onClick={() => navigate(`/partidos/${nextMatch.id}`)}
              >
                {hasRole('referee') ? 'Abrir planilla' : 'Ver partido'}
                <ArrowRight className="size-4" />
              </Button>
            </div>
          </div>
        ) : (
          <Card className="flex flex-col items-center justify-center gap-3 p-8 text-center">
            <div className="grid size-12 place-items-center rounded-2xl bg-pitch-100 text-pitch-600">
              <Trophy className="size-6" />
            </div>
            <div>
              <h3 className="font-display text-lg font-semibold">
                Sin partidos próximos
              </h3>
              <p className="mt-1 text-sm text-pitch-800/55">
                {hasRole('referee')
                  ? 'Aún no tienes partidos asignados. El organizador los asignará pronto.'
                  : 'Genera el calendario de un torneo para comenzar la temporada.'}
              </p>
            </div>
            <Button
              variant="soft"
              size="sm"
              onClick={() => navigate('/torneos')}
            >
              Ir a torneos <ChevronRight className="size-4" />
            </Button>
          </Card>
        )}

        <div className="grid grid-cols-2 gap-4">
          <StatTile
            icon={<Trophy className="size-4" />}
            label="Torneos"
            value={tournaments.length}
            hint={`${tournaments.filter((t) => t.status === 'active').length} activos`}
          />
          <StatTile
            icon={<CalendarDays className="size-4" />}
            label="Partidos"
            value={matches.length}
            hint={`${matches.filter((m) => m.status.code === 'finalized').length} finalizados`}
          />
          <StatTile
            icon={<Users className="size-4" />}
            label="Equipos"
            value={activeTournament?._count?.teams ?? standings.length}
            hint={activeTournament?.category?.name ?? 'Sin categoría'}
          />
          <StatTile
            icon={<Flame className="size-4" />}
            label="Goles"
            value={standings.reduce((total, row) => total + row.goalsFor, 0)}
            hint="En la tabla actual"
          />
        </div>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1.55fr_1fr]">
        <div className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Últimos resultados</CardTitle>
                <p className="mt-1 text-xs text-pitch-800/50">
                  {hasRole('referee')
                    ? 'Partidos que has arbitrado'
                    : (activeTournament?.name ?? 'Sin torneo activo')}
                </p>
              </div>
              <Link
                to="/partidos"
                className="inline-flex items-center gap-1 text-xs font-semibold text-pitch-600 hover:text-pitch-800"
              >
                Ver todo <ArrowRight className="size-3.5" />
              </Link>
            </CardHeader>
            <CardContent className="space-y-1.5">
              {recent.length === 0 ? (
                <EmptyState
                  icon={<CalendarDays className="size-5" />}
                  title="Todavía no hay resultados"
                  description="Cuando finalice el primer partido aparecerá aquí, con la tabla actualizada al instante."
                />
              ) : (
                recent.map((match) => (
                  <Link
                    key={match.id}
                    to={`/partidos/${match.id}`}
                    className="flex items-center gap-3 rounded-2xl px-2 py-2.5 transition hover:bg-pitch-50"
                  >
                    <TeamCrest
                      name={match.homeTeam.name}
                      color={match.homeTeam.color}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {match.homeTeam.shortName ?? match.homeTeam.name}{' '}
                        <span className="text-pitch-800/40">vs</span>{' '}
                        {match.awayTeam.shortName ?? match.awayTeam.name}
                      </p>
                      <p className="text-[11px] text-pitch-800/45">
                        Jornada {match.round} ·{' '}
                        {relativeTime(match.finalizedAt ?? match.scheduledAt)}
                      </p>
                    </div>
                    <span className="rounded-lg bg-pitch-900 px-2.5 py-1 font-display text-sm font-bold text-white">
                      {match.homeScore} – {match.awayScore}
                    </span>
                    <ChevronRight className="size-4 text-pitch-800/25" />
                  </Link>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Próximos partidos</CardTitle>
                <p className="mt-1 text-xs text-pitch-800/50">
                  Sigue la jornada y prepara la próxima fecha.
                </p>
              </div>
              <Link
                to="/partidos"
                className="inline-flex items-center gap-1 text-xs font-semibold text-pitch-600 hover:text-pitch-800"
              >
                Calendario <ArrowRight className="size-3.5" />
              </Link>
            </CardHeader>
            <CardContent className="space-y-1.5">
              {laterMatches.length === 0 ? (
                <p className="px-2 pb-1 text-sm text-pitch-800/50">
                  No hay más partidos programados por ahora.
                </p>
              ) : (
                laterMatches.map((match) => (
                  <Link
                    key={match.id}
                    to={`/partidos/${match.id}`}
                    className="flex items-center gap-3 rounded-2xl px-2 py-2.5 transition hover:bg-pitch-50"
                  >
                    <TeamCrest
                      name={match.homeTeam.name}
                      color={match.homeTeam.color}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {match.homeTeam.shortName ?? match.homeTeam.name}{' '}
                        <span className="text-pitch-800/40">vs</span>{' '}
                        {match.awayTeam.shortName ?? match.awayTeam.name}
                      </p>
                      <p className="text-[11px] text-pitch-800/45">
                        {formatDate(match.scheduledAt)} ·{' '}
                        {formatTime(match.scheduledAt)} · Jornada {match.round}
                      </p>
                      <p className="truncate text-[11px] text-pitch-800/35">
                        {match.tournament?.name}
                      </p>
                    </div>
                    {match.status.code === 'live' ? (
                      <Badge variant="danger">En vivo</Badge>
                    ) : (
                      <ChevronRight className="size-4 text-pitch-800/25" />
                    )}
                  </Link>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Tabla</CardTitle>
              {activeTournament ? (
                <Link
                  to={`/torneos/${activeTournament.id}`}
                  className="text-xs font-semibold text-pitch-600 hover:text-pitch-800"
                >
                  Detalle
                </Link>
              ) : null}
            </CardHeader>
            <CardContent>
              {standings.length === 0 ? (
                <p className="pb-2 text-sm text-pitch-800/50">
                  Sin equipos registrados todavía.
                </p>
              ) : (
                <div className="space-y-1">
                  {standings.slice(0, 5).map((row) => (
                    <div
                      key={row.teamId}
                      className="flex items-center gap-2.5 rounded-xl px-1.5 py-1.5"
                    >
                      <span className="w-4 text-center font-display text-xs font-bold text-pitch-800/40">
                        {row.position}
                      </span>
                      <span
                        className="size-2.5 rounded-full"
                        style={{ backgroundColor: row.color ?? '#25694b' }}
                      />
                      <span className="min-w-0 flex-1 truncate text-sm">
                        {row.team}
                      </span>
                      <span className="text-xs text-pitch-800/45">
                        {row.played} PJ
                      </span>
                      <span className="w-6 text-right font-display text-sm font-bold">
                        {row.points}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Goleadores</CardTitle>
            </CardHeader>
            <CardContent>
              {topScorers.length === 0 ? (
                <p className="pb-2 text-sm text-pitch-800/50">
                  Los goles registrados aparecerán aquí.
                </p>
              ) : (
                <div className="space-y-1">
                  {topScorers.map((scorer, index) => (
                    <div
                      key={scorer.playerId}
                      className="flex items-center gap-2.5 rounded-xl px-1.5 py-1.5"
                    >
                      <span className="w-4 text-center font-display text-xs font-bold text-pitch-800/40">
                        {index + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm">
                          {scorer.name}
                        </span>
                        <span className="block truncate text-[11px] text-pitch-800/45">
                          {scorer.team}
                        </span>
                      </span>
                      <span className="rounded-full bg-lime-accent/50 px-2 py-0.5 text-xs font-bold text-pitch-900">
                        {scorer.goals}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Card className="mt-6 overflow-hidden border-pitch-900/10 bg-white">
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex items-start gap-3">
            <div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-lime-accent/40 text-pitch-900">
              <Download className="size-5" />
            </div>
            <div>
              <p className="font-display text-base font-semibold">
                Lleva Silbato a la cancha
              </p>
              <p className="mt-0.5 max-w-lg text-xs leading-relaxed text-pitch-800/55">
                Instala la app desde el menú del navegador. Una vez abierta con
                internet, funciona sin señal y sincroniza los eventos al volver.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <OfflinePill />
            <Badge variant="success">PWA lista</Badge>
          </div>
        </div>
      </Card>
    </div>
  )
}

function StatTile({
  icon,
  label,
  value,
  hint,
}: {
  icon: React.ReactNode
  label: string
  value: number
  hint: string
}) {
  return (
    <Card className="flex flex-col justify-between p-4 transition hover:-translate-y-0.5 hover:shadow-lift sm:p-5">
      <div className="flex items-center justify-between">
        <span className="grid size-8 place-items-center rounded-xl bg-pitch-100 text-pitch-700">
          {icon}
        </span>
        <span className="font-display text-3xl font-bold tracking-tight text-ink">
          {value}
        </span>
      </div>
      <div className="mt-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-pitch-800/50">
          {label}
        </p>
        <p className="mt-0.5 truncate text-[11px] text-pitch-800/40">{hint}</p>
      </div>
    </Card>
  )
}
