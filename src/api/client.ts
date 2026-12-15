import createClient from 'openapi-fetch'
import type { paths } from './schema'
import { clearTokens, readTokens, saveAccess } from './tokens'

const REFRESH_PATH = '/api/v1/accounts/auth/refresh/'
const LOGIN_PATH = '/api/v1/accounts/auth/login/'

type Listener = () => void
const sessionEndListeners = new Set<Listener>()

/** Подписка на окончание сессии: refresh-токен истёк или отозван. */
export function onSessionEnd(listener: Listener): () => void {
  sessionEndListeners.add(listener)
  return () => sessionEndListeners.delete(listener)
}

function endSession(): void {
  clearTokens()
  sessionEndListeners.forEach((listener) => listener())
}

let refreshing: Promise<string | null> | null = null

/** Один общий запрос на обновление access-токена для всех упавших запросов. */
async function refreshAccess(baseFetch: typeof fetch, origin: string): Promise<string | null> {
  const tokens = readTokens()
  if (!tokens) return null
  refreshing ??= (async () => {
    try {
      const response = await baseFetch(new URL(REFRESH_PATH, origin), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh: tokens.refresh }),
      })
      if (!response.ok) return null
      const data = (await response.json()) as { access: string }
      saveAccess(data.access)
      return data.access
    } catch {
      return null
    } finally {
      refreshing = null
    }
  })()
  return refreshing
}

/**
 * Обёртка над fetch: подставляет Bearer-токен, а на 401 один раз обновляет
 * access-токен и повторяет запрос. Если обновить не вышло, сессия завершается.
 */
export function createAuthFetch(baseFetch: typeof fetch = (...args) => fetch(...args)) {
  return async function authFetch(request: Request): Promise<Response> {
    const isAuthCall = request.url.includes(LOGIN_PATH) || request.url.includes(REFRESH_PATH)
    const retry = request.clone()
    const tokens = readTokens()
    if (tokens && !isAuthCall) request.headers.set('Authorization', `Bearer ${tokens.access}`)

    const response = await baseFetch(request)
    if (response.status !== 401 || isAuthCall || !tokens) return response

    const access = await refreshAccess(baseFetch, new URL(request.url).origin)
    if (!access) {
      endSession()
      return response
    }
    retry.headers.set('Authorization', `Bearer ${access}`)
    return baseFetch(retry)
  }
}

export const api = createClient<paths>({
  baseUrl: window.location.origin,
  fetch: createAuthFetch(),
})
