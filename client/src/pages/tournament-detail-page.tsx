import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  BarChart3,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Flag,
  MapPin,
  Plus,
  RefreshCw,
  Shield,
  Table2,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { PageLoader, EmptyState, TeamCrest } from '@/components/ui/feedback'
import { Badge, statusBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog } from '@/components/ui/dialog'
import { Field, Input, Select } from '@/components/ui/input'
import { Table, TableWrap, Td, Th } from '@/components/ui/table'
import { api, errorMessage } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import type {
  Match,
  Player,
  StandingRow,
  Stats,
  Team,
  Tournament,
} from '@/lib/types'
import { useCachedQuery } from '@/lib/use-cached-query'
import {
  formatDate,
  formatDateTime,
  formatTime,
} from '@/lib/utils'
import { toast } from 'sonner'

type Detail = {
  tournament: Tournament
  teams: Team[]
  matches: Match[]
  standings: StandingRow[]
  stats: Stats
}

async function fetchDetail(id: string): Promise<Detail> {
  const [tournament, teams, matches, standings, stats] = await Promise.all([
    api.get<Tournament>(`/tournaments/${id}`).then((res) => res.data),
    api.get<Team[]>(`/tournaments/${id}/teams`).then((res) => res.data),
    api.get<Match[]>(`/tournaments/${id}/matches`).then((res) => res.data),
    api.get<StandingRow[]>(`/tournaments/${id}/standings`).then((res) => res.data),
    api.get<Stats>(`/tournaments/${id}/stats`).then((res) => res.data),
  ])
  return { tournament, teams, matches, standings, stats }
}

type Tab = 'tabla' | 'calendario' | 'equipos' | 'stats'

const TABS: { id: Tab; label: string; icon: typeof Table2 }[] = [
  { id: 'tabla', label: 'Tabla', icon: Table2 },
  { id: 'calendario', label: 'Calendario', icon: CalendarDays },
  { id: 'equipos', label: 'Equipos', icon: Users },
  { id: 'stats', label: 'Estadísticas', icon: BarChart3 },
]

export function TournamentDetailPage() {
  const { id = '' } = useParams()
  const { hasRole } = useAuth()
  const queryClient = useQueryClient()
  const [tab, setTab] = useState<Tab>('tabla')
  const [teamOpen, setTeamOpen] = useState(false)
  const [playerOpen, setPlayerOpen] = useState(false)
  const [selectedTeam, setSelectedTeam] = useState<Team | null>(null)
  const [teamForm, setTeamForm] = useState({
    name: '',
    shortName: '',
    color: '#25694b',
    coachName: '',
  })
  const [playerForm, setPlayerForm] = useState({
    teamId: '',
    firstName: '',
    lastName: '',
    jerseyNumber: '',
    position: 'Mediocampista',
  })
  const [error, setError] = useState('')

  const { data, isLoading } = useCachedQuery<Detail>(
    `tournament-${id}`,
    () => fetchDetail(id),
  )

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: [`tournament-${id}`] })
    void queryClient.invalidateQueries({ queryKey: ['overview'] })
    void queryClient.invalidateQueries({ queryKey: ['tournaments'] })
  }

  const generateFixture = useMutation({
    mutationFn: async () =>
      api.post(`/tournaments/${id}/fixture`).then((res) => res.data),
    onSuccess: () => {
      toast.success('Calendario generado')
      invalidate()
    },
    onError: (err) => toast.error(errorMessage(err)),
  })

  const createTeam = useMutation({
    mutationFn: async () => api.post(`/tournaments/${id}/teams`, teamForm),
    onSuccess: () => {
      toast.success('Equipo registrado')
      setTeamOpen(false)
      setTeamForm({ name: '', shortName: '', color: '#25694b', coachName: '' })
      invalidate()
      void queryClient.invalidateQueries({ queryKey: ['teams'] })
    },
    onError: (err) => setError(errorMessage(err)),
  })

  const createPlayer = useMutation({
    mutationFn: async () =>
      api.post(`/teams/${playerForm.teamId}/players`, {
        firstName: playerForm.firstName,
        lastName: playerForm.lastName,
        jerseyNumber: playerForm.jerseyNumber
          ? Number(playerForm.jerseyNumber)
          : undefined,
        position: playerForm.position,
      }),
    onSuccess: () => {
      toast.success('Jugador agregado')
      setPlayerOpen(false)
      setPlayerForm({
        teamId: '',
        firstName: '',
        lastName: '',
        jerseyNumber: '',
        position: 'Mediocampista',
      })
      invalidate()
      void queryClient.invalidateQueries({ queryKey: ['team'] })
    },
    onError: (err) => setError(errorMessage(err)),
  })

  if (isLoading) return <PageLoader label="Cargando torneo…" />
  if (!data) {
    return (
      <EmptyState
        icon={<Trophy className="size-6" />}
        title="Torneo no disponible"
        description="No se pudo cargar la información. Revisa la conexión e intenta de nuevo."
        action={
          <Button variant="outline" onClick={() => window.location.reload()}>
            Reintentar
          </Button>
        }
      />
    )
  }

  const { tournament, teams, matches, standings, stats } = data
  const canManage = hasRole('superadmin', 'organizer')
  const rounds = [...new Set(matches.map((match) => match.round))].sort(
    (a, b) => a - b,
  )
  const hasFinalized = matches.some((match) => match.status.code === 'finalized')

  return (
    <div className="animate-rise">
      <Link
        to="/torneos"
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-pitch-800/50 transition hover:text-pitch-800"
      >
        <ArrowLeft className="size-3.5" /> Torneos
      </Link>

      <div className="relative overflow-hidden rounded-3xl bg-pitch-950 p-5 text-white shadow-lift sm:p-7">
        <div className="pitch-lines absolute inset-0 opacity-40" aria-hidden />
        <div
          className="absolute -right-20 -top-24 size-72 rounded-full bg-lime-accent/15 blur-3xl"
          aria-hidden
        />

        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-white/10 text-lime-accent">
                {tournament.category?.name}
              </Badge>
              <Badge variant="outline" className="border-white/20 text-white/60">
                {tournament.season}
              </Badge>
              <Badge
                variant={tournament.status === 'active' ? 'success' : 'outline'}
              >
                {tournament.status === 'active' ? 'En curso' : tournament.status}
              </Badge>
            </div>
            <h1 className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-4xl">
              {tournament.name}
            </h1>
            <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/50">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="size-3.5" />
                {formatDate(tournament.startDate)} —{' '}
                {formatDate(tournament.endDate)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users className="size-3.5" />
                {teams.length} equipos
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Flag className="size-3.5" />
                {matches.length} partidos
              </span>
            </p>
          </div>

          {canManage ? (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                className="border-white/20 bg-white/5 text-white hover:bg-white/10"
                onClick={() => {
                  setError('')
                  setTeamOpen(true)
                }}
              >
                <Plus className="size-4" /> Equipo
              </Button>
              <Button
                variant="accent"
                loading={generateFixture.isPending}
                disabled={hasFinalized}
                title={
                  hasFinalized
                    ? 'No se puede regenerar con partidos finalizados'
                    : undefined
                }
                onClick={() => generateFixture.mutate()}
              >
                <RefreshCw className="size-4" />
                {matches.length > 0 ? 'Regenerar calendario' : 'Generar calendario'}
              </Button>
            </div>
          ) : null}
        </div>
      </div>

      <div className="scrollbar-thin mt-5 flex gap-1 overflow-x-auto rounded-full border border-pitch-900/10 bg-white p-1">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition ${
              tab === item.id
                ? 'bg-pitch-900 text-white shadow-sm'
                : 'text-pitch-800/55 hover:bg-pitch-50 hover:text-pitch-900'
            }`}
          >
            <item.icon className="size-4" />
            {item.label}
          </button>
        ))}
      </div>

      <div className="mt-5">
        {tab === 'tabla' ? (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Tabla general</CardTitle>
                <p className="mt-1 text-xs text-pitch-800/50">
                  3 puntos por victoria · 1 por empate · orden por diferencia de goles
                </p>
              </div>
              <Badge variant="outline">En vivo</Badge>
            </CardHeader>
            <CardContent>
              {standings.length === 0 ? (
                <EmptyState
                  icon={<Table2 className="size-5" />}
                  title="Sin equipos"
                  description="Registra equipos y genera el calendario para ver la tabla."
                />
              ) : (
                <TableWrap>
                  <Table>
                    <thead>
                      <tr>
                        <Th className="w-10">#</Th>
                        <Th>Equipo</Th>
                        <Th className="text-center">PJ</Th>
                        <Th className="text-center">G</Th>
                        <Th className="text-center">E</Th>
                        <Th className="text-center">P</Th>
                        <Th className="text-center">GF</Th>
                        <Th className="text-center">GC</Th>
                        <Th className="text-center">DG</Th>
                        <Th className="text-center">PTS</Th>
                      </tr>
                    </thead>
                    <tbody>
                      {standings.map((row) => (
                        <tr key={row.teamId} className="hover:bg-pitch-50/60">
                          <Td>
                            <span
                              className={`inline-grid size-7 place-items-center rounded-lg font-display text-xs font-bold ${
                                row.position <= 4
                                  ? 'bg-pitch-900 text-lime-accent'
                                  : 'bg-pitch-100 text-pitch-700'
                              }`}
                            >
                              {row.position}
                            </span>
                          </Td>
                          <Td>
                            <div className="flex items-center gap-2.5">
                              <TeamCrest
                                name={row.team}
                                color={row.color}
                                size="sm"
                              />
                              <span className="font-medium">{row.team}</span>
                            </div>
                          </Td>
                          <Td className="text-center">{row.played}</Td>
                          <Td className="text-center">{row.won}</Td>
                          <Td className="text-center">{row.drawn}</Td>
                          <Td className="text-center">{row.lost}</Td>
                          <Td className="text-center">{row.goalsFor}</Td>
                          <Td className="text-center">{row.goalsAgainst}</Td>
                          <Td className="text-center">
                            {row.goalDifference > 0 ? '+' : ''}
                            {row.goalDifference}
                          </Td>
                          <Td className="text-center">
                            <span className="font-display text-base font-bold">
                              {row.points}
                            </span>
                          </Td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </TableWrap>
              )}
            </CardContent>
          </Card>
        ) : null}

        {tab === 'calendario' ? (
          <div className="space-y-5">
            {matches.length === 0 ? (
              <EmptyState
                icon={<CalendarDays className="size-5" />}
                title="Calendario vacío"
                description={
                  canManage
                    ? 'Con al menos 2 equipos puedes generar el round robin completo.'
                    : 'El organizador aún no ha generado el calendario.'
                }
                action={
                  canManage ? (
                    <Button
                      size="sm"
                      loading={generateFixture.isPending}
                      onClick={() => generateFixture.mutate()}
                    >
                      <RefreshCw className="size-4" /> Generar calendario
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              rounds.map((round) => (
                <Card key={round}>
                  <CardHeader className="flex flex-row items-center justify-between py-4">
                    <div className="flex items-center gap-2.5">
                      <span className="grid size-8 place-items-center rounded-lg bg-pitch-900 font-display text-xs font-bold text-lime-accent">
                        {String(round).padStart(2, '0')}
                      </span>
                      <CardTitle className="text-base">Jornada {round}</CardTitle>
                    </div>
                    <span className="text-[11px] text-pitch-800/45">
                      {matches.filter((match) => match.round === round).length} partidos
                    </span>
                  </CardHeader>
                  <CardContent className="space-y-1.5">
                    {matches
                      .filter((match) => match.round === round)
                      .map((match) => (
                        <Link
                          key={match.id}
                          to={`/partidos/${match.id}`}
                          className="group flex flex-col gap-2 rounded-2xl border border-transparent px-2 py-2.5 transition hover:border-pitch-900/8 hover:bg-pitch-50 sm:flex-row sm:items-center sm:gap-4"
                        >
                          <div className="w-24 shrink-0 text-[11px] text-pitch-800/45">
                            {formatDateTime(match.scheduledAt)}
                          </div>
                          <div className="flex flex-1 items-center gap-2">
                            <span className="hidden min-w-0 flex-1 truncate text-right text-sm font-medium sm:block">
                              {match.homeTeam.name}
                            </span>
                            <TeamCrest
                              name={match.homeTeam.name}
                              color={match.homeTeam.color}
                              size="sm"
                            />
                            <span
                              className={`mx-1 shrink-0 rounded-lg px-2.5 py-1 font-display text-sm font-bold ${
                                match.status.code === 'finalized'
                                  ? 'bg-pitch-900 text-white'
                                  : 'bg-pitch-100 text-pitch-700'
                              }`}
                            >
                              {match.status.code === 'finalized'
                                ? `${match.homeScore} – ${match.awayScore}`
                                : formatTime(match.scheduledAt)}
                            </span>
                            <TeamCrest
                              name={match.awayTeam.name}
                              color={match.awayTeam.color}
                              size="sm"
                            />
                            <span className="hidden min-w-0 flex-1 truncate text-sm font-medium sm:block">
                              {match.awayTeam.name}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 sm:w-40 sm:justify-end">
                            {match.venue ? (
                              <span className="hidden items-center gap-1 truncate text-[11px] text-pitch-800/45 lg:flex">
                                <MapPin className="size-3" />
                                {match.venue.name}
                              </span>
                            ) : null}
                            {statusBadge(match.status.code)}
                            <ChevronRight className="size-4 text-pitch-800/25 transition group-hover:translate-x-0.5" />
                          </div>
                        </Link>
                      ))}
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        ) : null}

        {tab === 'equipos' ? (
          <div>
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm text-pitch-800/55">
                {teams.length} equipos · {teams.reduce((count, team) => count + (team._count?.players ?? 0), 0)} jugadores
              </p>
              {canManage ? (
                <Button
                  size="sm"
                  variant="soft"
                  onClick={() => {
                    setError('')
                    setTeamOpen(true)
                  }}
                >
                  <Plus className="size-4" /> Agregar equipo
                </Button>
              ) : null}
            </div>
            {teams.length === 0 ? (
              <EmptyState
                icon={<Shield className="size-5" />}
                title="Sin equipos"
                description="Agrega al menos dos equipos para poder generar el calendario."
              />
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {teams.map((team) => (
                  <TeamCard
                    key={team.id}
                    team={team}
                    canManage={canManage}
                    onAddPlayer={() => {
                      setSelectedTeam(team)
                      setPlayerForm((current) => ({ ...current, teamId: team.id }))
                      setError('')
                      setPlayerOpen(true)
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        ) : null}

        {tab === 'stats' ? (
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Tabla de goleo</CardTitle>
                <p className="mt-1 text-xs text-pitch-800/50">
                  Goles y penales registrados por la mesa arbitral
                </p>
              </CardHeader>
              <CardContent>
                {stats.topScorers.length === 0 ? (
                  <p className="pb-2 text-sm text-pitch-800/50">
                    Aún no hay goles registrados.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {stats.topScorers.map((scorer, index) => (
                      <div
                        key={scorer.playerId}
                        className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-pitch-50"
                      >
                        <span
                          className={`grid size-7 place-items-center rounded-lg font-display text-xs font-bold ${
                            index === 0
                              ? 'bg-lime-accent text-pitch-950'
                              : 'bg-pitch-100 text-pitch-700'
                          }`}
                        >
                          {index + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">
                            {scorer.name}
                          </p>
                          <p className="truncate text-[11px] text-pitch-800/45">
                            {scorer.team}
                          </p>
                        </div>
                        <span className="font-display text-lg font-bold">
                          {scorer.goals}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Disciplina</CardTitle>
                <p className="mt-1 text-xs text-pitch-800/50">
                  Tarjetas acumuladas en el torneo
                </p>
              </CardHeader>
              <CardContent>
                {stats.cards.length === 0 ? (
                  <p className="pb-2 text-sm text-pitch-800/50">
                    Sin tarjetas registradas.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {stats.cards.map((card) => (
                      <div
                        key={card.playerId}
                        className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-pitch-50"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{card.name}</p>
                          <p className="truncate text-[11px] text-pitch-800/45">
                            {card.team}
                          </p>
                        </div>
                        {card.yellow > 0 ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-1 text-xs font-bold text-amber-800">
                            <span className="h-3 w-2 rounded-[2px] bg-amber-400" />
                            {card.yellow}
                          </span>
                        ) : null}
                        {card.red > 0 ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-red-100 px-2 py-1 text-xs font-bold text-red-700">
                            <span className="h-3 w-2 rounded-[2px] bg-red-500" />
                            {card.red}
                          </span>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        ) : null}
      </div>

      <Dialog
        open={teamOpen}
        onClose={() => setTeamOpen(false)}
        title="Agregar equipo"
        description="El nombre debe ser único dentro del torneo."
        footer={
          <>
            <Button variant="ghost" onClick={() => setTeamOpen(false)}>
              Cancelar
            </Button>
            <Button
              loading={createTeam.isPending}
              onClick={() => {
                setError('')
                if (!teamForm.name.trim()) {
                  setError('Escribe el nombre del equipo')
                  return
                }
                createTeam.mutate()
              }}
            >
              Guardar equipo
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Nombre">
            <Input
              value={teamForm.name}
              onChange={(event) =>
                setTeamForm({ ...teamForm, name: event.target.value })
              }
              placeholder="Deportivo Cóndores"
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Abreviatura" hint="3 letras para el marcador">
              <Input
                maxLength={4}
                value={teamForm.shortName}
                onChange={(event) =>
                  setTeamForm({
                    ...teamForm,
                    shortName: event.target.value.toUpperCase(),
                  })
                }
                placeholder="CON"
              />
            </Field>
            <Field label="Color">
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={teamForm.color}
                  onChange={(event) =>
                    setTeamForm({ ...teamForm, color: event.target.value })
                  }
                  className="size-11 cursor-pointer rounded-xl border border-pitch-900/15 bg-white p-1"
                />
                <Input
                  value={teamForm.color}
                  onChange={(event) =>
                    setTeamForm({ ...teamForm, color: event.target.value })
                  }
                />
              </div>
            </Field>
          </div>
          <Field label="Director técnico (opcional)">
            <Input
              value={teamForm.coachName}
              onChange={(event) =>
                setTeamForm({ ...teamForm, coachName: event.target.value })
              }
              placeholder="Jorge Peña"
            />
          </Field>
          {error ? (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          ) : null}
        </div>
      </Dialog>

      <Dialog
        open={playerOpen}
        onClose={() => setPlayerOpen(false)}
        title="Agregar jugador"
        description={selectedTeam ? `Plantilla de ${selectedTeam.name}` : undefined}
        footer={
          <>
            <Button variant="ghost" onClick={() => setPlayerOpen(false)}>
              Cancelar
            </Button>
            <Button
              loading={createPlayer.isPending}
              onClick={() => {
                setError('')
                if (!playerForm.firstName || !playerForm.lastName) {
                  setError('Nombre y apellido son obligatorios')
                  return
                }
                createPlayer.mutate()
              }}
            >
              Guardar jugador
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Equipo">
            <Select
              value={playerForm.teamId}
              onChange={(event) =>
                setPlayerForm({ ...playerForm, teamId: event.target.value })
              }
            >
              <option value="">Selecciona…</option>
              {teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nombre">
              <Input
                value={playerForm.firstName}
                onChange={(event) =>
                  setPlayerForm({ ...playerForm, firstName: event.target.value })
                }
                placeholder="Miguel"
              />
            </Field>
            <Field label="Apellido">
              <Input
                value={playerForm.lastName}
                onChange={(event) =>
                  setPlayerForm({ ...playerForm, lastName: event.target.value })
                }
                placeholder="Hernández"
              />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Dorsal">
              <Input
                type="number"
                min={0}
                max={99}
                value={playerForm.jerseyNumber}
                onChange={(event) =>
                  setPlayerForm({
                    ...playerForm,
                    jerseyNumber: event.target.value,
                  })
                }
                placeholder="10"
              />
            </Field>
            <Field label="Posición">
              <Select
                value={playerForm.position}
                onChange={(event) =>
                  setPlayerForm({ ...playerForm, position: event.target.value })
                }
              >
                {['Portero', 'Defensa', 'Mediocampista', 'Delantero'].map(
                  (position) => (
                    <option key={position} value={position}>
                      {position}
                    </option>
                  ),
                )}
              </Select>
            </Field>
          </div>
          {error ? (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          ) : null}
        </div>
      </Dialog>
    </div>
  )
}

function TeamCard({
  team,
  canManage,
  onAddPlayer,
}: {
  team: Team
  canManage: boolean
  onAddPlayer: () => void
}) {
  const [open, setOpen] = useState(false)
  const { data } = useQuery({
    queryKey: ['team', team.id],
    queryFn: async () =>
      (await api.get<Team & { players: Player[] }>(`/teams/${team.id}`)).data,
    enabled: open,
  })

  return (
    <Card className="overflow-hidden">
      <div className="flex items-start gap-3 p-4 sm:p-5">
        <TeamCrest name={team.name} color={team.color} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="truncate font-display text-lg font-semibold leading-tight">
                {team.name}
              </h3>
              <p className="mt-0.5 text-xs text-pitch-800/50">
                {team.coachName ? `DT ${team.coachName}` : 'Sin director técnico'}
              </p>
            </div>
            <Badge variant="outline">{team.shortName ?? '—'}</Badge>
          </div>
          <div className="mt-2 flex items-center gap-3 text-[11px] text-pitch-800/45">
            <span className="inline-flex items-center gap-1">
              <Users className="size-3.5" /> {team._count?.players ?? 0} jugadores
            </span>
            <span
              className="size-3 rounded-full border border-white shadow-sm"
              style={{ backgroundColor: team.color ?? '#25694b' }}
            />
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-pitch-900/8 bg-pitch-50/50 px-4 py-2">
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="inline-flex items-center gap-1 text-xs font-semibold text-pitch-700"
        >
          <ChevronDown
            className={`size-3.5 transition ${open ? 'rotate-180' : ''}`}
          />
          {open ? 'Ocultar plantilla' : 'Ver plantilla'}
        </button>
        {canManage ? (
          <button
            type="button"
            onClick={onAddPlayer}
            className="inline-flex items-center gap-1 text-xs font-semibold text-pitch-600 hover:text-pitch-900"
          >
            <UserPlus className="size-3.5" /> Jugador
          </button>
        ) : null}
      </div>

      {open ? (
        <div className="border-t border-pitch-900/8 px-4 py-3">
          {!data ? (
            <p className="py-2 text-xs text-pitch-800/45">Cargando plantilla…</p>
          ) : data.players.length === 0 ? (
            <p className="py-2 text-xs text-pitch-800/45">
              Sin jugadores registrados.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
              {data.players.map((player) => (
                <div
                  key={player.id}
                  className="flex items-center gap-2 rounded-lg px-1.5 py-1 text-xs"
                >
                  <span className="grid size-6 shrink-0 place-items-center rounded-md bg-pitch-100 font-display font-bold text-pitch-700">
                    {player.jerseyNumber ?? '—'}
                  </span>
                  <span className="truncate">
                    {player.firstName} {player.lastName}
                  </span>
                  <span className="ml-auto shrink-0 text-[10px] text-pitch-800/35">
                    {player.position}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}
    </Card>
  )
}
