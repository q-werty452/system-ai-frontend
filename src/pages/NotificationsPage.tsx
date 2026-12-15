import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '../api/client'
import { unwrap } from '../api/errors'
import { useLayout } from '../components/outlet'
import { useToast } from '../components/toast'
import { Empty, ErrorNote, Loading, PageHead, Pager } from '../components/ui'
import { useLoad } from '../hooks/useLoad'
import { formatDateTime } from '../lib/format'
import { NOTIFICATION_LABELS } from '../lib/labels'

export function NotificationsPage() {
  const toast = useToast()
  const { reloadUnread } = useLayout()
  const [page, setPage] = useState(1)
  const [onlyUnread, setOnlyUnread] = useState(false)
  const list = useLoad(
    async () =>
      unwrap(
        await api.GET('/api/v1/notifications/', {
          params: { query: { page, is_read: onlyUnread ? false : undefined } },
        }),
      ),
    [page, onlyUnread],
  )

  async function markRead(id: string) {
    try {
      unwrap(await api.POST('/api/v1/notifications/{id}/read/', { params: { path: { id } } }))
      list.reload()
      reloadUnread()
    } catch (reason) {
      toast(reason instanceof Error ? reason.message : 'Не удалось отметить.', 'error')
    }
  }

  return (
    <>
      <PageHead title="Уведомления">
        <label className="checkbox">
          <input
            type="checkbox"
            checked={onlyUnread}
            onChange={(event) => {
              setPage(1)
              setOnlyUnread(event.target.checked)
            }}
          />
          Только непрочитанные
        </label>
      </PageHead>
      {list.error && <ErrorNote text={list.error} />}
      <div className="table-wrap">
        {list.loading && !list.data ? (
          <Loading />
        ) : list.data?.results.length ? (
          <table className="list">
            <thead>
              <tr><th>Когда</th><th>Событие</th><th>Обращение</th><th></th></tr>
            </thead>
            <tbody>
              {list.data.results.map((item) => (
                <tr key={item.id}>
                  <td className="small mono">{formatDateTime(item.created_at)}</td>
                  <td className="title-cell">
                    {!item.is_read && <span className="dot-unread" />} <b>{item.title || NOTIFICATION_LABELS[item.type]}</b>
                    {item.body && <small>{item.body}</small>}
                  </td>
                  <td className="small">
                    {item.appeal ? <Link to={`/appeals/${item.appeal}`}>#{item.appeal_number}</Link> : 'нет'}
                  </td>
                  <td className="right">
                    {!item.is_read && (
                      <button className="btn ghost small" onClick={() => void markRead(item.id)}>Прочитано</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty icon="bell" text="Уведомлений нет." />
        )}
      </div>
      {list.data && (
        <Pager page={page} count={list.data.count} pageSize={20} shown={list.data.results.length} onPage={setPage} />
      )}
    </>
  )
}
