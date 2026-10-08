import type { LoginInput, RegisterInput, UpdateUserInput } from '@scrollforge/shared'
import { useQueryClient } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import type { z } from 'zod'
import { TOKEN_KEY, UNAUTHORIZED_EVENT } from './api/client'
import { authApi } from './api/endpoints'
import type { User } from './api/types'

type AuthApi = {
  user: User | null
  loading: boolean
  login: (body: z.input<typeof LoginInput>) => Promise<User>
  register: (body: z.input<typeof RegisterInput>) => Promise<User>
  updateProfile: (body: z.input<typeof UpdateUserInput>) => Promise<User>
  logout: () => void
}

const AuthContext = createContext<AuthApi | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(() => !!localStorage.getItem(TOKEN_KEY))
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return
    authApi
      .me()
      .then(setUser)
      .catch(() => localStorage.removeItem(TOKEN_KEY))
      .finally(() => setLoading(false))
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY)
    setUser(null)
    queryClient.clear() // cache de um usuário não vaza para o próximo
  }, [queryClient])

  useEffect(() => {
    const onUnauthorized = () => {
      logout()
      navigate('/login', { replace: true })
    }
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized)
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized)
  }, [logout, navigate])

  const api = useMemo<AuthApi>(() => {
    const enter = ({ token, user }: { token: string; user: User }) => {
      localStorage.setItem(TOKEN_KEY, token)
      setUser(user)
      return user
    }
    return {
      user,
      loading,
      logout,
      login: (body) => authApi.login(body).then(enter),
      register: (body) => authApi.register(body).then(enter),
      updateProfile: (body) =>
        authApi.updateMe(body).then((u) => {
          setUser(u)
          return u
        }),
    }
  }, [user, loading, logout])

  return <AuthContext.Provider value={api}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth fora do AuthProvider')
  return ctx
}

/** Para páginas atrás do guard: o usuário existe. */
export function useUser() {
  const { user } = useAuth()
  if (!user) throw new Error('useUser fora de rota autenticada')
  return user
}
