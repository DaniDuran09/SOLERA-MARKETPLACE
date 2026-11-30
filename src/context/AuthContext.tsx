import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { getStoredToken, onUnauthorized, setStoredToken } from '@/api/client'
import { authApi, userApi } from '@/api/services'
import type { UserProfile } from '@/types/api'

interface AuthContextValue {
  token: string | null
  user: UserProfile | null
  isAuthenticated: boolean
  isLoading: boolean
  setSession: (accessToken: string, user?: UserProfile) => Promise<void>
  refreshUser: () => Promise<UserProfile | null>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [token, setToken] = useState<string | null>(() => getStoredToken())
  const [user, setUser] = useState<UserProfile | null>(null)
  const [isLoading, setIsLoading] = useState<boolean>(() => Boolean(getStoredToken()))

  const clearLocalSession = useCallback(() => {
    setStoredToken(null)
    setToken(null)
    setUser(null)
    queryClient.removeQueries({ queryKey: ['cart'] })
    queryClient.removeQueries({ queryKey: ['orders'] })
    queryClient.removeQueries({ queryKey: ['user'] })
    queryClient.removeQueries({ queryKey: ['seller'] })
  }, [queryClient])

  const refreshUser = useCallback(async (): Promise<UserProfile | null> => {
    const activeToken = getStoredToken()
    if (!activeToken) {
      setUser(null)
      setIsLoading(false)
      return null
    }
    try {
      const profile = await userApi.getMe()
      setUser(profile)
      return profile
    } catch {
      return null
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (token) {
      void refreshUser()
    } else {
      setIsLoading(false)
    }
  }, [token, refreshUser])

  useEffect(() => {
    return onUnauthorized(() => {
      clearLocalSession()
    })
  }, [clearLocalSession])

  const setSession = useCallback(
    async (accessToken: string, initialUser?: UserProfile) => {
      setStoredToken(accessToken)
      setToken(accessToken)
      if (initialUser) {
        setUser(initialUser)
        setIsLoading(false)
      } else {
        setIsLoading(true)
        await refreshUser()
      }
      void queryClient.invalidateQueries({ queryKey: ['cart'] })
    },
    [queryClient, refreshUser]
  )

  const logout = useCallback(async () => {
    try {
      if (getStoredToken()) {
        await authApi.logout()
      }
    } catch {
      // Clear local session even if backend session already expired
    } finally {
      clearLocalSession()
    }
  }, [clearLocalSession])

  const value = useMemo<AuthContextValue>(
    () => ({
      token,
      user,
      isAuthenticated: Boolean(token),
      isLoading,
      setSession,
      refreshUser,
      logout,
    }),
    [token, user, isLoading, setSession, refreshUser, logout]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider')
  return ctx
}
