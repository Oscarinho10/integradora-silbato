import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { api, clearSession, getAccessToken, getStoredUser, storeSession } from './api'
import { bootstrapIfStale } from './sync'
import type { AuthUser } from './types'

type AuthContextValue = {
  user: AuthUser | null
  loading: boolean
  login: (email: string, password: string) => Promise<AuthUser>
  logout: () => Promise<void>
  hasRole: (...roles: AuthUser['role'][]) => boolean
  can: (permission: string) => boolean
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => getStoredUser())
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    async function boot() {
      const token = getAccessToken()
      if (!token) {
        setLoading(false)
        return
      }

      try {
        const { data } = await api.get<AuthUser>('/auth/me')
        if (!cancelled) {
          setUser(data)
          storeSession(token, data)
          void bootstrapIfStale()
        }
      } catch {
        if (!cancelled) {
          const stored = getStoredUser()
          if (!stored) setUser(null)
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void boot()
    return () => {
      cancelled = true
    }
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const { data } = await api.post<{ accessToken: string; user: AuthUser }>(
      '/auth/login',
      { email, password },
    )
    storeSession(data.accessToken, data.user)
    setUser(data.user)
    void bootstrapIfStale(true)
    return data.user
  }, [])

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout')
    } catch {
      // El token local se limpia incluso si el servidor no responde.
    }
    clearSession()
    setUser(null)
  }, [])

  const hasRole = useCallback(
    (...roles: AuthUser['role'][]) =>
      Boolean(user && roles.includes(user.role)),
    [user],
  )

  const can = useCallback(
    (permission: string) =>
      Boolean(
        user &&
          (user.permissions.includes('*') ||
            user.permissions.includes(permission)),
      ),
    [user],
  )

  const value = useMemo(
    () => ({ user, loading, login, logout, hasRole, can }),
    [user, loading, login, logout, hasRole, can],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth debe usarse dentro de AuthProvider')
  }
  return context
}
