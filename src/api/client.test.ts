import { describe, expect, it, vi } from 'vitest'
import { createAuthFetch, onSessionEnd } from './client'
import { readTokens, saveTokens } from './tokens'

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

const ME = 'http://localhost/api/v1/accounts/users/me/'

describe('createAuthFetch', () => {
  it('подставляет Bearer-токен', async () => {
    saveTokens({ access: 'a1', refresh: 'r1' })
    const base = vi.fn(async (input: RequestInfo | URL) => {
      expect((input as Request).headers.get('Authorization')).toBe('Bearer a1')
      return json({ ok: true })
    })
    const response = await createAuthFetch(base as typeof fetch)(new Request(ME))
    expect(response.status).toBe(200)
    expect(base).toHaveBeenCalledTimes(1)
  })

  it('на 401 обновляет токен и повторяет запрос', async () => {
    saveTokens({ access: 'old', refresh: 'r1' })
    const base = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = input instanceof Request ? input.url : String(input)
      if (url.endsWith('/auth/refresh/')) {
        expect(JSON.parse(String(init?.body))).toEqual({ refresh: 'r1' })
        return json({ access: 'new' })
      }
      const auth = (input as Request).headers.get('Authorization')
      return auth === 'Bearer new' ? json({ id: 'u1' }) : json({ detail: 'expired' }, 401)
    })
    const response = await createAuthFetch(base as typeof fetch)(new Request(ME))
    expect(await response.json()).toEqual({ id: 'u1' })
    expect(readTokens()?.access).toBe('new')
  })

  it('завершает сессию, если refresh не принят', async () => {
    saveTokens({ access: 'old', refresh: 'dead' })
    const ended = vi.fn()
    const stop = onSessionEnd(ended)
    const base = vi.fn(async () => json({ detail: 'invalid' }, 401))
    const response = await createAuthFetch(base as typeof fetch)(new Request(ME))
    stop()
    expect(response.status).toBe(401)
    expect(ended).toHaveBeenCalledOnce()
    expect(readTokens()).toBeNull()
  })

  it('не трогает запрос входа', async () => {
    saveTokens({ access: 'a1', refresh: 'r1' })
    const base = vi.fn(async (input: RequestInfo | URL) => {
      expect((input as Request).headers.get('Authorization')).toBeNull()
      return json({ detail: 'bad' }, 401)
    })
    const login = new Request('http://localhost/api/v1/accounts/auth/login/', { method: 'POST', body: '{}' })
    const response = await createAuthFetch(base as typeof fetch)(login)
    expect(response.status).toBe(401)
    expect(base).toHaveBeenCalledTimes(1)
  })
})
