import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { ApiError } from '@/api/client'
import { authApi } from '@/api/services'
import { Button, ErrorState } from '@/components/ui/Primitives'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'
import type { AuthResponse, OAuthProvider } from '@/types/api'

// Evita que React StrictMode (doble mount en dev) consuma el mismo `code` OAuth dos veces
const inFlightOAuthRequests = new Map<string, Promise<AuthResponse>>()

export function OAuthCallbackPage() {
  const { provider } = useParams<{ provider: string }>()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { setSession } = useAuth()
  const toast = useToast()
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    const normalized = provider?.toLowerCase()
    if (normalized !== 'google' && normalized !== 'github') {
      setErrorMsg('Proveedor de autenticación no soportado.')
      return
    }

    const code = searchParams.get('code')
    const state = searchParams.get('state')
    if (!code) {
      setErrorMsg('No se recibió el código de autorización del proveedor.')
      return
    }

    let cancelled = false
    const requestKey = `${normalized}:${code}`
    const redirectUri = `${window.location.origin}${window.location.pathname}`

    let promise = inFlightOAuthRequests.get(requestKey)
    if (!promise) {
      promise = authApi.oauthCallback(normalized as OAuthProvider, {
        code,
        state: state ?? undefined,
        redirect_uri: redirectUri,
      })
      inFlightOAuthRequests.set(requestKey, promise)
    }

    promise
      .then(async (res) => {
        if (cancelled) return
        if (!res.access_token) {
          setErrorMsg('No se recibió token de acceso tras autenticar.')
          return
        }
        await setSession(res.access_token, res.user)
        const target = sessionStorage.getItem(`solera_oauth_redirect_${normalized}`) || '/'
        sessionStorage.removeItem(`solera_oauth_redirect_${normalized}`)
        toast.success('Sesión iniciada', `Conectado con ${normalized.toUpperCase()}.`)
        navigate(target, { replace: true })
      })
      .catch((err) => {
        if (cancelled) return
        setErrorMsg(
          err instanceof ApiError ? err.message : 'Error al completar el inicio de sesión.'
        )
      })
      .finally(() => {
        window.setTimeout(() => {
          inFlightOAuthRequests.delete(requestKey)
        }, 5000)
      })

    return () => {
      cancelled = true
    }
  }, [provider, searchParams, setSession, navigate, toast])

  if (errorMsg) {
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4">
        <ErrorState title="No pudimos completar el acceso" message={errorMsg} />
        <Link to="/auth" className="mt-4">
          <Button variant="outline" fullWidth>
            Volver al inicio de sesión
          </Button>
        </Link>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas">
      <div className="flex items-center gap-3 text-sm text-ink-muted">
        <Loader2 className="h-4 w-4 animate-spin text-terracotta" />
        <span>Completando autenticación...</span>
      </div>
    </div>
  )
}
