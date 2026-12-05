import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  BookOpen,
  MapPin,
  Pencil,
  Plus,
  Tag,
  Trash2,
} from 'lucide-react'
import { useState } from 'react'
import { PageHeader } from '@/components/layout/app-shell'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog } from '@/components/ui/dialog'
import { EmptyState, PageLoader } from '@/components/ui/feedback'
import { Field, Input, Select } from '@/components/ui/input'
import { Table, TableWrap, Td, Th } from '@/components/ui/table'
import { api, errorMessage } from '@/lib/api'
import type { CatalogType } from '@/lib/types'
import { toast } from 'sonner'

const CATALOGS: {
  type: CatalogType
  label: string
  description: string
  hasCode?: boolean
  hasAddress?: boolean
  hasDescription?: boolean
}[] = [
  {
    type: 'categories',
    label: 'Categorías',
    description: 'Divisiones y ramas de la liga',
    hasDescription: true,
  },
  {
    type: 'venues',
    label: 'Sedes',
    description: 'Campos y unidades deportivas',
    hasAddress: true,
  },
  {
    type: 'event-types',
    label: 'Tipos de evento',
    description: 'Goles, tarjetas y otros incidentes',
    hasCode: true,
  },
  {
    type: 'match-statuses',
    label: 'Estados de partido',
    description: 'Ciclo de vida de un encuentro',
    hasCode: true,
  },
  {
    type: 'sanction-types',
    label: 'Tipos de sanción',
    description: 'Suspensiones y sanciones',
    hasCode: true,
  },
]

type CatalogRow = {
  id: string
  name: string
  code?: string | null
  description?: string | null
  address?: string | null
  city?: string | null
  active: boolean
}

type FormState = {
  name: string
  code: string
  description: string
  address: string
  city: string
  active: boolean
}

const EMPTY: FormState = {
  name: '',
  code: '',
  description: '',
  address: '',
  city: '',
  active: true,
}

export function AdminCatalogsPage() {
  const [activeType, setActiveType] = useState<CatalogType>('categories')
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<CatalogRow | null>(null)
  const [form, setForm] = useState<FormState>(EMPTY)
  const [error, setError] = useState('')
  const queryClient = useQueryClient()

  const config = CATALOGS.find((item) => item.type === activeType)!

  const { data, isLoading } = useQuery({
    queryKey: ['catalog', activeType],
    queryFn: async () =>
      (await api.get<CatalogRow[]>(`/catalogs/${activeType}`)).data,
  })

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['catalog', activeType] })
    void queryClient.invalidateQueries({ queryKey: ['catalogs'] })
  }

  const save = useMutation({
    mutationFn: async () => {
      const payload = {
        name: form.name,
        code: config.hasCode ? form.code || undefined : undefined,
        description: config.hasDescription ? form.description : undefined,
        address: config.hasAddress ? form.address : undefined,
        city: config.hasAddress ? form.city : undefined,
        active: form.active,
      }
      if (editing) {
        return api.patch(`/catalogs/${activeType}/${editing.id}`, payload)
      }
      return api.post(`/catalogs/${activeType}`, payload)
    },
    onSuccess: () => {
      toast.success(editing ? 'Registro actualizado' : 'Registro creado')
      setOpen(false)
      setEditing(null)
      setForm(EMPTY)
      invalidate()
    },
    onError: (err) => setError(errorMessage(err)),
  })

  const remove = useMutation({
    mutationFn: async (id: string) =>
      api.delete(`/catalogs/${activeType}/${id}`),
    onSuccess: () => {
      toast.success('Registro eliminado')
      invalidate()
    },
    onError: (err) => toast.error(errorMessage(err)),
  })

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY)
    setError('')
    setOpen(true)
  }

  const openEdit = (row: CatalogRow) => {
    setEditing(row)
    setForm({
      name: row.name,
      code: row.code ?? '',
      description: row.description ?? '',
      address: row.address ?? '',
      city: row.city ?? '',
      active: row.active,
    })
    setError('')
    setOpen(true)
  }

  return (
    <div className="animate-rise">
      <PageHeader
        title="Catálogos"
        description="Datos maestros que alimentan torneos, planillas y sanciones. Solo el Superadmin puede modificarlos."
        actions={
          <Button onClick={openCreate}>
            <Plus className="size-4" /> Nuevo registro
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[250px_1fr]">
        <div className="scrollbar-thin flex gap-2 overflow-x-auto lg:flex-col lg:overflow-visible">
          {CATALOGS.map((catalog) => (
            <button
              key={catalog.type}
              type="button"
              onClick={() => setActiveType(catalog.type)}
              className={`flex min-w-44 items-start gap-3 rounded-2xl border p-3.5 text-left transition lg:min-w-0 ${
                activeType === catalog.type
                  ? 'border-pitch-900 bg-pitch-900 text-white shadow-soft'
                  : 'border-pitch-900/10 bg-white hover:border-pitch-500/40'
              }`}
            >
              <span
                className={`grid size-8 shrink-0 place-items-center rounded-lg ${
                  activeType === catalog.type
                    ? 'bg-white/10 text-lime-accent'
                    : 'bg-pitch-100 text-pitch-700'
                }`}
              >
                {catalog.hasAddress ? (
                  <MapPin className="size-4" />
                ) : catalog.hasCode ? (
                  <Tag className="size-4" />
                ) : (
                  <BookOpen className="size-4" />
                )}
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold">{catalog.label}</span>
                <span
                  className={`mt-0.5 block text-[11px] leading-tight ${
                    activeType === catalog.type ? 'text-white/50' : 'text-pitch-800/45'
                  }`}
                >
                  {catalog.description}
                </span>
              </span>
            </button>
          ))}
        </div>

        <Card className="overflow-hidden">
          <div className="flex flex-col gap-2 border-b border-pitch-900/8 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-lg font-semibold">{config.label}</h2>
              <p className="text-xs text-pitch-800/50">
                {data?.length ?? 0} registros · {config.description}
              </p>
            </div>
            <Button size="sm" variant="soft" onClick={openCreate}>
              <Plus className="size-4" /> Agregar
            </Button>
          </div>

          {isLoading ? (
            <PageLoader label="Cargando catálogo…" />
          ) : !data || data.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={<BookOpen className="size-5" />}
                title="Catálogo vacío"
                description="Agrega el primer registro para usarlo en los torneos."
                action={
                  <Button size="sm" onClick={openCreate}>
                    <Plus className="size-4" /> Agregar registro
                  </Button>
                }
              />
            </div>
          ) : (
            <TableWrap className="rounded-none border-0">
              <Table>
                <thead>
                  <tr>
                    <Th>Nombre</Th>
                    {config.hasCode ? <Th>Código</Th> : null}
                    {config.hasDescription ? <Th>Descripción</Th> : null}
                    {config.hasAddress ? <Th>Dirección</Th> : null}
                    {config.hasAddress ? <Th>Ciudad</Th> : null}
                    <Th>Estado</Th>
                    <Th className="text-right">Acciones</Th>
                  </tr>
                </thead>
                <tbody>
                  {data.map((row) => (
                    <tr key={row.id} className="hover:bg-pitch-50/60">
                      <Td className="font-medium">{row.name}</Td>
                      {config.hasCode ? (
                        <Td>
                          <code className="rounded-md bg-pitch-100 px-1.5 py-0.5 text-[11px] text-pitch-800">
                            {row.code}
                          </code>
                        </Td>
                      ) : null}
                      {config.hasDescription ? (
                        <Td className="max-w-56 truncate text-pitch-800/60">
                          {row.description ?? '—'}
                        </Td>
                      ) : null}
                      {config.hasAddress ? (
                        <Td className="max-w-48 truncate text-pitch-800/60">
                          {row.address ?? '—'}
                        </Td>
                      ) : null}
                      {config.hasAddress ? (
                        <Td className="text-pitch-800/60">{row.city ?? '—'}</Td>
                      ) : null}
                      <Td>
                        <Badge variant={row.active ? 'success' : 'outline'}>
                          {row.active ? 'Activo' : 'Inactivo'}
                        </Badge>
                      </Td>
                      <Td>
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(row)}
                            className="grid size-8 place-items-center rounded-lg text-pitch-800/45 transition hover:bg-pitch-100 hover:text-pitch-900"
                            aria-label="Editar"
                          >
                            <Pencil className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (
                                window.confirm(
                                  `¿Eliminar "${row.name}"? Si está en uso, el sistema lo impedirá.`,
                                )
                              ) {
                                remove.mutate(row.id)
                              }
                            }}
                            className="grid size-8 place-items-center rounded-lg text-pitch-800/30 transition hover:bg-red-50 hover:text-red-600"
                            aria-label="Eliminar"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </TableWrap>
          )}
        </Card>
      </div>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? 'Editar registro' : 'Nuevo registro'}
        description={config.label}
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button
              loading={save.isPending}
              onClick={() => {
                setError('')
                if (!form.name.trim()) {
                  setError('El nombre es obligatorio')
                  return
                }
                save.mutate()
              }}
            >
              {editing ? 'Guardar cambios' : 'Crear registro'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Nombre">
            <Input
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              placeholder={config.label}
            />
          </Field>

          {config.hasCode ? (
            <Field
              label="Código"
              hint="Si lo dejas vacío se genera desde el nombre. No lo cambies si ya está en uso."
            >
              <Input
                value={form.code}
                onChange={(event) =>
                  setForm({ ...form, code: event.target.value })
                }
                placeholder="goal"
              />
            </Field>
          ) : null}

          {config.hasDescription ? (
            <Field label="Descripción">
              <Input
                value={form.description}
                onChange={(event) =>
                  setForm({ ...form, description: event.target.value })
                }
                placeholder="Categoría libre varonil"
              />
            </Field>
          ) : null}

          {config.hasAddress ? (
            <>
              <Field label="Dirección">
                <Input
                  value={form.address}
                  onChange={(event) =>
                    setForm({ ...form, address: event.target.value })
                  }
                  placeholder="Av. Constituyentes 1200"
                />
              </Field>
              <Field label="Ciudad">
                <Input
                  value={form.city}
                  onChange={(event) =>
                    setForm({ ...form, city: event.target.value })
                  }
                  placeholder="Morelia"
                />
              </Field>
            </>
          ) : null}

          <Field label="Estado">
            <Select
              value={form.active ? 'true' : 'false'}
              onChange={(event) =>
                setForm({ ...form, active: event.target.value === 'true' })
              }
            >
              <option value="true">Activo</option>
              <option value="false">Inactivo</option>
            </Select>
          </Field>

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
