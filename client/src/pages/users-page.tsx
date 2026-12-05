import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  KeyRound,
  Mail,
  Pencil,
  Plus,
  Shield,
  UserCog,
  Users,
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
import { useAuth } from '@/lib/auth'
import { formatDate, initials } from '@/lib/utils'
import { toast } from 'sonner'

type UserRow = {
  id: string
  name: string
  email: string
  active: boolean
  lastLoginAt?: string | null
  createdAt: string
  role: { id: string; code: string; name: string }
}

type RoleRow = {
  id: string
  code: string
  name: string
  description?: string | null
}

const ROLE_LABEL: Record<string, string> = {
  superadmin: 'Superadmin',
  organizer: 'Organizador',
  referee: 'Árbitro',
  manager: 'Manager',
}

type FormState = {
  name: string
  email: string
  password: string
  roleId: string
  active: boolean
}

const EMPTY: FormState = {
  name: '',
  email: '',
  password: '',
  roleId: '',
  active: true,
}

export function UsersPage() {
  const { user: currentUser } = useAuth()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<UserRow | null>(null)
  const [form, setForm] = useState<FormState>(EMPTY)
  const [error, setError] = useState('')

  const { data: users, isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: async () => (await api.get<UserRow[]>('/users')).data,
  })

  const { data: roles = [] } = useQuery({
    queryKey: ['roles'],
    queryFn: async () => (await api.get<RoleRow[]>('/roles')).data,
  })

  const save = useMutation({
    mutationFn: async () => {
      if (editing) {
        return api.patch(`/users/${editing.id}`, {
          name: form.name,
          email: form.email,
          roleId: form.roleId,
          active: form.active,
          password: form.password || undefined,
        })
      }
      return api.post('/users', form)
    },
    onSuccess: () => {
      toast.success(editing ? 'Usuario actualizado' : 'Usuario creado')
      setOpen(false)
      setEditing(null)
      setForm(EMPTY)
      void queryClient.invalidateQueries({ queryKey: ['users'] })
    },
    onError: (err) => setError(errorMessage(err)),
  })

  const openCreate = () => {
    setEditing(null)
    setForm({ ...EMPTY, roleId: roles[0]?.id ?? '' })
    setError('')
    setOpen(true)
  }

  const openEdit = (row: UserRow) => {
    setEditing(row)
    setForm({
      name: row.name,
      email: row.email,
      password: '',
      roleId: row.role.id,
      active: row.active,
    })
    setError('')
    setOpen(true)
  }

  if (isLoading) return <PageLoader label="Cargando usuarios…" />

  const list = users ?? []

  return (
    <div className="animate-rise">
      <PageHeader
        title="Usuarios y roles"
        description="Administra quién puede organizar torneos, arbitrar o consultar la liga."
        actions={
          <Button onClick={openCreate}>
            <Plus className="size-4" /> Nuevo usuario
          </Button>
        }
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {(roles.length > 0
          ? roles
          : Object.keys(ROLE_LABEL).map((code) => ({
              id: code,
              code,
              name: ROLE_LABEL[code],
              description: '',
            }))
        ).map((role) => {
          const count = list.filter((row) => row.role.code === role.code).length
          return (
            <Card key={role.id} className="p-4">
              <div className="flex items-center justify-between">
                <span className="grid size-8 place-items-center rounded-xl bg-pitch-100 text-pitch-700">
                  {role.code === 'superadmin' ? (
                    <Shield className="size-4" />
                  ) : role.code === 'referee' ? (
                    <KeyRound className="size-4" />
                  ) : (
                    <UserCog className="size-4" />
                  )}
                </span>
                <span className="font-display text-2xl font-bold">{count}</span>
              </div>
              <p className="mt-2 text-sm font-semibold">{role.name}</p>
              <p className="mt-0.5 truncate text-[11px] text-pitch-800/45">
                {role.description || ROLE_LABEL[role.code]}
              </p>
            </Card>
          )
        })}
      </div>

      {list.length === 0 ? (
        <EmptyState
          icon={<Users className="size-6" />}
          title="Sin usuarios"
          description="Crea el primer usuario para que tu equipo acceda a Silbato."
          action={<Button onClick={openCreate}>Crear usuario</Button>}
        />
      ) : (
        <Card className="overflow-hidden">
          <TableWrap className="rounded-none border-0">
            <Table>
              <thead>
                <tr>
                  <Th>Usuario</Th>
                  <Th>Rol</Th>
                  <Th>Estado</Th>
                  <Th>Último acceso</Th>
                  <Th>Creado</Th>
                  <Th className="text-right">Acciones</Th>
                </tr>
              </thead>
              <tbody>
                {list.map((row) => (
                  <tr key={row.id} className="hover:bg-pitch-50/60">
                    <Td>
                      <div className="flex items-center gap-3">
                        <span className="grid size-9 place-items-center rounded-full bg-pitch-900 text-xs font-bold text-lime-accent">
                          {initials(row.name)}
                        </span>
                        <div>
                          <p className="font-medium">
                            {row.name}
                            {row.id === currentUser?.id ? (
                              <span className="ml-2 text-[10px] uppercase text-pitch-500">
                                tú
                              </span>
                            ) : null}
                          </p>
                          <p className="flex items-center gap-1 text-[11px] text-pitch-800/45">
                            <Mail className="size-3" />
                            {row.email}
                          </p>
                        </div>
                      </div>
                    </Td>
                    <Td>
                      <Badge
                        variant={
                          row.role.code === 'superadmin'
                            ? 'danger'
                            : row.role.code === 'organizer'
                              ? 'info'
                              : row.role.code === 'referee'
                                ? 'warning'
                                : 'outline'
                        }
                      >
                        {row.role.name}
                      </Badge>
                    </Td>
                    <Td>
                      <Badge variant={row.active ? 'success' : 'outline'}>
                        {row.active ? 'Activo' : 'Inactivo'}
                      </Badge>
                    </Td>
                    <Td className="text-pitch-800/55">
                      {row.lastLoginAt ? formatDate(row.lastLoginAt) : 'Nunca'}
                    </Td>
                    <Td className="text-pitch-800/55">{formatDate(row.createdAt)}</Td>
                    <Td>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => openEdit(row)}
                          className="grid size-8 place-items-center rounded-lg text-pitch-800/45 transition hover:bg-pitch-100 hover:text-pitch-900"
                          aria-label="Editar usuario"
                        >
                          <Pencil className="size-3.5" />
                        </button>
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        </Card>
      )}

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? 'Editar usuario' : 'Nuevo usuario'}
        description={
          editing
            ? 'Cambia el rol, el estado o restablece la contraseña.'
            : 'La contraseña debe tener al menos 8 caracteres.'
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button
              loading={save.isPending}
              onClick={() => {
                setError('')
                if (!form.name.trim() || !form.email.trim()) {
                  setError('Nombre y correo son obligatorios')
                  return
                }
                if (!editing && form.password.length < 8) {
                  setError('La contraseña debe tener al menos 8 caracteres')
                  return
                }
                if (!form.roleId) {
                  setError('Selecciona un rol')
                  return
                }
                save.mutate()
              }}
            >
              {editing ? 'Guardar cambios' : 'Crear usuario'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Nombre completo">
            <Input
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              placeholder="Ana Ríos"
            />
          </Field>
          <Field label="Correo">
            <Input
              type="email"
              value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
              placeholder="ana@liga.mx"
            />
          </Field>
          <Field label="Rol">
            <Select
              value={form.roleId}
              onChange={(event) => setForm({ ...form, roleId: event.target.value })}
            >
              <option value="">Selecciona…</option>
              {roles.map((role) => (
                <option key={role.id} value={role.id}>
                  {role.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label={editing ? 'Nueva contraseña (opcional)' : 'Contraseña'}
            hint={editing ? 'Déjala vacía para conservar la actual.' : undefined}
          >
            <Input
              type="password"
              value={form.password}
              onChange={(event) =>
                setForm({ ...form, password: event.target.value })
              }
              placeholder="••••••••"
              autoComplete="new-password"
            />
          </Field>
          {editing ? (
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
          ) : null}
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
