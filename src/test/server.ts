import { vi } from 'vitest'

type Handler = (url: URL, request: Request) => unknown

/**
 * Подменяет fetch: ответ ищется по "МЕТОД путь". Неизвестный запрос
 * роняет тест, чтобы ни один вызов не прошёл мимо проверки.
 */
export function mockApi(routes: Record<string, Handler | unknown>) {
  const calls: string[] = []
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = input instanceof Request ? input : new Request(input, init)
    const url = new URL(request.url)
    const key = `${request.method} ${url.pathname}`
    calls.push(`${key}${url.search}`)
    if (!(key in routes)) throw new Error(`Неожиданный запрос: ${key}`)
    const route = routes[key]
    const body = typeof route === 'function' ? await (route as Handler)(url, request) : route
    if (body instanceof Response) return body
    return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
  })
  vi.stubGlobal('fetch', fetchMock)
  return { calls, fetchMock }
}

export function page<T>(results: T[], count = results.length) {
  return { count, next: null, previous: null, results }
}
