import { expect, login, nav, test } from './fixtures.ts'

test('неверный пароль показывает ошибку', async ({ page, guard }) => {
  guard.allow(/^POST \/api\/v1\/accounts\/auth\/login\/ 401$/)
  await page.goto('/login')
  await page.getByLabel('Рабочая почта').fill('operator@jalalabad.kg')
  await page.getByLabel('Пароль').fill('wrong-password')
  await page.getByRole('button', { name: 'Войти' }).click()
  await expect(page.getByText('Неверная почта или пароль.')).toBeVisible()
  await expect(page).toHaveURL(/\/login$/)
})

test('без входа открывается страница входа', async ({ page }) => {
  await page.goto('/stats')
  await expect(page).toHaveURL(/\/login$/)
})

test('оператор видит очередь своего подразделения и выходит', async ({ page }) => {
  await login(page, 'operator@jalalabad.kg')
  await expect(page.locator('.whoami')).toContainText('Осмонова')
  await expect(page.locator('.whoami')).toContainText('Оператор')
  await expect(page.locator('tr', { hasText: '#JA-2026-000001' })).toBeVisible()
  await expect(page.locator('tr', { hasText: '#JA-2026-000002' })).toHaveCount(0)
  // Зарегистрированное обращение считается во входящих.
  await expect(page.locator('.tile.t-new b')).toHaveText('1')
  await expect(page.locator('.tile.t-done b')).toHaveText('0')
  await expect(nav(page, 'Сотрудники')).toBeVisible()
  await expect(nav(page, 'Каналы связи')).toHaveCount(0)

  await page.reload()
  await expect(page.locator('.whoami')).toContainText('Осмонова')

  await page.getByTitle('Выйти').click()
  await expect(page).toHaveURL(/\/login$/)
  await page.goto('/')
  await expect(page).toHaveURL(/\/login$/)
})

test('исполнителю не показан раздел сотрудников', async ({ page }) => {
  await login(page, 'executor@jalalabad.kg')
  await expect(page.locator('tr', { hasText: '#JA-2026-000002' })).toBeVisible()
  await expect(nav(page, 'Сотрудники')).toHaveCount(0)
})

test('менеджер видит справочники только для чтения', async ({ page }) => {
  await login(page, 'manager@jalalabad.kg')
  await nav(page, 'Справочники').click()
  await expect(page.locator('tr', { hasText: 'Прорыв водопровода' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Добавить' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Изменить' })).toHaveCount(0)
})
