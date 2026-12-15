import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '../api/client'
import { unwrap } from '../api/errors'
import { Empty, ErrorNote, Loading, PageHead, Pager } from '../components/ui'
import { useLoad } from '../hooks/useLoad'
import { formatDateTime } from '../lib/format'

const JOB_STATUS: Record<string, string> = {
  PENDING: 'в очереди',
  PROCESSING: 'обрабатывается',
  SUCCESS: 'готово',
  FAILED: 'ошибка',
  RETRYING: 'повтор',
  CANCELLED: 'отменено',
}

const JOB_TONE: Record<string, string> = {
  PENDING: 'st-new',
  PROCESSING: 'st-in_progress',
  RETRYING: 'st-in_progress',
  SUCCESS: 'st-done',
  FAILED: 'st-rejected',
  CANCELLED: 'st-waiting',
}

export function AiPage() {
  const [tab, setTab] = useState<'jobs' | 'results'>('jobs')
  const [page, setPage] = useState(1)
  const jobs = useLoad(
    async () => (tab === 'jobs' ? unwrap(await api.GET('/api/v1/ai/jobs/', { params: { query: { page } } })) : null),
    [page, tab],
  )
  const results = useLoad(
    async () => (tab === 'results' ? unwrap(await api.GET('/api/v1/ai/results/', { params: { query: { page } } })) : null),
    [page, tab],
  )
  const current = tab === 'jobs' ? jobs : results

  return (
    <>
      <PageHead title="Разбор обращений ИИ" />
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'jobs'} className={tab === 'jobs' ? 'active' : ''} onClick={() => { setTab('jobs'); setPage(1) }}>Задачи</button>
        <button role="tab" aria-selected={tab === 'results'} className={tab === 'results' ? 'active' : ''} onClick={() => { setTab('results'); setPage(1) }}>Результаты</button>
      </div>
      {current.error && <ErrorNote text={current.error} />}
      <div className="table-wrap">
        {current.loading && !current.data ? (
          <Loading />
        ) : tab === 'jobs' ? (
          jobs.data?.results.length ? (
            <table className="list">
              <thead><tr><th>Создана</th><th>Тип</th><th>Статус</th><th>Попытки</th><th>Обращение</th><th>Ошибка</th></tr></thead>
              <tbody>
                {jobs.data.results.map((job) => (
                  <tr key={job.id}>
                    <td className="small mono">{formatDateTime(job.created_at)}</td>
                    <td className="small">{job.job_type}</td>
                    <td><span className={`badge ${JOB_TONE[job.status ?? ''] ?? 'st-waiting'}`}>{JOB_STATUS[job.status ?? ''] ?? job.status}</span></td>
                    <td className="mono">{job.attempts ?? 0}</td>
                    <td className="small">{job.appeal ? <Link to={`/appeals/${job.appeal}`}>открыть</Link> : 'нет'}</td>
                    <td className="small">{job.error_message || job.error_code || ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <Empty icon="bot" text="Задач разбора пока нет." />
          )
        ) : results.data?.results.length ? (
          <table className="list">
            <thead><tr><th>Создан</th><th>Текст после разбора</th><th>Категория</th><th>Срочность</th><th>Уверенность</th><th>Нужен оператор</th></tr></thead>
            <tbody>
              {results.data.results.map((result) => (
                <tr key={result.id}>
                  <td className="small mono">{formatDateTime(result.created_at)}</td>
                  <td className="small">{result.normalized_text}</td>
                  <td className="small mono">{result.category_code || 'нет'}</td>
                  <td className="small">{result.urgency}</td>
                  <td className="mono">{Math.round(result.confidence * 100)}%</td>
                  <td className="small">{result.requires_operator ? 'да' : 'нет'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty icon="bot" text="Результатов пока нет." />
        )}
      </div>
      {current.data && (
        <Pager page={page} count={current.data.count} pageSize={20} shown={current.data.results.length} onPage={setPage} />
      )}
    </>
  )
}
