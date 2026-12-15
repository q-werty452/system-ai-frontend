import { api } from '../api/client'
import { unwrap } from '../api/errors'
import type { AppealPriority, AppealStatus, Channel } from '../api/types'
import { ErrorNote, Loading, PageHead } from '../components/ui'
import { useLoad } from '../hooks/useLoad'
import { CHANNEL_LABELS, PRIORITY_LABELS, STATUS_GROUPS, STATUS_LABELS, STATUSES } from '../lib/labels'
import { loadCategories } from '../lib/lookups'

// Отдельного эндпоинта статистики в бэкенде нет, поэтому цифры собираются
// из поля count очереди обращений с нужными фильтрами.

type Query = { status?: AppealStatus; source_channel?: Channel; priority?: AppealPriority; category?: string }

async function count(query: Query): Promise<number> {
  return unwrap(await api.GET('/api/v1/appeals/', { params: { query } })).count
}

interface Row {
  key: string
  label: string
  value: number
}

async function loadStats() {
  const channels = Object.keys(CHANNEL_LABELS) as Channel[]
  const priorities = Object.keys(PRIORITY_LABELS) as AppealPriority[]
  const categories = await loadCategories()
  const [total, byStatus, byChannel, byPriority, byCategory] = await Promise.all([
    count({}),
    Promise.all(STATUSES.map(async (status) => ({ key: status, label: STATUS_LABELS[status], value: await count({ status }) }))),
    Promise.all(channels.map(async (channel) => ({ key: channel, label: CHANNEL_LABELS[channel], value: await count({ source_channel: channel }) }))),
    Promise.all(priorities.map(async (priority) => ({ key: priority, label: PRIORITY_LABELS[priority], value: await count({ priority }) }))),
    Promise.all(categories.map(async (category) => ({ key: category.id, label: category.name_ru, value: await count({ category: category.id }) }))),
  ])
  return { total, byStatus, byChannel, byPriority, byCategory }
}

function Bars({ rows }: { rows: Row[] }) {
  const max = Math.max(1, ...rows.map((row) => row.value))
  const shown = rows.filter((row) => row.value > 0)
  if (shown.length === 0) return <p className="muted small mb0">Данных пока нет.</p>
  return (
    <div>
      {shown
        .sort((a, b) => b.value - a.value)
        .map((row) => (
          <div className="bar-h" key={row.key}>
            <span className="small">{row.label}</span>
            <div className="track"><i style={{ width: `${(row.value / max) * 100}%` }} /></div>
            <b>{row.value}</b>
          </div>
        ))}
    </div>
  )
}

const GROUP_COLORS = { incoming: 'var(--accent)', working: 'var(--warn)', finished: 'var(--ok)', rejected: 'var(--danger)' }

function Donut({ byStatus, total }: { byStatus: Row[]; total: number }) {
  const sum = (codes: AppealStatus[]) =>
    byStatus.filter((row) => codes.includes(row.key as AppealStatus)).reduce((acc, row) => acc + row.value, 0)
  const parts = [
    { name: 'Новые и на проверке', value: sum(STATUS_GROUPS.incoming), color: GROUP_COLORS.incoming },
    { name: 'В работе', value: sum(STATUS_GROUPS.working), color: GROUP_COLORS.working },
    { name: 'Завершены', value: sum(STATUS_GROUPS.finished), color: GROUP_COLORS.finished },
    { name: 'Отклонены', value: sum(['REJECTED']), color: GROUP_COLORS.rejected },
  ]
  const radius = 40
  const length = 2 * Math.PI * radius
  let offset = 0
  return (
    <div className="donut-wrap">
      <svg className="donut" viewBox="0 0 108 108" role="img" aria-label="Обращения по этапам">
        <circle cx="54" cy="54" r={radius} fill="none" stroke="var(--neutral-soft)" strokeWidth="14" />
        {parts.map((part) => {
          if (!total || !part.value) return null
          const dash = (part.value / total) * length
          const circle = (
            <circle
              key={part.name}
              cx="54"
              cy="54"
              r={radius}
              fill="none"
              stroke={part.color}
              strokeWidth="14"
              strokeDasharray={`${dash} ${length - dash}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 54 54)"
            />
          )
          offset += dash
          return circle
        })}
        <text x="54" y="56" textAnchor="middle" className="donut-total-num">{total}</text>
        <text x="54" y="70" textAnchor="middle" className="donut-total-label">всего</text>
      </svg>
      <ul className="donut-legend">
        {parts.map((part) => (
          <li key={part.name}>
            <i style={{ background: part.color }} />
            <b>{part.value}</b>
            {part.name}
          </li>
        ))}
      </ul>
    </div>
  )
}

export function StatsPage() {
  const stats = useLoad(loadStats, [])
  return (
    <>
      <PageHead title="Статистика" />
      {stats.error && <ErrorNote text={stats.error} />}
      {stats.loading && !stats.data ? (
        <Loading />
      ) : stats.data ? (
        <div className="stats-stack">
          <div className="viz-grid">
            <div className="card">
              <h2>По этапам</h2>
              <Donut byStatus={stats.data.byStatus} total={stats.data.total} />
            </div>
            <div className="card">
              <h2>По каналам</h2>
              <Bars rows={stats.data.byChannel} />
            </div>
          </div>
          <div className="viz-grid">
            <div className="card">
              <h2>По категориям</h2>
              <Bars rows={stats.data.byCategory} />
            </div>
            <div className="card">
              <h2>По приоритету</h2>
              <Bars rows={stats.data.byPriority} />
            </div>
          </div>
          <div className="card">
            <h2>По статусам</h2>
            <Bars rows={stats.data.byStatus} />
          </div>
        </div>
      ) : null}
    </>
  )
}
