import type { ErrorDetail, ErrorResponse } from '@/types/api'

const DEFAULT_API_BASE_URL = 'https://f7r77j0fic.execute-api.us-east-1.amazonaws.com/prod'
const TOKEN_STORAGE_KEY = 'solera_access_token'
const API_URL_OVERRIDE_KEY = 'solera_api_base_url_override'

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details?: ErrorDetail[]

  constructor(status: number, code: string, message: string, details?: ErrorDetail[]) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

type UnauthorizedListener = () => void
const unauthorizedListeners = new Set<UnauthorizedListener>()

export function onUnauthorized(listener: UnauthorizedListener): () => void {
  unauthorizedListeners.add(listener)
  return () => {
    unauthorizedListeners.delete(listener)
  }
}

export function getApiBaseUrl(): string {
  const override = localStorage.getItem(API_URL_OVERRIDE_KEY)
  if (override && override.trim().length > 0) {
    return override.trim().replace(/\/+$/, '')
  }
  const envUrl = import.meta.env.VITE_API_BASE_URL as string | undefined
  return (envUrl && envUrl.trim().length > 0 ? envUrl.trim() : DEFAULT_API_BASE_URL).replace(/\/+$/, '')
}

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY)
  } catch {
    return null
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token)
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY)
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
  body?: unknown
  query?: Record<string, string | number | boolean | undefined | null>
  auth?: boolean
  signal?: AbortSignal
}

function buildUrl(path: string, query?: RequestOptions['query']): string {
  const base = getApiBaseUrl()
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const url = new URL(`${base}${normalizedPath}`)
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value))
      }
    }
  }
  return url.toString()
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, query, auth = false, signal } = options
  const url = buildUrl(path, query)

  const headers: Record<string, string> = {
    Accept: 'application/json',
  }

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }

  const token = getStoredToken()
  if (auth || token) {
    if (token) {
      headers.Authorization = `Bearer ${token}`
    }
  }

  let response: Response
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    })
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err
    }
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      `No se pudo conectar con el servidor (${getApiBaseUrl()}). Verifica que la API esté activa.`
    )
  }

  if (response.status === 204) {
    return undefined as T
  }

  const contentType = response.headers.get('content-type') ?? ''
  const isJson = contentType.includes('application/json')

  let payload: unknown = null
  if (isJson) {
    try {
      payload = await response.json()
    } catch {
      payload = null
    }
  } else {
    const text = await response.text().catch(() => '')
    payload = text || null
  }

  if (!response.ok) {
    const errBody = payload as Partial<ErrorResponse> | null
    const rawMessage = typeof errBody?.message === 'string' ? errBody.message.trim() : ''

    // Solo invalidar sesión local en 401 cuando es realmente sesión expirada/revocada
    // (seller-catalog-service y logistics-shipping-service devuelven 401 si el usuario aún no es vendedor,
    // y un sub-recurso mal configurado no debe destruir una sesión válida en /users/me).
    if (response.status === 401 && auth) {
      const lowerMsg = rawMessage.toLowerCase()
      const isSellerPermission401 =
        lowerMsg.includes('vendedor') || lowerMsg.includes('onboarding')
      const isIsolatedPaymentService401 = path.includes('/users/me/payment-methods')
      if (!isSellerPermission401 && !isIsolatedPaymentService401) {
        setStoredToken(null)
        unauthorizedListeners.forEach((fn) => fn())
      }
    }

    const code = errBody?.code ?? `HTTP_${response.status}`
    const defaultMessages: Record<number, string> = {
      400: 'La solicitud contiene datos inválidos o incompletos.',
      401: 'Tu sesión expiró o no es válida. Inicia sesión nuevamente.',
      403: 'No tienes permisos para realizar esta acción.',
      404: 'El recurso solicitado no fue encontrado.',
      409: 'Conflicto con el estado actual (por ejemplo, inventario insuficiente).',
      422: 'Los datos enviados no cumplen con las validaciones requeridas.',
      500: 'El servidor encontró un error interno o agotó el tiempo de espera. Intenta de nuevo.',
      502: 'Error de comunicación con el servicio backend (Bad Gateway).',
      503: 'Servicio temporalmente no disponible. Intenta en unos segundos.',
      504: 'El servicio backend tardó demasiado en responder (Gateway Timeout).',
    }

    const isGenericGateway500 =
      response.status === 500 && rawMessage.toLowerCase() === 'internal server error'

    const message =
      (!isGenericGateway500 && rawMessage.length > 0
        ? rawMessage
        : defaultMessages[response.status]) ?? `Error inesperado (${response.status}).`

    throw new ApiError(response.status, code, message, errBody?.details)
  }

  return payload as T
}
