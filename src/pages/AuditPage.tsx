import { useState, type FormEvent } from 'react'
import { api } from '../api/client'
import { unwrap } from '../api/errors'
import { Icon } from '../components/Icon'
import { Empty, ErrorNote, Loading, PageHead, Pager } from '../components/ui'
import { useLoad } from '../hooks/useLoad'
import { formatDateTime } from '../lib/format'

function short(value: unknown): string {
  if (value == null) return ''
  const text = JSON.stringify(value, null, 1)
  return text === '{}' ? '' : text
}

export function AuditPage() {
  const [page, setPage] = useState(1)
  const [draft, setDraft] = useState({ search: '', object_type: '', action: '' })
  const [filters, setFilters] = useState(draft)
  const list = useLoad(
    async () =>
      unwrap(
        await api.GET('/api/v1/audit/events/', {
          params: {
            query: {
              page,
              search: filters.search || undefined,
              object_type: filters.object_type || undefined,
              action: filters.action || undefined,
            },
          },
        }),
      ),
    [page, filters],
  )

  function submit(event: FormEvent) {
    event.preventDefault()
    setPage(1)
    setFilters(draft)
  }

  return (
    <>
      <PageHead title="Журнал действий" />
      <form className="filters" onSubmit={submit}>
        <div className="search">
          <Icon name="search" />
          <input
            type="text"
            aria-label="Поиск по журналу"
            placeholder="Поиск…"
            value={draft.search}
            onChange={(event) => setDraft({ ...draft, search: event.target.value })}
          />
        </div>
        <input
          type="text"
          style={{ width: 180 }}
          aria-label="Тип объекта"
          placeholder="Тип объекта, например appeal"
          value={draft.object_type}
          onChange={(event) => setDraft({ ...draft, object_type: event.target.value })}
        />
        <input
          type="text"
          style={{ width: 180 }}
          aria-label="Действие"
          placeholder="Действие"
          value={draft.action}
          onChange={(event) => setDraft({ ...draft, action: event.target.value })}
        />
        <button className="btn ghost">Найти</button>
      </form>
      {list.error && <ErrorNote text={list.error} />}
      <div className="table-wrap">
        {list.loading && !list.data ? (
          <Loading />
        ) : list.data?.results.length ? (
          <table className="list">
            <thead>
              <tr><th>Когда</th><th>Сотрудник</th><th>Действие</th><th>Объект</th><th>Изменения</th></tr>
            </thead>
            <tbody>
              {list.data.results.map((event) => (
                <tr key={event.id}>
                  <td className="small mono">{formatDateTime(event.created_at)}</td>
                  <td className="small">{event.actor_name || 'система'}</td>
                  <td><span className="chip">{event.action}</span></td>
                  <td className="small">
                    {event.object_type}
                    <br />
                    <small className="muted mono">{event.object_id}</small>
                  </td>
                  <td className="small" style={{ maxWidth: 380 }}>
                    {short(event.before_data) && <pre className="json">было: {short(event.before_data)}</pre>}
                    {short(event.after_data) && <pre className="json">стало: {short(event.after_data)}</pre>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty icon="shield" text="Записей нет." />
        )}
      </div>
      {list.data && (
        <Pager page={page} count={list.data.count} pageSize={20} shown={list.data.results.length} onPage={setPage} />
      )}
    </>
  )
}
