import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderAs } from '../test/render'
import { mockApi, page } from '../test/server'
import { AppealsPage } from './AppealsPage'

const APPEAL = {
  id: 'a1',
  public_number: 'JA-2026-000001',
  status: 'REGISTERED',
  priority: 'HIGH',
  source_channel: 'telegram',
  category: 'c1',
  category_name: 'Прорыв водопровода',
  organization: 'o1',
  organization_name: 'Жалал-Абад Водоканал',
  department: 'd1',
  department_name: 'Диспетчерская служба',
  assigned_to: null,
  assigned_to_name: null,
  is_emergency: true,
  is_confidential: false,
  registered_at: null,
  created_at: '2026-12-16T00:18:12+06:00',
}

// Плитки: всего 20, сегодня 2, в работе 3, выполнено 4 и закрыто 6,
// отклонено 1, экстренных 1. Новые = 20 - 3 - 10 - 1 = 6.
const STATUS_COUNTS: Record<string, number> = { IN_PROGRESS: 3, COMPLETED: 4, CLOSED: 6, REJECTED: 1 }

function countFor(url: URL): number {
  const query = url.searchParams
  if (query.get('page')) return 1
  const status = query.get('status')
  if (status) return STATUS_COUNTS[status] ?? 0
  if (query.get('created_after')) return 2
  if (query.get('is_emergency') === 'true') return 1
  return 20
}

afterEach(() => vi.unstubAllGlobals())

describe('AppealsPage', () => {
  it('показывает плитки и строки очереди', async () => {
    mockApi({
      'GET /api/v1/appeals/': (url: URL) => page(url.searchParams.get('page') ? [APPEAL] : [], countFor(url)),
      'GET /api/v1/categories/': page([{ id: 'c1', name_ru: 'Прорыв водопровода', code: 'water' }]),
      'GET /api/v1/organizations/': page([{ id: 'o1', name_ru: 'Жалал-Абад Водоканал', code: 'W', organization_type: 'MUNICIPAL' }]),
    })
    renderAs(<AppealsPage />)

    const row = (await screen.findByText('#JA-2026-000001')).closest('tr') as HTMLElement
    expect(within(row).getByText('Зарегистрировано')).toBeInTheDocument()
    expect(within(row).getByText('Высокий')).toBeInTheDocument()
    expect(within(row).getByText('Экстренно')).toBeInTheDocument()
    expect(within(row).getByRole('link', { name: 'Прорыв водопровода' })).toHaveAttribute('href', '/appeals/a1')

    expect(await screen.findByText('+2 поступило сегодня')).toBeInTheDocument()
    const tile = (name: string) => screen.getByText(name, { selector: '.tile span' }).parentElement as HTMLElement
    expect(within(tile('Новые')).getByText('6')).toBeInTheDocument()
    expect(within(tile('В работе')).getByText('3')).toBeInTheDocument()
    expect(within(tile('Экстренные')).getByText('1')).toBeInTheDocument()
    expect(within(tile('Завершённые')).getByText('10')).toBeInTheDocument()
  })

  it('передаёт фильтры в запрос', async () => {
    const { calls } = mockApi({
      'GET /api/v1/appeals/': (url: URL) => page([], countFor(url)),
      'GET /api/v1/categories/': page([]),
      'GET /api/v1/organizations/': page([]),
    })
    renderAs(<AppealsPage />)
    await userEvent.selectOptions(screen.getByLabelText('Статус'), 'IN_PROGRESS')
    await userEvent.type(screen.getByLabelText('Поиск'), '000001{enter}')
    expect(await screen.findByText('По этим условиям обращений нет.')).toBeInTheDocument()
    expect(calls.some((call) => call.includes('status=IN_PROGRESS') && call.includes('search=000001'))).toBe(true)
  })
})
