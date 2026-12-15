import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { api } from '../api/client'
import { unwrap } from '../api/errors'
import type { AppealPriority, AppealStatus, Channel } from '../api/types'
import { Icon } from '../components/Icon'
import { Empty, ErrorNote, Loading, PageHead, Pager } from '../components/ui'
import { useLoad } from '../hooks/useLoad'
import { formatDateTime } from '../lib/format'
import {
  CHANNEL_LABELS,
  PRIORITY_LABELS,
  STATUS_GROUPS,
  STATUS_LABELS,
  STATUSES,
  statusTone,
} from '../lib/labels'
import { loadCategories, loadOrganizations } from '../lib/lookups'

const PAGE_SIZE = 20
const REFRESH_MS = 30_000

function startOfToday(): string {
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  return now.toISOString()
}

async function countAppeals(query: Record<string, string | boolean>): Promise<number> {
  const data = unwrap(await api.GET('/api/v1/appeals/', { params: { query } }))
  return data.count
}

async function countStatuses(statuses: AppealStatus[]): Promise<number> {
  const counts = await Promise.all(statuses.map((status) => countAppeals({ status })))
  return counts.reduce((sum, count) => sum + count, 0)
}

// Фильтр status в API принимает одно значение, а отдельного эндпоинта со
// сводкой нет. Входящие считаются как остаток: все минус в работе,
// завершённые и отклонённые (группы статусов не пересекаются).
async function loadTiles() {
  const [total, today, working, done, rejected, emergency] = await Promise.all([
    countAppeals({}),
    countAppeals({ created_after: startOfToday() }),
    countStatuses(STATUS_GROUPS.working),
    countStatuses(STATUS_GROUPS.finished),
    countStatuses(['REJECTED']),
    countAppeals({ is_emergency: true }),
  ])
  return { fresh: total - working - done - rejected, today, working, emergency, done }
}

export function AppealsPage() {
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState(params.get('search') ?? '')

  const filters = {
    search: params.get('search') || undefined,
    status: (params.get('status') || undefined) as AppealStatus | undefined,
    category: params.get('category') || undefined,
    organization: params.get('organization') || undefined,
    source_channel: (params.get('channel') || undefined) as Channel | undefined,
    priority: (params.get('priority') || undefined) as AppealPriority | undefined,
    is_emergency: params.get('emergency') === '1' ? true : undefined,
  }
  const page = Number(params.get('page') || 1)
  const key = params.toString()

  const list = useLoad(
    async () => unwrap(await api.GET('/api/v1/appeals/', { params: { query: { ...filters, page } } })),
    [key],
  )
  const tiles = useLoad(loadTiles, [])
  const categories = useLoad(loadCategories, [])
  const organizations = useLoad(loadOrganizations, [])

  const { reload: reloadList } = list
  const { reload: reloadTiles } = tiles
  useEffect(() => {
    const timer = window.setInterval(() => {
      reloadList()
      reloadTiles()
    }, REFRESH_MS)
    return () => window.clearInterval(timer)
  }, [reloadList, reloadTiles])

  function update(name: string, value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(name, value)
    else next.delete(name)
    next.delete('page')
    setParams(next)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    update('search', search.trim())
  }

  const hasFilters = [...params.keys()].some((name) => name !== 'page')

  return (
    <>
      <PageHead title="Обращения" />

      <div className="tiles">
        <div className="card tile t-new">
          <div className="ic"><Icon name="inbox" /></div>
          <div>
            <b>{tiles.data?.fresh ?? '·'}</b>
            <span>Новые</span>
            <small>+{tiles.data?.today ?? 0} поступило сегодня</small>
          </div>
        </div>
        <div className="card tile t-progress">
          <div className="ic"><Icon name="clock" /></div>
          <div><b>{tiles.data?.working ?? '·'}</b><span>В работе</span><small>&nbsp;</small></div>
        </div>
        <div className="card tile t-overdue">
          <div className="ic"><Icon name="bell" /></div>
          <div><b>{tiles.data?.emergency ?? '·'}</b><span>Экстренные</span><small>&nbsp;</small></div>
        </div>
        <div className="card tile t-done">
          <div className="ic"><Icon name="check" /></div>
          <div><b>{tiles.data?.done ?? '·'}</b><span>Завершённые</span><small>выполнено и закрыто</small></div>
        </div>
      </div>

      <form className="filters" onSubmit={submit}>
        <div className="search">
          <Icon name="search" />
          <input
            type="text"
            aria-label="Поиск"
            placeholder="Поиск: номер или текст обращения…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <select aria-label="Статус" value={params.get('status') ?? ''} onChange={(event) => update('status', event.target.value)}>
          <option value="">Статус: все</option>
          {STATUSES.map((status) => (
            <option key={status} value={status}>{STATUS_LABELS[status]}</option>
          ))}
        </select>
        <select aria-label="Категория" value={params.get('category') ?? ''} onChange={(event) => update('category', event.target.value)}>
          <option value="">Категория: все</option>
          {categories.data?.map((category) => (
            <option key={category.id} value={category.id}>{category.name_ru}</option>
          ))}
        </select>
        <select aria-label="Организация" value={params.get('organization') ?? ''} onChange={(event) => update('organization', event.target.value)}>
          <option value="">Организация: все</option>
          {organizations.data?.map((organization) => (
            <option key={organization.id} value={organization.id}>{organization.short_name || organization.name_ru}</option>
          ))}
        </select>
        <select aria-label="Канал" value={params.get('channel') ?? ''} onChange={(event) => update('channel', event.target.value)}>
          <option value="">Канал: все</option>
          {(Object.keys(CHANNEL_LABELS) as Channel[]).map((channel) => (
            <option key={channel} value={channel}>{CHANNEL_LABELS[channel]}</option>
          ))}
        </select>
        <select aria-label="Приоритет" value={params.get('priority') ?? ''} onChange={(event) => update('priority', event.target.value)}>
          <option value="">Приоритет: все</option>
          {(Object.keys(PRIORITY_LABELS) as AppealPriority[]).map((priority) => (
            <option key={priority} value={priority}>{PRIORITY_LABELS[priority]}</option>
          ))}
        </select>
        <label className="checkbox">
          <input
            type="checkbox"
            checked={params.get('emergency') === '1'}
            onChange={(event) => update('emergency', event.target.checked ? '1' : '')}
          />
          Экстренные
        </label>
        <button className="btn ghost">Найти</button>
        {hasFilters && (
          <a
            href="/"
            className="small"
            onClick={(event) => {
              event.preventDefault()
              setSearch('')
              setParams(new URLSearchParams())
            }}
          >
            Сбросить
          </a>
        )}
      </form>

      {list.error && <ErrorNote text={list.error} />}
      <div className="table-wrap">
        {list.loading && !list.data ? (
          <Loading />
        ) : list.data && list.data.results.length > 0 ? (
          <table className="list">
            <thead>
              <tr>
                <th>Заявка</th>
                <th>Категория</th>
                <th>Организация</th>
                <th>Приоритет</th>
                <th>Статус</th>
                <th>Создана</th>
                <th>Исполнитель</th>
              </tr>
            </thead>
            <tbody>
              {list.data.results.map((appeal) => (
                <tr key={appeal.id}>
                  <td className="title-cell">
                    <span className="num">#{appeal.public_number}</span>{' '}
                    <span className={`badge chan-${appeal.source_channel}`}>{CHANNEL_LABELS[appeal.source_channel]}</span>
                    {appeal.is_emergency && <> <span className="badge overdue">Экстренно</span></>}
                    <br />
                    <Link to={`/appeals/${appeal.id}`}>{appeal.category_name || 'Без категории'}</Link>
                    {appeal.is_confidential && <small>конфиденциально</small>}
                  </td>
                  <td>
                    {appeal.category_name ? <span className="chip">{appeal.category_name}</span> : <span className="muted small">нет</span>}
                  </td>
                  <td className="small">
                    {appeal.organization_name || 'не назначена'}
                    {appeal.department_name && <><br /><small className="muted">{appeal.department_name}</small></>}
                  </td>
                  <td>
                    {appeal.priority && <span className={`badge pr-${appeal.priority}`}>{PRIORITY_LABELS[appeal.priority]}</span>}
                  </td>
                  <td>
                    {appeal.status && <span className={`badge ${statusTone(appeal.status)}`}>{STATUS_LABELS[appeal.status]}</span>}
                  </td>
                  <td className="small mono">{formatDateTime(appeal.created_at)}</td>
                  <td className="small">{appeal.assigned_to_name || 'не назначен'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty text={hasFilters ? 'По этим условиям обращений нет.' : 'Обращений пока нет.'} />
        )}
      </div>
      {list.data && (
        <Pager
          page={page}
          count={list.data.count}
          pageSize={PAGE_SIZE}
          shown={list.data.results.length}
          onPage={(next) => {
            const nextParams = new URLSearchParams(params)
            nextParams.set('page', String(next))
            setParams(nextParams)
          }}
        />
      )}
    </>
  )
}
