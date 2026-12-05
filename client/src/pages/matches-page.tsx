import { useQuery } from '@tanstack/react-query'
import {
  CalendarDays,
  ChevronRight,
  MapPin,
  SlidersHorizontal,
  Users,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/layout/app-shell'
import { Badge, statusBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState, PageLoader, TeamCrest } from '@/components/ui/feedback'
import { Select } from '@/components/ui/input'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import type { Match, Tournament } from '@/lib/types'
import { useCachedQuery } from '@/lib/use-cached-query'
import { formatDate, formatTime } from '@/lib/utils'

export function MatchesPage() {
  const { user, hasRole } = useAuth()
  const [tournamentId, setTournamentId] = useState('')
  const [status, setStatus] = useState('')

  const { data: matches, isLoading } = useCachedQuery<Match[]>(
    'matches',
    async () => (await api.get<Match[]>('/matches')).data,
  )

  const { data: tournaments = [] } = useQuery({
    queryKey: ['tournaments'],
    queryFn: async () => (await api.get<Tournament[]>('/tournaments')).data,
  })

  const filtered = useMemo(() => {
    let list = matches ?? []
    if (hasRole('referee')) {
      list = list.filter((match) => match.referee?.id === user?.id)
    }
    if (tournamentId) {
      list = list.filter((match) => match.tournamentId === tournamentId)
    }
    if (status) {
      list = list.filter((match) => match.status.code === status)
    }
    return [...list].sort(
      (a, b) =>
        new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime(),
    )
  }, [matches, tournamentId, status, hasRole, user?.id])

  const grouped = useMemo(() => {
    const groups = new Map<string, Match[]>()
    for (const match of filtered) {
      const key = new Date(match.scheduledAt).toISOString().slice(0, 10)
      groups.set(key, [...(groups.get(key) ?? []), match])
    }
    return [...groups.entries()]
  }, [filtered])

  if (isLoading) return <PageLoader label="Cargando partidos…" />

  return (
    <div className="animate-rise">
      <PageHeader
        title={hasRole('referee') ? 'Mis partidos' : 'Partidos'}
        description={
          hasRole('referee')
            ? 'Abre la planilla para registrar goles, tarjetas y el resultado final.'
            : 'Calendario completo. Entra a un partido para ver la planilla y los eventos.'
        }
        actions={<Badge variant="success">{filtered.length} partidos</Badge>}
      />

      <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="inline-flex items-center gap-2 rounded-xl border border-pitch-900/10 bg-white px-3">
          <SlidersHorizontal className="size-4 text-pitch-800/40" />
          <Select
            className="border-0 bg-transparent px-0 shadow-none focus:ring-0"
            value={tournamentId}
            onChange={(event) => setTournamentId(event.target.value)}
          >
            <option value="">Todos los torneos</option>
            {tournaments.map((tournament) => (
              <option key={tournament.id} value={tournament.id}>
                {tournament.name}
              </option>
            ))}
          </Select>
        </div>
        <Select
          className="sm:max-w-48"
          value={status}
          onChange={(event) => setStatus(event.target.value)}
        >
          <option value="">Todos los estados</option>
          <option value="scheduled">Programados</option>
          <option value="live">En vivo</option>
          <option value="finalized">Finalizados</option>
        </Select>
      </div>

      {grouped.length === 0 ? (
        <EmptyState
          icon={<CalendarDays className="size-6" />}
          title="Sin partidos"
          description={
            hasRole('referee')
              ? 'No tienes partidos asignados con estos filtros.'
              : 'Genera el calendario de un torneo para ver los partidos aquí.'
          }
          action={
            <Link to="/torneos">
              <Button variant="soft" size="sm">
                Ir a torneos <ChevronRight className="size-4" />
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-6">
          {grouped.map(([date, dayMatches]) => (
            <div key={date}>
              <div className="mb-2 flex items-center gap-3 px-1">
                <p className="text-sm font-semibold text-pitch-900">
                  {formatDate(`${date}T12:00:00`)}
                </p>
                <span className="h-px flex-1 bg-pitch-900/10" />
                <span className="text-[11px] text-pitch-800/40">
                  {dayMatches.length} partidos
                </span>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {dayMatches.map((match) => (
                  <Link
                    key={match.id}
                    to={`/partidos/${match.id}`}
                    className="group rounded-2xl border border-pitch-900/10 bg-white p-4 shadow-soft transition hover:-translate-y-0.5 hover:border-pitch-500/30 hover:shadow-lift"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-[11px] font-medium text-pitch-800/45">
                        {match.tournament?.name} · J{match.round}
                      </p>
                      {statusBadge(match.status.code)}
                    </div>

                    <div className="mt-3 flex items-center gap-2">
                      <div className="flex min-w-0 flex-1 items-center gap-2">
                        <TeamCrest
                          name={match.homeTeam.name}
                          color={match.homeTeam.color}
                          size="sm"
                        />
                        <span className="truncate text-sm font-medium">
                          {match.homeTeam.name}
                        </span>
                      </div>
                      <span
                        className={`shrink-0 rounded-lg px-2.5 py-1 font-display text-sm font-bold ${
                          match.status.code === 'finalized'
                            ? 'bg-pitch-900 text-white'
                            : 'bg-pitch-100 text-pitch-800'
                        }`}
                      >
                        {match.status.code === 'finalized'
                          ? `${match.homeScore} – ${match.awayScore}`
                          : formatTime(match.scheduledAt)}
                      </span>
                      <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
                        <span className="truncate text-right text-sm font-medium">
                          {match.awayTeam.name}
                        </span>
                        <TeamCrest
                          name={match.awayTeam.name}
                          color={match.awayTeam.color}
                          size="sm"
                        />
                      </div>
                    </div>

                    <div className="mt-3 flex items-center gap-3 border-t border-pitch-900/8 pt-2.5 text-[11px] text-pitch-800/45">
                      {match.venue ? (
                        <span className="inline-flex min-w-0 items-center gap-1">
                          <MapPin className="size-3 shrink-0" />
                          <span className="truncate">{match.venue.name}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="size-3" /> Sede por definir
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Users className="size-3" />
                        {match.referee?.name ?? 'Sin árbitro'}
                      </span>
                      <ChevronRight className="ml-auto size-4 text-pitch-800/25 transition group-hover:translate-x-0.5" />
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
