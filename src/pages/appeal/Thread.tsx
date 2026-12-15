import type { AppealDetail, AppealStatus, Channel, ResultType, TimelineEvent } from '../../api/types'
import { formatShort } from '../../lib/format'
import { CHANNEL_LABELS, REOPEN_STATUS_LABELS, RESULT_LABELS, STATUS_LABELS, label } from '../../lib/labels'

type Payload = Record<string, unknown>

function text(payload: Payload, key: string): string {
  const value = payload[key]
  return typeof value === 'string' ? value : ''
}

// MessageStatus из apps/communications/constants.py
const MESSAGE_STATUS: Record<string, string> = {
  received: 'получено',
  pending: 'ожидает отправки',
  sent: 'отправлено',
  failed: 'ошибка отправки',
}

/** Одно событие хронологии в виде реплики или служебной строки. */
function ThreadItem({ event }: { event: TimelineEvent }) {
  const payload = event.payload as Payload
  const when = formatShort(event.occurred_at)
  const actor = event.actor_name

  switch (event.event_type) {
    case 'message.inbound':
      return (
        <div className="msg citizen">
          <div className="author">Житель · {label(CHANNEL_LABELS, text(payload, 'channel') as Channel)}</div>
          {text(payload, 'text') || <span className="muted">[{text(payload, 'message_type') || 'вложение'}]</span>}
          <small>{when}</small>
        </div>
      )
    case 'message.outbound':
      return (
        <div className="msg staff">
          <div className="author">Ответ жителю</div>
          {text(payload, 'text')}
          <small>
            {when} · {MESSAGE_STATUS[text(payload, 'status')] ?? text(payload, 'status')}
          </small>
        </div>
      )
    case 'comment.added':
      return (
        <div className="msg note-msg">
          <div className="author">
            {payload.is_internal ? 'Внутренний комментарий' : 'Комментарий'}
            {actor && ` · ${actor}`}
          </div>
          {text(payload, 'text')}
          <small>{when}</small>
        </div>
      )
    case 'result.recorded':
      return (
        <div className="msg result">
          <div className="author">
            Результат: {label(RESULT_LABELS, text(payload, 'result_type') as ResultType)}
            {actor && ` · ${actor}`}
          </div>
          {text(payload, 'description')}
          <small>{when}</small>
        </div>
      )
    case 'status.changed': {
      const from = label(STATUS_LABELS, text(payload, 'from_status') as AppealStatus)
      const to = label(STATUS_LABELS, text(payload, 'to_status') as AppealStatus)
      const reason = text(payload, 'reason') || text(payload, 'comment')
      return (
        <div className="msg system">
          {from ? `${from} → ${to}` : `Статус: ${to}`}
          {reason && `. ${reason}`}
          {actor && ` (${actor})`} · {when}
        </div>
      )
    }
    case 'assignment.created':
      return (
        <div className="msg system">
          Назначено: {[text(payload, 'organization'), text(payload, 'department'), text(payload, 'assigned_to')]
            .filter(Boolean)
            .join(', ')}
          {text(payload, 'reason') && `. ${text(payload, 'reason')}`}
          {actor && ` (${actor})`} · {when}
        </div>
      )
    case 'reopen.requested':
      return (
        <div className="msg system">
          Житель просит открыть обращение снова: «{text(payload, 'reason')}», запрос{' '}
          {REOPEN_STATUS_LABELS[text(payload, 'status')] ?? text(payload, 'status')} · {when}
        </div>
      )
    case 'reopen.reviewed':
      return (
        <div className="msg system">
          Запрос на повторное открытие {REOPEN_STATUS_LABELS[text(payload, 'status')] ?? ''}
          {actor && ` (${actor})`} · {when}
        </div>
      )
    default:
      return null
  }
}

export function Thread({ appeal, events }: { appeal: AppealDetail; events: TimelineEvent[] }) {
  const visible = events.filter((event) => !event.event_type.startsWith('audit.'))
  const hasInbound = visible.some((event) => event.event_type === 'message.inbound')
  return (
    <div className="thread">
      {!hasInbound && appeal.original_text && (
        <div className="msg citizen">
          <div className="author">Текст обращения</div>
          {appeal.original_text}
          <small>{formatShort(appeal.created_at)}</small>
        </div>
      )}
      {visible.map((event, index) => (
        <ThreadItem key={`${event.event_type}-${event.occurred_at}-${index}`} event={event} />
      ))}
      {visible.length === 0 && !appeal.original_text && <p className="muted small">Событий пока нет.</p>}
    </div>
  )
}
