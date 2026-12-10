import { Eye, EyeOff, Lock, Mail, MoveRight } from 'lucide-react'
import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Logo } from '@/components/brand/logo'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { errorMessage } from '@/lib/api'
import { useAuth } from '@/lib/auth'

const DEMO = [
  { role: 'Superadmin', email: 'admin@silbato.mx', password: 'Admin123!' },
  { role: 'Organizador', email: 'organizador@silbato.mx', password: 'Organiza123!' },
  { role: 'Árbitro', email: 'arbitro@silbato.mx', password: 'Arbitro123!' },
  { role: 'Manager', email: 'manager@silbato.mx', password: 'Manager123!' },
]

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/'

  const [email, setEmail] = useState('organizador@silbato.mx')
  const [password, setPassword] = useState('Organiza123!')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      await login(email, password)
      navigate(from, { replace: true })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  const fillDemo = (account: (typeof DEMO)[number]) => {
    setEmail(account.email)
    setPassword(account.password)
    setError('')
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <section className="hidden bg-pitch-950 lg:block" aria-hidden />

      <section className="flex items-center justify-center bg-cream px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>

          <p className="text-xs font-bold uppercase tracking-[0.24em] text-pitch-500">
            Acceso a la liga
          </p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink">
            Bienvenido de vuelta
          </h2>
          <p className="mt-1.5 text-sm text-pitch-800/60">
            Entra con tu cuenta para gestionar torneos o pitar el partido de hoy.
          </p>

          <form onSubmit={submit} className="mt-7 space-y-4">
            <div>
              <Label htmlFor="email">Correo</Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-pitch-800/35" />
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  className="pl-10"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="tu@liga.mx"
                  required
                />
              </div>
            </div>

            <div>
              <Label htmlFor="password">Contraseña</Label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-pitch-800/35" />
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  className="pl-10 pr-11"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="••••••••"
                  required
                  minLength={8}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((show) => !show)}
                  className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-pitch-800/40 hover:bg-pitch-900/5"
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            {error ? (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                {error}
              </div>
            ) : null}

            <Button
              type="submit"
              size="lg"
              className="w-full"
              loading={loading}
            >
              Entrar a Silbato
              <MoveRight className="size-4" />
            </Button>
          </form>

          <div className="mt-7">
            <div className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-wider text-pitch-800/35">
              <span className="h-px flex-1 bg-pitch-900/10" />
              Cuentas de demostración
              <span className="h-px flex-1 bg-pitch-900/10" />
            </div>
            <div className="mt-3 grid gap-2">
              {DEMO.map((account) => (
                <button
                  key={account.email}
                  type="button"
                  onClick={() => fillDemo(account)}
                  className="flex items-center justify-between rounded-xl border border-pitch-900/10 bg-white/70 px-3.5 py-2.5 text-left transition hover:border-pitch-500/40 hover:bg-white"
                >
                  <span>
                    <span className="block text-sm font-semibold text-ink">
                      {account.role}
                    </span>
                    <span className="block text-xs text-pitch-800/50">
                      {account.email}
                    </span>
                  </span>
                  <span className="rounded-full bg-pitch-100 px-2 py-1 text-[10px] font-bold uppercase text-pitch-700">
                    Usar
                  </span>
                </button>
              ))}
            </div>
          </div>

          <p className="mt-8 text-center text-[11px] text-pitch-800/35">
            Silbato PWA · Instálala y trabaja sin conexión
          </p>
        </div>
      </section>
    </div>
  )
}
