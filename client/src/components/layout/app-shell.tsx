import { useLiveQuery } from 'dexie-react-hooks'
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  Shield,
  Trophy,
  Users,
  X,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { Logo } from '@/components/brand/logo'
import { OfflineBanner, OfflinePill } from '@/components/layout/offline'
import { useAuth } from '@/lib/auth'
import { db } from '@/lib/db'
import { cn, initials } from '@/lib/utils'

type NavItem = {
  to: string
  label: string
  icon: typeof LayoutDashboard
  roles?: string[]
  end?: boolean
}

const NAV: NavItem[] = [
  { to: '/', label: 'Panel', icon: LayoutDashboard, end: true },
  { to: '/torneos', label: 'Torneos', icon: Trophy },
  { to: '/partidos', label: 'Partidos', icon: CalendarDays },
  { to: '/sincronizacion', label: 'Sincronización', icon: RefreshCw },
  { to: '/admin/catalogos', label: 'Catálogos', icon: BookOpen, roles: ['superadmin'] },
  { to: '/admin/usuarios', label: 'Usuarios', icon: Users, roles: ['superadmin'] },
]

const ROLE_LABEL: Record<string, string> = {
  superadmin: 'Superadmin',
  organizer: 'Organizador',
  referee: 'Árbitro',
  manager: 'Manager',
}

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout, hasRole } = useAuth()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const pending = useLiveQuery(() => db.outbox.count(), [], 0)
  const navigate = useNavigate()

  const items = NAV.filter(
    (item) => !item.roles || item.roles.some((role) => hasRole(role as never)),
  )

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const nav = (
    <nav className="flex flex-col gap-1">
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          onClick={() => setMobileOpen(false)}
          className={({ isActive }) =>
            cn(
              'group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition',
              isActive
                ? 'bg-lime-accent text-pitch-950 shadow-sm'
                : 'text-white/65 hover:bg-white/8 hover:text-white',
            )
          }
        >
          <item.icon className="size-[18px] shrink-0" />
          <span className="flex-1">{item.label}</span>
          {item.to === '/sincronizacion' && pending > 0 ? (
            <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold">
              {pending}
            </span>
          ) : null}
        </NavLink>
      ))}
    </nav>
  )

  return (
    <div className="min-h-dvh bg-cream">
      {/* Sidebar escritorio */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col overflow-hidden bg-pitch-950 text-white lg:flex">
        <div className="pitch-lines absolute inset-0 opacity-60" aria-hidden />
        <div className="relative flex h-full flex-col p-5">
          <Logo light className="px-1 py-1" />
          <div className="mt-8 flex-1">{nav}</div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-lime-accent">
              <span className="animate-pulse-dot size-1.5 rounded-full bg-lime-accent" />
              Modo cancha
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-white/50">
              Registra goles y tarjetas sin señal. Silbato sincroniza al volver
              la conexión.
            </p>
          </div>
          <p className="mt-4 px-1 text-[10px] text-white/25">
            Silbato · Integradora 2026
          </p>
        </div>
      </aside>

      {/* Drawer móvil */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Cerrar menú"
            className="absolute inset-0 bg-pitch-950/50 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative flex h-full w-72 flex-col bg-pitch-950 p-5 text-white shadow-lift">
            <div className="flex items-center justify-between">
              <Logo light />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="grid size-9 place-items-center rounded-full bg-white/10"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="mt-8 flex-1">{nav}</div>
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm text-white/60 hover:bg-white/8"
            >
              <LogOut className="size-[18px]" /> Cerrar sesión
            </button>
          </div>
        </div>
      ) : null}

      <div className="lg:pl-64">
        <OfflineBanner />
        <header className="sticky top-0 z-20 border-b border-pitch-900/8 bg-cream/85 backdrop-blur-md">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="grid size-10 place-items-center rounded-xl border border-pitch-900/10 bg-white lg:hidden"
              aria-label="Abrir menú"
            >
              <Menu className="size-5" />
            </button>
            <div className="lg:hidden">
              <Logo compact />
            </div>

            <div className="hidden items-center gap-2 rounded-full border border-pitch-900/10 bg-white px-3.5 py-1.5 text-xs text-pitch-800/60 lg:flex">
              <Shield className="size-3.5 text-pitch-500" />
              {hasRole('superadmin') ? 'Acceso total' : 'Operación de liga'}
              <span className="mx-1 h-3 w-px bg-pitch-900/10" />
              <span className="font-semibold text-pitch-800">
                {ROLE_LABEL[user?.role ?? ''] ?? user?.role}
              </span>
            </div>

            <div className="ml-auto flex items-center gap-2 sm:gap-3">
              <OfflinePill />
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMenuOpen((open) => !open)}
                  className="flex items-center gap-2 rounded-full border border-pitch-900/10 bg-white py-1.5 pl-1.5 pr-2.5 transition hover:border-pitch-900/25"
                >
                  <span className="grid size-8 place-items-center rounded-full bg-pitch-900 text-xs font-bold text-lime-accent">
                    {initials(user?.name ?? 'S')}
                  </span>
                  <span className="hidden max-w-32 truncate text-sm font-medium sm:block">
                    {user?.name}
                  </span>
                  <ChevronDown className="size-4 text-pitch-800/40" />
                </button>
                {menuOpen ? (
                  <>
                    <button
                      type="button"
                      aria-label="Cerrar menú de usuario"
                      className="fixed inset-0 z-10 cursor-default"
                      onClick={() => setMenuOpen(false)}
                    />
                    <div className="absolute right-0 z-20 mt-2 w-60 overflow-hidden rounded-2xl border border-pitch-900/10 bg-white shadow-lift animate-rise">
                      <div className="border-b border-pitch-900/8 px-4 py-3">
                        <p className="truncate text-sm font-semibold">{user?.name}</p>
                        <p className="truncate text-xs text-pitch-800/55">{user?.email}</p>
                      </div>
                      <div className="p-1.5">
                        <div className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-pitch-800/60">
                          <BarChart3 className="size-3.5" />
                          {ROLE_LABEL[user?.role ?? ''] ?? user?.role}
                        </div>
                        <button
                          type="button"
                          onClick={handleLogout}
                          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-600 transition hover:bg-red-50"
                        >
                          <LogOut className="size-4" /> Cerrar sesión
                        </button>
                      </div>
                    </div>
                  </>
                ) : null}
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl px-4 pb-24 pt-6 sm:px-6 sm:pt-8 lg:px-8 lg:pb-12">
          {children}
        </main>
      </div>

      {/* Barra inferior móvil */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-pitch-900/10 bg-white/95 backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-md items-stretch justify-around px-2 py-1.5">
          {items.slice(0, 4).map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'flex flex-1 flex-col items-center gap-1 rounded-xl py-1.5 text-[10px] font-semibold transition',
                  isActive ? 'text-pitch-900' : 'text-pitch-800/40',
                )
              }
            >
              <item.icon className="size-5" />
              {item.label}
            </NavLink>
          ))}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="flex flex-1 flex-col items-center gap-1 rounded-xl py-1.5 text-[10px] font-semibold text-pitch-800/40"
          >
            <Menu className="size-5" />
            Más
          </button>
        </div>
      </nav>
    </div>
  )
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string
  description?: string
  actions?: ReactNode
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-balance font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          {title}
        </h1>
        {description ? (
          <p className="mt-1.5 max-w-2xl text-sm text-pitch-800/60">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  )
}

