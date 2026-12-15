import { choose, expect, login, nav, openAppeal, statusBadge, test, toast } from './fixtures.ts'

// Один сквозной путь обращения JA-2026-000001 по ролям из seed_demo.
test.describe.configure({ mode: 'serial' })

test('оператор: переписка, ответ жителю, категория', async ({ page, guard }) => {
  guard.allow(/^POST \/api\/v1\/integrations\/telegram\/appeals\/[^/]+\/reply\/ 502$/)
  await login(page, 'operator@jalalabad.kg')
  await openAppeal(page, 'JA-2026-000001')
  await expect(statusBadge(page)).toHaveText('Зарегистрировано')
  await expect(page.locator('.msg.citizen').first()).toBeVisible()

  // В демо-среде у бота нет токена: бэкенд сохраняет сообщение как failed и отвечает 502.
  await page.getByLabel('Ответ жителю в Telegram').fill('Заявка принята, бригада выедет сегодня.')
  await page.getByRole('button', { name: 'Отправить' }).click()
  await expect(toast(page)).toHaveText('Сообщение не доставлено: Telegram bot token не настроен.')
  await expect(page.locator('.msg.staff', { hasText: 'Заявка принята, бригада выедет сегодня.' })).toBeVisible()

  const details = page.locator('.card', { has: page.getByRole('heading', { name: 'Обращение', exact: true }) })
  await choose(details.getByLabel('Категория'), 'Отсутствие водоснабжения')
  await details.getByRole('button', { name: 'Сохранить' }).click()
  await expect(toast(page)).toHaveText('Категория сохранена.')
  await expect(page.getByRole('heading', { level: 2, name: 'Отсутствие водоснабжения' })).toBeVisible()
})

test('диспетчер: внутренний комментарий и назначение', async ({ page }) => {
  await login(page, 'dispatcher@jalalabad.kg')
  await openAppeal(page, 'JA-2026-000001')
  // Отвечать жителю диспетчеру бэкенд не разрешает: формы ответа нет.
  await expect(page.getByLabel(/Ответ жителю/)).toHaveCount(0)

  await page.getByLabel('Комментарий для сотрудников').fill('Проверить адрес по базе.')
  await page.getByRole('button', { name: 'Добавить комментарий' }).click()
  await expect(toast(page)).toHaveText('Комментарий добавлен.')
  await expect(page.locator('.msg.note-msg', { hasText: 'Проверить адрес по базе.' })).toBeVisible()

  await choose(page.getByLabel('Организация', { exact: true }), 'Жалал-Абад Водоканал')
  await choose(page.getByLabel('Подразделение'), 'Диспетчерская служба')
  await choose(page.getByLabel('Исполнитель'), 'Садыкова Гульнара')
  await page.getByLabel('Комментарий к назначению').fill('Срочно, подтоплен двор.')
  await page.getByRole('button', { name: 'Назначить' }).click()
  await expect(toast(page)).toHaveText('Назначение сохранено.')
  await expect(statusBadge(page)).toHaveText('Назначен исполнитель')
  await expect(page.locator('.msg.system', { hasText: 'Садыкова' }).first()).toBeVisible()
})

test('менеджер: уведомление о назначении и начало работы', async ({ page }) => {
  await login(page, 'manager@jalalabad.kg')
  const counter = nav(page, 'Уведомления').locator('.count')
  await expect(counter).toHaveText('1')

  await nav(page, 'Уведомления').click()
  const item = page.locator('tr', { hasText: '#JA-2026-000001' })
  await item.getByRole('button', { name: 'Прочитано' }).click()
  await expect(counter).toHaveCount(0)

  await nav(page, 'Обращения').click()
  await openAppeal(page, 'JA-2026-000001')
  await choose(page.getByLabel('Перевести в'), 'В работе')
  await page.getByRole('button', { name: 'Изменить статус' }).click()
  await expect(toast(page)).toHaveText('Статус изменён.')
  await expect(statusBadge(page)).toHaveText('В работе')
})

test('недопустимый переход не предлагается', async ({ page }) => {
  await login(page, 'manager@jalalabad.kg')
  await openAppeal(page, 'JA-2026-000001')
  const options = page.getByLabel('Перевести в').locator('option')
  await expect(options.filter({ hasText: 'Закрыто' })).toHaveCount(0)
  await expect(options.filter({ hasText: 'Выполнено' })).toHaveCount(1)
})

test('менеджер фиксирует результат по своему обращению', async ({ page, guard }) => {
  guard.allow(/^POST \/api\/v1\/appeals\/[^/]+\/transition\/ 400$/)
  await login(page, 'manager@jalalabad.kg')
  await openAppeal(page, 'JA-2026-000001')
  await page.getByLabel('Что сделано').fill('Перекрыли задвижку, течь устранена.')
  await page.getByRole('button', { name: 'Зафиксировать' }).click()
  await expect(toast(page)).toHaveText('Результат зафиксирован.')
  await expect(statusBadge(page)).toHaveText('Выполнено')
  await expect(page.locator('.msg.result', { hasText: 'Перекрыли задвижку, течь устранена.' })).toBeVisible()

  // Закрыть нельзя: житель не получил ни одного доставленного ответа.
  await choose(page.getByLabel('Перевести в'), 'Закрыто')
  await expect(page.getByText('Закрыть можно после того, как житель получил итоговый ответ.')).toBeVisible()
  await page.getByRole('button', { name: 'Изменить статус' }).click()
  await expect(toast(page)).toHaveClass(/error/)
  await expect(statusBadge(page)).toHaveText('Выполнено')
})

test('исполнитель: ожидание информации, снова в работе, результат', async ({ page }) => {
  await login(page, 'executor@jalalabad.kg')
  await openAppeal(page, 'JA-2026-000002')
  await expect(statusBadge(page)).toHaveText('В работе')
  await expect(page.getByRole('button', { name: 'Назначить' })).toHaveCount(0)

  // В seed_demo у JA-2026-000002 статус IN_PROGRESS без started_at, и бэкенд
  // не даёт зафиксировать результат. Новый цикл работы ставит started_at.
  await choose(page.getByLabel('Перевести в'), 'Ожидается информация')
  await page.getByLabel('Причина').fill('Нужен номер опоры')
  await page.getByRole('button', { name: 'Изменить статус' }).click()
  await expect(statusBadge(page)).toHaveText('Ожидается информация')
  await expect(page.getByText('Что сделано')).toHaveCount(0)

  await choose(page.getByLabel('Перевести в'), 'В работе')
  await page.getByRole('button', { name: 'Изменить статус' }).click()
  await expect(statusBadge(page)).toHaveText('В работе')

  await page.getByLabel('Что сделано').fill('Заменили лампу и проверили линию.')
  await page.getByRole('button', { name: 'Зафиксировать' }).click()
  await expect(toast(page)).toHaveText('Результат зафиксирован.')
  await expect(statusBadge(page)).toHaveText('Выполнено')
  await expect(page.locator('.msg.result', { hasText: 'Заменили лампу и проверили линию.' })).toBeVisible()
})

test('менеджер службы видит оценку и открывает обращение снова', async ({ page }) => {
  await login(page, 'repair.manager@jalalabad.kg')
  await openAppeal(page, 'JA-2026-000003')
  await expect(statusBadge(page)).toHaveText('Закрыто')
  const rating = page.locator('.card', { has: page.getByRole('heading', { name: 'Оценка жителя' }) })
  await expect(rating).toBeVisible()
  const reopen = page.locator('.card', { has: page.getByRole('heading', { name: 'Повторное открытие' }) })
  await reopen.getByLabel('Комментарий к решению').fill('Проверим ещё раз.')
  await reopen.getByRole('button', { name: 'Открыть снова' }).click()
  await expect(toast(page)).toHaveText('Обращение открыто снова.')
  await expect(statusBadge(page)).toHaveText('Повторно открыто')
  await expect(reopen.getByRole('button', { name: 'Открыть снова' })).toHaveCount(0)
})
