import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  CalendarDays,
  ChevronRight,
  Plus,
  Trophy,
  Users,
} from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { PageHeader } from '@/components/layout/app-shell'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { EmptyState, PageLoader } from '@/components/ui/feedback'
import { Field, Input, Select } from '@/components/ui/input'
import { api, errorMessage } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import type { Category, Tournament } from '@/lib/types'
import { useCachedQuery } from '@/lib/use-cached-query'
import { formatDate } from '@/lib/utils'
import { toast } from 'sonner'

type TournamentForm = {
  name: string
  season: string
  categoryId: string
  startDate: string
  endDate: string
}

const EMPTY: TournamentForm = {
  name: '',
  season: 'Clausura 2026',
  categoryId: '',
  startDate: new Date().toISOString().slice(0, 10),
  endDate: '',
}

export function TournamentsPage() {
  const { hasRole } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState<TournamentForm>(EMPTY)
  const [error, setError] = useState('')

  const { data: tournaments, isLoading } = useCachedQuery<Tournament[]>(
    'tournaments',
    async () => (await api.get<Tournament[]>('/tournaments')).data,
  )

  const { data: categories = [] } = useQuery({
    queryKey: ['catalogs', 'categories'],
    queryFn: async () =>
      (await api.get<Category[]>('/catalogs/categories')).data,
  })

  const create = useMutation({
    mutationFn: async (payload: TournamentForm) =>
      (
        await api.post<Tournament>('/tournaments', {
          ...payload,
          categoryId: payload.categoryId || categories[0]?.id,
          startDate: new Date(`${payload.startDate}T12:00:00`).toISOString(),
          endDate: payload.endDate
            ? new Date(`${payload.endDate}T23:00:00`).toISOString()
            : undefined,
        })
      ).data,
    onSuccess: (tournament) => {
      toast.success('Torneo creado')
      setOpen(false)
      setForm(EMPTY)
      void queryClient.invalidateQueries({ queryKey: ['tournaments'] })
      void queryClient.invalidateQueries({ queryKey: ['overview'] })
      navigate(`/torneos/${tournament.id}`)
    },
    onError: (err) => setError(errorMessage(err)),
  })

  if (isLoading) return <PageLoader label="Cargando torneos…" />

  const list = tournaments ?? []

  return (
    <div className="animate-rise">
      <PageHeader
        title="Torneos"
        description="Cada torneo tiene su calendario, equipos, tabla y estadísticas."
        actions={
          hasRole('superadmin', 'organizer') ? (
            <Button onClick={() => setOpen(true)}>
              <Plus className="size-4" /> Nuevo torneo
            </Button>
          ) : null
        }
      />

      {list.length === 0 ? (
        <EmptyState
          icon={<Trophy className="size-6" />}
          title="Aún no hay torneos"
          description="Crea el primer torneo para registrar equipos, generar el calendario y comenzar la temporada."
          action={
            hasRole('superadmin', 'organizer') ? (
              <Button onClick={() => setOpen(true)}>
                <Plus className="size-4" /> Crear torneo
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((tournament) => (
            <Link
              key={tournament.id}
              to={`/torneos/${tournament.id}`}
              className="group relative overflow-hidden rounded-3xl border border-pitch-900/10 bg-white p-5 shadow-soft transition hover:-translate-y-1 hover:shadow-lift"
            >
              <div
                className="absolute -right-10 -top-10 size-32 rounded-full bg-pitch-100 opacity-70 transition group-hover:scale-110"
                aria-hidden
              />
              <div className="relative flex items-start justify-between">
                <div className="grid size-11 place-items-center rounded-2xl bg-pitch-900 text-lime-accent">
                  <Trophy className="size-5" />
                </div>
                <Badge
                  variant={
                    tournament.status === 'active'
                      ? 'success'
                      : tournament.status === 'finished'
                        ? 'default'
                        : 'danger'
                  }
                >
                  {tournament.status === 'active'
                    ? 'En curso'
                    : tournament.status === 'finished'
                      ? 'Finalizado'
                      : 'Cancelado'}
                </Badge>
              </div>

              <div className="relative mt-5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-pitch-800/45">
                  {tournament.category?.name} · {tournament.season}
                </p>
                <h3 className="mt-1 font-display text-xl font-semibold leading-tight text-ink">
                  {tournament.name}
                </h3>
              </div>

              <div className="relative mt-5 flex items-center gap-4 border-t border-pitch-900/8 pt-4 text-xs text-pitch-800/55">
                <span className="inline-flex items-center gap-1.5">
                  <Users className="size-3.5" />
                  {tournament._count?.teams ?? 0} equipos
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays className="size-3.5" />
                  {tournament._count?.matches ?? 0} partidos
                </span>
                <ChevronRight className="ml-auto size-4 text-pitch-800/30 transition group-hover:translate-x-0.5 group-hover:text-pitch-700" />
              </div>

              <p className="relative mt-2 text-[11px] text-pitch-800/40">
                Inicio {formatDate(tournament.startDate)}
                {tournament.endDate ? ` · Fin ${formatDate(tournament.endDate)}` : ''}
              </p>
            </Link>
          ))}
        </div>
      )}

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Nuevo torneo"
        description="Define la categoría y las fechas; el calendario se genera después."
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button
              loading={create.isPending}
              onClick={() => {
                setError('')
                if (!form.name.trim()) {
                  setError('Escribe el nombre del torneo')
                  return
                }
                create.mutate(form)
              }}
            >
              Crear torneo
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Nombre del torneo">
            <Input
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              placeholder="Copa Morelia 2026"
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Temporada">
              <Input
                value={form.season}
                onChange={(event) =>
                  setForm({ ...form, season: event.target.value })
                }
                placeholder="Clausura 2026"
              />
            </Field>
            <Field label="Categoría">
              <Select
                value={form.categoryId}
                onChange={(event) =>
                  setForm({ ...form, categoryId: event.target.value })
                }
              >
                <option value="">Selecciona…</option>
                {categories
                  .filter((category) => category.active)
                  .map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
              </Select>
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Inicio">
              <Input
                type="date"
                value={form.startDate}
                onChange={(event) =>
                  setForm({ ...form, startDate: event.target.value })
                }
              />
            </Field>
            <Field label="Fin (opcional)">
              <Input
                type="date"
                value={form.endDate}
                onChange={(event) =>
                  setForm({ ...form, endDate: event.target.value })
                }
              />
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
