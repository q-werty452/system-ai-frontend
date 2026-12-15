import { useCallback, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { useAuth } from '../../auth/context'
import { useToast } from '../../components/toast'
import { ErrorNote, Loading } from '../../components/ui'
import { useLoad } from '../../hooks/useLoad'
import { formatDateTime } from '../../lib/format'
import { CHANNEL_LABELS, STATUS_LABELS, statusTone } from '../../lib/labels'
import { loadCategories, loadOrganizations } from '../../lib/lookups'
import { can } from '../../lib/permissions'
import * as actions from './actions'
import {
  AssignCard,
  AttachmentsCard,
  DatesCard,
  DetailsCard,
  RatingCard,
  ReopenCard,
  ResultCard,
  StatusCard,
} from './Side'
import { Thread } from './Thread'

export function AppealPage() {
  const { id = '' } = useParams()
  const toast = useToast()
  const { viewer } = useAuth()
  const card = useLoad(() => actions.loadCard(id), [id])
  const extras = useLoad(() => actions.loadExtras(id), [id])
  const categories = useLoad(loadCategories, [])
  const organizations = useLoad(loadOrganizations, [])
  const [reply, setReply] = useState('')
  const [note, setNote] = useState('')
  const [internal, setInternal] = useState(true)
  const [busy, setBusy] = useState(false)

  const { reload } = card
  const { reload: reloadExtras } = extras
  const run = useCallback(
    async (task: () => Promise<unknown>, done: string) => {
      setBusy(true)
      try {
        await task()
        toast(done)
        return true
      } catch (reason) {
        toast(reason instanceof Error ? reason.message : 'Не удалось выполнить действие.', 'error')
        return false
      } finally {
        // Перечитываем и после ошибки: например, недоставленный ответ
        // бэкенд всё равно сохраняет в переписке со статусом failed.
        setBusy(false)
        reload()
        reloadExtras()
      }
    },
    [reload, reloadExtras, toast],
  )

  if (card.loading && !card.data) return <Loading />
  if (card.error || !card.data) return <ErrorNote text={card.error ?? 'Обращение не найдено.'} />

  const { appeal, timeline } = card.data
  const status = appeal.status ?? 'NEW'

  async function sendReply(event: FormEvent) {
    event.preventDefault()
    const ok = await run(() => actions.sendReply(appeal, reply.trim()), 'Ответ отправлен жителю.')
    if (ok) setReply('')
  }

  async function sendNote(event: FormEvent) {
    event.preventDefault()
    const ok = await run(() => actions.addComment(appeal.id, note.trim(), internal), 'Комментарий добавлен.')
    if (ok) setNote('')
  }

  return (
    <>
      <div className="page-head">
        <Link className="btn ghost small" to="/">← К списку</Link>
        <h1>#{appeal.public_number}</h1>
        <span className={`badge chan-${appeal.source_channel}`}>{CHANNEL_LABELS[appeal.source_channel]}</span>
        <span className={`badge ${statusTone(status)}`}>{STATUS_LABELS[status]}</span>
        {appeal.is_emergency && <span className="badge overdue">Экстренно</span>}
        <div className="spacer" />
        <span className="muted small">создано {formatDateTime(appeal.created_at)}</span>
      </div>

      <div className="ticket-grid">
        <div className="stack">
          <div className="card">
            <h2>{appeal.category_name || 'Без категории'}</h2>
            <Thread appeal={appeal} events={timeline} />
            {appeal.normalized_text && (
              <p className="small muted">Текст после разбора ИИ: {appeal.normalized_text}</p>
            )}

            {can(viewer, 'reply') && (
              <form className="reply-box" onSubmit={sendReply}>
                <label htmlFor="reply">Ответ жителю в {CHANNEL_LABELS[appeal.source_channel]}</label>
                <textarea id="reply" value={reply} onChange={(event) => setReply(event.target.value)} />
                <div className="actions">
                  <button className="btn" disabled={busy || !reply.trim()}>Отправить</button>
                </div>
              </form>
            )}

            {can(viewer, 'comment') && (
              <form className="reply-box" onSubmit={sendNote}>
                <label htmlFor="note">Комментарий для сотрудников</label>
                <textarea id="note" value={note} onChange={(event) => setNote(event.target.value)} />
                <div className="actions">
                  <button className="btn ghost" disabled={busy || !note.trim()}>Добавить комментарий</button>
                  <label className="checkbox">
                    <input type="checkbox" checked={internal} onChange={(event) => setInternal(event.target.checked)} />
                    Только для сотрудников
                  </label>
                </div>
              </form>
            )}
          </div>
        </div>

        <div className="side">
          <StatusCard appeal={appeal} run={run} />
          <DetailsCard key={appeal.category ?? ''} appeal={appeal} categories={categories.data ?? []} run={run} />
          <AssignCard
            key={`${appeal.organization}-${appeal.department}-${appeal.assigned_to}`}
            appeal={appeal} organizations={organizations.data ?? []} run={run} />
          <ResultCard appeal={appeal} run={run} />
          <DatesCard appeal={appeal} />
          <ReopenCard requests={extras.data?.reopenRequests ?? []} run={run} />
          <RatingCard rating={extras.data?.rating ?? null} />
          <AttachmentsCard attachments={extras.data?.attachments ?? []} />
        </div>
      </div>
    </>
  )
}
