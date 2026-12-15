import { defineConfig } from '@playwright/test'

// Сквозные тесты идут против настоящего бэкенда с демо-данными
// (manage.py seed_demo). Сценарии меняют данные, поэтому запускаются
// по порядку в одном потоке на свежей базе.
const port = Number(process.env.E2E_PORT ?? 5199)
const baseURL = process.env.E2E_BASE_URL ?? `http://127.0.0.1:${port}`

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  timeout: 30_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL,
    locale: 'ru-RU',
    timezoneId: 'Asia/Bishkek',
    channel: process.env.E2E_CHANNEL ?? 'chrome',
    trace: 'off',
  },
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: `npx vite --port ${port} --strictPort --host 127.0.0.1`,
        url: baseURL,
        reuseExistingServer: true,
        timeout: 60_000,
      },
})
