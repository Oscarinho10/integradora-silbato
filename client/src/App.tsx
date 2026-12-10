import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { AppShell } from '@/components/layout/app-shell'
import { PageLoader } from '@/components/ui/feedback'
import { useAuth } from '@/lib/auth'
import { AdminCatalogsPage } from '@/pages/admin-catalogs-page'
import { DashboardPage } from '@/pages/dashboard-page'
import { LoginPage } from '@/pages/login-page'
import { MatchPage } from '@/pages/match-page'
import { MatchesPage } from '@/pages/matches-page'
import { SyncPage } from '@/pages/sync-page'
import { TournamentDetailPage } from '@/pages/tournament-detail-page'
import { TournamentsPage } from '@/pages/tournaments-page'
import { UsersPage } from '@/pages/users-page'

function RequireAuth() {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="min-h-dvh bg-cream">
        <PageLoader label="Verificando sesión…" />
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  return (
    <AppShell>
      <Outlet />
    </AppShell>
  )
}

function RequireRole({ roles }: { roles: string[] }) {
  const { user, loading } = useAuth()

  if (loading) return <PageLoader />
  if (!user) return <Navigate to="/login" replace />
  if (!roles.includes(user.role)) return <Navigate to="/" replace />

  return <Outlet />
}

function RequireGuest() {
  const { user, loading } = useAuth()
  if (loading) {
    return (
      <div className="min-h-dvh bg-cream">
        <PageLoader label="Cargando Silbato…" />
      </div>
    )
  }
  if (user) return <Navigate to="/" replace />
  return <LoginPage />
}

function NotFound() {
  return (
    <div className="grid min-h-[60vh] place-items-center text-center">
      <div>
        <p className="font-display text-7xl font-bold text-pitch-900/10">404</p>
        <h1 className="mt-2 font-display text-2xl font-semibold">
          Fuera de la cancha
        </h1>
        <p className="mt-1 text-sm text-pitch-800/55">
          La página que buscas no existe o el balón salió del estadio.
        </p>
        <a
          href="/"
          className="mt-4 inline-flex rounded-full bg-pitch-900 px-5 py-2.5 text-sm font-medium text-white"
        >
          Volver al panel de control
        </a>
      </div>
    </div>
  )
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<RequireGuest />} />

      <Route element={<RequireAuth />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/torneos" element={<TournamentsPage />} />
        <Route path="/torneos/:id" element={<TournamentDetailPage />} />
        <Route path="/partidos" element={<MatchesPage />} />
        <Route path="/partidos/:id" element={<MatchPage />} />
        <Route path="/sincronizacion" element={<SyncPage />} />

        <Route element={<RequireRole roles={['superadmin']} />}>
          <Route path="/admin/catalogos" element={<AdminCatalogsPage />} />
          <Route path="/admin/usuarios" element={<UsersPage />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
