import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderAs } from '../../test/render'
import { mockApi, page } from '../../test/server'
import { AppealPage } from './AppealPage'

const DETAIL = {
  id: 'a1',
  public_number: 'JA-2026-000002',
  status: 'IN_PROGRESS',
  priority: 'NORMAL',
  source_channel: 'telegram',
  category: 'c1',
  category_name: 'Не горит уличный фонарь',
  organization: 'o1',
  organization_name: 'Жалал-Абад Водоканал',
  department: 'd1',
  department_name: 'Аварийно-ремонтная бригада',
  assigned_to: 'u2',
  assigned_to_name: 'Жумабеков Тилек',
  is_emergency: false,
  is_confidential: false,
  registered_at: '2026-12-16T00:18:12+06:00',
  created_at: '2026-12-16T00:18:12+06:00',
  citizen: 'z1',
  original_text: 'Уже неделю не горит фонарь у школы №5.',
  normalized_text: '',
  requires_operator: false,
  started_at: '2026-12-16T00:20:00+06:00',
  updated_at: '2026-12-16T00:18:12+06:00',
}

const TIMELINE = [
  {
    event_type: 'message.inbound',
    occurred_at: '2026-12-16T00:18:12+06:00',
    actor_id: '',
    actor_name: '',
    payload: { channel: 'telegram', message_type: 'text', status: 'received', text: 'Уже неделю не горит фонарь у школы №5.' },
  },
  {
    event_type: 'status.changed',
    occurred_at: '2026-12-16T00:20:00+06:00',
    actor_id: 'u2',
    actor_name: 'Жумабеков Тилек',
    payload: { from_status: 'ASSIGNED', to_status: 'IN_PROGRESS', reason: '', comment: '' },
  },
  {
    event_type: 'comment.added',
    occurred_at: '2026-12-16T00:21:00+06:00',
    actor_id: 'u2',
    actor_name: 'Жумабеков Тилек',
    payload: { text: 'Выехали на место.', is_internal: true },
  },
  { event_type: 'audit.appeal.updated', occurred_at: '2026-12-16T00:22:00+06:00', actor_id: '', actor_name: '', payload: {} },
]

function routes(extra: Record<string, unknown> = {}) {
  return mockApi({
    'GET /api/v1/appeals/a1/': DETAIL,
    'GET /api/v1/appeals/a1/timeline/': TIMELINE,
    'GET /api/v1/appeals/a1/feedback/': { rating: null, reopen_requests: [], feedback_token: 't' },
    'GET /api/v1/appeals/a1/attachments/': page([]),
    'GET /api/v1/categories/': page([{ id: 'c1', name_ru: 'Не горит уличный фонарь', code: 'lighting' }]),
    'GET /api/v1/organizations/': page([{ id: 'o1', name_ru: 'Жалал-Абад Водоканал', code: 'W', organization_type: 'MUNICIPAL' }]),
    'GET /api/v1/departments/': page([{ id: 'd1', organization: 'o1', name_ru: 'Аварийно-ремонтная бригада', code: 'R' }]),
    'GET /api/v1/staff/': page([]),
    ...extra,
  })
}

afterEach(() => vi.unstubAllGlobals())

describe('AppealPage', () => {
  it('собирает переписку из хронологии', async () => {
    routes()
    renderAs(<AppealPage />, { path: '/appeals/:id', url: '/appeals/a1' })
    expect(await screen.findByText('Уже неделю не горит фонарь у школы №5.')).toBeInTheDocument()
    expect(screen.getByText(/Назначен исполнитель → В работе/)).toBeInTheDocument()
    expect(screen.getByText('Выехали на место.')).toBeInTheDocument()
    expect(screen.getByText(/Внутренний комментарий/)).toBeInTheDocument()
  })

  it('меняет статус через /transition/ с причиной', async () => {
    let sent: unknown = null
    routes({
      'POST /api/v1/appeals/a1/transition/': async (_url: URL, request: Request) => {
        sent = await request.json()
        return { appeal_id: 'a1', from_status: 'IN_PROGRESS', to_status: 'WAITING_INFORMATION', reason: '', comment: '', changed_by: 'u1', created_at: '' }
      },
    })
    renderAs(<AppealPage />, { path: '/appeals/:id', url: '/appeals/a1' })
    await userEvent.selectOptions(await screen.findByLabelText('Перевести в'), 'WAITING_INFORMATION')
    await userEvent.type(screen.getByLabelText('Причина'), 'Нужен номер дома')
    await userEvent.click(screen.getByRole('button', { name: 'Изменить статус' }))
    expect(await screen.findByText('Статус изменён.')).toBeInTheDocument()
    expect(sent).toEqual({ to_status: 'WAITING_INFORMATION', reason: 'Нужен номер дома', comment: '' })
  })

  it('отправляет ответ через Telegram и показывает причину сбоя', async () => {
    let sent: { text?: string; idempotency_key?: string } = {}
    routes({
      'POST /api/v1/integrations/telegram/appeals/a1/reply/': async (_url: URL, request: Request) => {
        sent = await request.json()
        return new Response(JSON.stringify({ status: 'failed', last_error: 'Telegram bot token не настроен.' }), { status: 502 })
      },
    })
    renderAs(<AppealPage />, { path: '/appeals/:id', url: '/appeals/a1' })
    await userEvent.type(await screen.findByLabelText('Ответ жителю в Telegram'), 'Бригада выехала.')
    await userEvent.click(screen.getByRole('button', { name: 'Отправить' }))
    expect(await screen.findByText('Сообщение не доставлено: Telegram bot token не настроен.')).toBeInTheDocument()
    expect(sent.text).toBe('Бригада выехала.')
    expect(sent.idempotency_key).toMatch(/^[0-9a-f-]{36}$/)
  })

  it('исполнитель фиксирует результат', async () => {
    let sent: unknown = null
    routes({
      'POST /api/v1/appeals/a1/complete/': async (_url: URL, request: Request) => {
        sent = await request.json()
        return { id: 'r1', appeal_id: 'a1', result_type: 'resolved', description: '', completed_by: 'u2', completed_at: '' }
      },
    })
    renderAs(<AppealPage />, { path: '/appeals/:id', url: '/appeals/a1', viewer: { isStaff: false, roles: ['EXECUTOR'] } })
    await userEvent.type(await screen.findByLabelText('Что сделано'), 'Лампу заменили.')
    await userEvent.click(screen.getByRole('button', { name: 'Зафиксировать' }))
    expect(await screen.findByText('Результат зафиксирован.')).toBeInTheDocument()
    expect(sent).toEqual({ result_type: 'resolved', description: 'Лампу заменили.' })
    expect(screen.queryByRole('button', { name: 'Назначить' })).not.toBeInTheDocument()
  })
})
