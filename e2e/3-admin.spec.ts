import { ADMIN_EMAIL, ADMIN_PASSWORD, expect, login, nav, test, toast } from './fixtures.ts'

// Администратор (is_staff) создаётся командой createsuperuser; его почта
// и пароль передаются через E2E_ADMIN_EMAIL и E2E_ADMIN_PASSWORD.
test.describe.configure({ mode: 'serial' })
test.skip(!ADMIN_EMAIL || !ADMIN_PASSWORD, 'не заданы E2E_ADMIN_EMAIL и E2E_ADMIN_PASSWORD')

const stamp = Date.now().toString(36)

test('справочники: добавить и изменить категорию', async ({ page }) => {
  await login(page, ADMIN_EMAIL, ADMIN_PASSWORD)
  await nav(page, 'Справочники').click()
  await expect(page.locator('tr', { hasText: 'Прорыв водопровода' })).toBeVisible()

  await page.getByRole('button', { name: 'Добавить' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Код').fill(`e2e.${stamp}`)
  await dialog.getByLabel('Название', { exact: true }).fill(`Проверка ${stamp}`)
  await dialog.getByLabel('Приоритет по умолчанию').selectOption('HIGH')
  await dialog.getByRole('button', { name: 'Сохранить' }).click()
  await expect(toast(page)).toHaveText('Сохранено.')
  const row = page.locator('tr', { hasText: `Проверка ${stamp}` })
  await expect(row).toContainText('Высокий')

  await row.getByRole('button', { name: 'Изменить' }).click()
  await dialog.getByLabel('Название', { exact: true }).fill(`Проверка ${stamp} изменена`)
  await dialog.getByRole('button', { name: 'Сохранить' }).click()
  await expect(toast(page)).toHaveText('Сохранено.')
  await expect(page.locator('tr', { hasText: `Проверка ${stamp} изменена` })).toBeVisible()

  for (const tab of ['Организации', 'Подразделения', 'Срочность']) {
    await page.getByRole('tab', { name: tab }).click()
    await expect(page.locator('table.list tbody tr').first()).toBeVisible()
  }
})

test('сотрудники: создать, изменить, отключить', async ({ page }) => {
  const email = `e2e.${stamp}@jalalabad.kg`
  await login(page, ADMIN_EMAIL, ADMIN_PASSWORD)
  await nav(page, 'Сотрудники').click()
  await page.getByRole('button', { name: 'Новый сотрудник' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Фамилия').fill('Тестов')
  await dialog.getByLabel('Имя').fill('Бакыт')
  await dialog.getByLabel('Почта').fill(email)
  await dialog.getByLabel('Пароль').fill('e2e-password-2026')
  await dialog.getByRole('button', { name: 'Сохранить' }).click()
  await expect(toast(page)).toHaveText('Сохранено.')

  const row = page.locator('tr', { hasText: email })
  await expect(row).toContainText('Тестов Бакыт')
  await row.getByRole('button', { name: 'Изменить' }).click()
  await dialog.getByLabel('Телефон').fill('+996700000001')
  await dialog.getByRole('button', { name: 'Сохранить' }).click()
  await expect(toast(page)).toHaveText('Сохранено.')
  await expect(row).toContainText('+996700000001')

  page.once('dialog', (confirm) => void confirm.accept())
  await row.getByRole('button', { name: 'Отключить' }).click()
  await expect(toast(page)).toHaveText('Учётная запись деактивирована.')
  await expect(row).toContainText('отключён')

  await page.getByRole('tab', { name: 'Роли и подразделения' }).click()
  await expect(page.locator('tr', { hasText: 'Садыкова Гульнара' })).toBeVisible()
})

test('отключённый сотрудник не может войти', async ({ page, guard }) => {
  guard.allow(/^POST \/api\/v1\/accounts\/auth\/login\/ 401$/)
  // Учётная запись отключена в прошлом тесте: вход должен быть отклонён.
  await page.goto('/login')
  await page.getByLabel('Рабочая почта').fill(`e2e.${stamp}@jalalabad.kg`)
  await page.getByLabel('Пароль').fill('e2e-password-2026')
  await page.getByRole('button', { name: 'Войти' }).click()
  await expect(page.getByText('Неверная почта или пароль.')).toBeVisible()
})

test('статистика, журнал, каналы и разбор ИИ открываются', async ({ page }) => {
  await login(page, ADMIN_EMAIL, ADMIN_PASSWORD)

  await nav(page, 'Статистика').click()
  await expect(page.getByRole('heading', { name: 'По статусам' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'По категориям' })).toBeVisible()

  // Записи журнала появляются от действий с обращениями (2-appeal.spec.ts).
  await nav(page, 'Журнал').click()
  await expect(page.locator('table.list tbody tr').first()).toBeVisible()
  await page.getByLabel('Тип объекта').fill('appeal')
  await page.getByLabel('Тип объекта').press('Enter')
  await expect(page.locator('table.list tbody tr').first()).toBeVisible()

  await nav(page, 'Каналы связи').click()
  await expect(page.getByRole('heading', { name: 'Telegram' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'WhatsApp' })).toBeVisible()

  await nav(page, 'Разбор ИИ').click()
  await expect(page.getByRole('tab').first()).toBeVisible()
  await page.getByRole('tab').nth(1).click()
  await expect(page.getByRole('tab').nth(1)).toHaveAttribute('aria-selected', 'true')
})
