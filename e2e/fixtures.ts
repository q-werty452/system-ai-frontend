import { test as base, expect, type Locator, type Page } from '@playwright/test'

export const DEMO_PASSWORD = process.env.E2E_DEMO_PASSWORD ?? 'demo-password-2026'
export const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? ''
export const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? ''

type Guard = { allow: (pattern: RegExp) => void }

/**
 * Каждый тест следит за консолью браузера и ответами API: любая ошибка
 * JavaScript или неожиданный 4xx/5xx роняет тест. Ожидаемые ошибки
 * (например, 502 от Telegram без токена) разрешаются через guard.allow.
 */
export const test = base.extend<{ guard: Guard }>({
  guard: [
    async ({ page }, use) => {
      const problems: string[] = []
      // Роли исполнителя узнаются по ответу 403 от /staff/ (см. AuthContext).
      const allowed: RegExp[] = [/^GET \/api\/v1\/staff\/\?search=[^&]+ 403$/]
      page.on('console', (message) => {
        if (message.type() !== 'error') return
        const text = message.text()
        // Браузер пишет в консоль каждый ответ 4xx/5xx; их проверяем ниже.
        if (text.startsWith('Failed to load resource')) return
        problems.push(`console: ${text}`)
      })
      page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`))
      page.on('response', (response) => {
        const url = new URL(response.url())
        if (!url.pathname.startsWith('/api/') || response.status() < 400) return
        const line = `${response.request().method()} ${url.pathname}${url.search} ${response.status()}`
        if (!allowed.some((pattern) => pattern.test(line))) problems.push(`api: ${line}`)
      })
      await use({ allow: (pattern) => allowed.push(pattern) })
      expect(problems, 'ошибки в консоли или в ответах API').toEqual([])
    },
    { auto: true },
  ],
})

export { expect }

export async function login(page: Page, email: string, password = DEMO_PASSWORD) {
  await page.goto('/login')
  await page.getByLabel('Рабочая почта').fill(email)
  await page.getByLabel('Пароль').fill(password)
  await page.getByRole('button', { name: 'Войти' }).click()
  await expect(page.locator('.whoami')).toBeVisible()
}

export async function openAppeal(page: Page, number: string) {
  await page.getByPlaceholder('Поиск: номер или текст обращения…').fill(number)
  await page.getByRole('button', { name: 'Найти' }).click()
  const row = page.locator('tr', { hasText: `#${number}` })
  await row.getByRole('link').first().click()
  await expect(page.getByRole('heading', { level: 1, name: `#${number}` })).toBeVisible()
}

/** Выбор пункта списка по части текста. */
export async function choose(select: Locator, text: string | RegExp) {
  const option = select.locator('option').filter({ hasText: text })
  await expect(option).toHaveCount(1)
  await select.selectOption((await option.getAttribute('value')) ?? '')
}

export function toast(page: Page) {
  return page.locator('.toast')
}

export function statusBadge(page: Page) {
  return page.locator('.page-head .badge').nth(1)
}

/** Пункт бокового меню. */
export function nav(page: Page, name: string) {
  return page.locator('.sidebar .nav').getByRole('link', { name: new RegExp(`^${name}`) })
}
