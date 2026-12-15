import { useEffect, useState, type FormEvent } from 'react'
import type {
  AppealAttachment,
  AppealCategory,
  AppealDetail,
  AppealRating,
  AppealStatus,
  Department,
  Organization,
  ResultType,
  StaffMembership,
} from '../../api/types'
import { useAuth } from '../../auth/context'
import { formatDateTime } from '../../lib/format'
import { PRIORITY_LABELS, REOPEN_STATUS_LABELS, RESULT_LABELS, STATUS_LABELS, statusTone } from '../../lib/labels'
import { loadDepartments } from '../../lib/lookups'
import { can } from '../../lib/permissions'
import { availableTransitions } from '../../lib/workflow'
import * as actions from './actions'
import type { ReopenRequestItem } from './actions'

type Run = (task: () => Promise<unknown>, done: string) => Promise<boolean>

const STATUS_HINTS: Partial<Record<AppealStatus, string>> = {
  IN_PROGRESS: 'Начать работу можно только после назначения исполнителя.',
  COMPLETED: 'Сначала зафиксируйте результат в блоке ниже.',
  CLOSED: 'Закрыть можно после того, как житель получил итоговый ответ.',
}

export function StatusCard({ appeal, run }: { appeal: AppealDetail; run: Run }) {
  const { viewer } = useAuth()
  const status = appeal.status ?? 'NEW'
  const options = availableTransitions(status, viewer)
  const [target, setTarget] = useState<AppealStatus | ''>('')
  const [reason, setReason] = useState('')
  const [comment, setComment] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!target) return
    const ok = await run(() => actions.changeStatus(appeal.id, target, reason.trim(), comment.trim()), 'Статус изменён.')
    if (ok) {
      setTarget('')
      setReason('')
      setComment('')
    }
  }

  return (
    <div className="card">
      <h3>Статус</h3>
      <div className="kv">
        <span>Сейчас</span>
        <b className={`badge ${statusTone(status)}`}>{STATUS_LABELS[status]}</b>
      </div>
      {options.length > 0 ? (
        <form onSubmit={submit}>
          <div className="field">
            <label htmlFor="to-status">Перевести в</label>
            <select id="to-status" value={target} onChange={(event) => setTarget(event.target.value as AppealStatus)}>
              <option value="">Выберите статус</option>
              {options.map((option) => (
                <option key={option} value={option}>{STATUS_LABELS[option]}</option>
              ))}
            </select>
            {target && STATUS_HINTS[target] && <small className="muted">{STATUS_HINTS[target]}</small>}
          </div>
          <div className="field">
            <label htmlFor="to-status-reason">Причина</label>
            <input id="to-status-reason" type="text" value={reason} onChange={(event) => setReason(event.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="to-status-comment">Комментарий</label>
            <input id="to-status-comment" type="text" value={comment} onChange={(event) => setComment(event.target.value)} />
          </div>
          <button className="btn small" disabled={!target}>Изменить статус</button>
        </form>
      ) : (
        <p className="muted small mb0">Дальше статус не меняется.</p>
      )}
    </div>
  )
}

export function DetailsCard({
  appeal,
  categories,
  run,
}: {
  appeal: AppealDetail
  categories: AppealCategory[]
  run: Run
}) {
  const { viewer } = useAuth()
  const [category, setCategory] = useState(appeal.category ?? '')
  const canSet = can(viewer, 'category')

  return (
    <div className="card">
      <h3>Обращение</h3>
      <div className="kv"><span>Приоритет</span><b>{appeal.priority ? PRIORITY_LABELS[appeal.priority] : ''}</b></div>
      <div className="kv"><span>Экстренное</span><b>{appeal.is_emergency ? 'да' : 'нет'}</b></div>
      <div className="kv"><span>Конфиденциальное</span><b>{appeal.is_confidential ? 'да' : 'нет'}</b></div>
      <div className="kv"><span>Нужен оператор</span><b>{appeal.requires_operator ? 'да' : 'нет'}</b></div>
      <hr className="sep" />
      <form
        className="inline-field"
        onSubmit={(event) => {
          event.preventDefault()
          if (category) void run(() => actions.setCategory(appeal.id, category), 'Категория сохранена.')
        }}
      >
        <label htmlFor="category">Категория</label>
        <div className="row" style={{ flexWrap: 'nowrap' }}>
          <select id="category" value={category} disabled={!canSet} onChange={(event) => setCategory(event.target.value)}>
            <option value="">Не выбрана</option>
            {categories.map((item) => (
              <option key={item.id} value={item.id}>{item.name_ru}</option>
            ))}
          </select>
          {canSet && (
            <button className="btn ghost small" disabled={!category || category === appeal.category}>
              Сохранить
            </button>
          )}
        </div>
      </form>
    </div>
  )
}

export function AssignCard({
  appeal,
  organizations,
  run,
}: {
  appeal: AppealDetail
  organizations: Organization[]
  run: Run
}) {
  const { viewer } = useAuth()
  const canAssign = can(viewer, 'assign')
  const [organization, setOrganization] = useState(appeal.organization ?? '')
  const [department, setDepartment] = useState(appeal.department ?? '')
  const [assignee, setAssignee] = useState(appeal.assigned_to ?? '')
  const [reason, setReason] = useState('')
  const [departments, setDepartments] = useState<Department[]>([])
  const [staff, setStaff] = useState<StaffMembership[] | null>([])

  useEffect(() => {
    if (!organization || !canAssign) return
    let alive = true
    loadDepartments(organization)
      .then((items) => alive && setDepartments(items))
      .catch(() => alive && setDepartments([]))
    return () => {
      alive = false
    }
  }, [organization, canAssign])

  useEffect(() => {
    if (!organization || !canAssign) return
    let alive = true
    actions
      .loadStaff(organization, department || undefined)
      .then((items) => alive && setStaff(items))
      .catch(() => alive && setStaff(null))
    return () => {
      alive = false
    }
  }, [organization, department, canAssign])

  async function submit(event: FormEvent) {
    event.preventDefault()
    const ok = await run(
      () => actions.assign(appeal.id, organization, department || null, assignee || null, reason.trim()),
      'Назначение сохранено.',
    )
    if (ok) setReason('')
  }

  return (
    <div className="card">
      <h3>Исполнение</h3>
      <div className="kv"><span>Организация</span><b>{appeal.organization_name || 'нет'}</b></div>
      <div className="kv"><span>Подразделение</span><b>{appeal.department_name || 'нет'}</b></div>
      <div className="kv"><span>Исполнитель</span><b>{appeal.assigned_to_name || 'нет'}</b></div>
      {canAssign && (
        <form onSubmit={submit}>
          <hr className="sep" />
          <div className="field">
            <label htmlFor="assign-org">Организация</label>
            <select
              id="assign-org"
              value={organization}
              onChange={(event) => {
                setOrganization(event.target.value)
                setDepartment('')
                setAssignee('')
              }}
              required
            >
              <option value="">Выберите</option>
              {organizations.map((item) => (
                <option key={item.id} value={item.id}>{item.short_name || item.name_ru}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="assign-dep">Подразделение</label>
            <select
              id="assign-dep"
              value={department}
              onChange={(event) => {
                setDepartment(event.target.value)
                setAssignee('')
              }}
            >
              <option value="">Без подразделения</option>
              {departments.map((item) => (
                <option key={item.id} value={item.id}>{item.name_ru}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="assign-user">Исполнитель</label>
            <select id="assign-user" value={assignee} onChange={(event) => setAssignee(event.target.value)}>
              <option value="">Без исполнителя</option>
              {(staff ?? []).map((item) => (
                <option key={item.id} value={item.user_id}>
                  {item.full_name}{item.department_name ? `, ${item.department_name}` : ''}
                </option>
              ))}
            </select>
            {staff === null && <small className="muted">Список сотрудников недоступен.</small>}
          </div>
          <div className="field">
            <label htmlFor="assign-reason">Комментарий к назначению</label>
            <input id="assign-reason" type="text" value={reason} onChange={(event) => setReason(event.target.value)} />
          </div>
          <button className="btn small" disabled={!organization}>Назначить</button>
        </form>
      )}
    </div>
  )
}

export function ResultCard({ appeal, run }: { appeal: AppealDetail; run: Run }) {
  const { viewer } = useAuth()
  const [resultType, setResultType] = useState<ResultType>('resolved')
  const [description, setDescription] = useState('')
  if (appeal.status !== 'IN_PROGRESS' || !can(viewer, 'complete')) return null

  return (
    <div className="card">
      <h3>Результат</h3>
      <form
        onSubmit={async (event) => {
          event.preventDefault()
          const ok = await run(
            () => actions.complete(appeal.id, resultType, description.trim()),
            'Результат зафиксирован.',
          )
          if (ok) setDescription('')
        }}
      >
        <div className="field">
          <label htmlFor="result-type">Итог</label>
          <select id="result-type" value={resultType} onChange={(event) => setResultType(event.target.value as ResultType)}>
            {(Object.keys(RESULT_LABELS) as ResultType[]).map((item) => (
              <option key={item} value={item}>{RESULT_LABELS[item]}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="result-text">Что сделано</label>
          <textarea id="result-text" value={description} onChange={(event) => setDescription(event.target.value)} required />
        </div>
        <button className="btn small" disabled={!description.trim()}>Зафиксировать</button>
      </form>
    </div>
  )
}

export function DatesCard({ appeal }: { appeal: AppealDetail }) {
  const rows: [string, string | null | undefined][] = [
    ['Создано', appeal.created_at],
    ['Зарегистрировано', appeal.registered_at],
    ['Принято', appeal.accepted_at],
    ['Работа начата', appeal.started_at],
    ['Выполнено', appeal.completed_at],
    ['Закрыто', appeal.closed_at],
  ]
  return (
    <div className="card">
      <h3>Сроки</h3>
      {rows
        .filter(([, value]) => value)
        .map(([name, value]) => (
          <div className="kv" key={name}>
            <span>{name}</span>
            <b className="mono small">{formatDateTime(value)}</b>
          </div>
        ))}
    </div>
  )
}

function yesNo(value: boolean | null | undefined): string {
  if (value == null) return 'не ответил'
  return value ? 'да' : 'нет'
}

export function RatingCard({ rating }: { rating: AppealRating | null }) {
  if (!rating) return null
  return (
    <div className="card">
      <h3>Оценка жителя</h3>
      <div className="kv"><span>Оценка</span><b>{rating.score} из 5</b></div>
      <div className="kv"><span>Проблема решена</span><b>{yesNo(rating.problem_resolved)}</b></div>
      <div className="kv"><span>Довольны сроком</span><b>{yesNo(rating.speed_satisfied)}</b></div>
      <div className="kv"><span>Ответ понятен</span><b>{yesNo(rating.response_clear)}</b></div>
      {rating.comment && <p className="small mb0">«{rating.comment}»</p>}
    </div>
  )
}

const ATTACHMENT_TYPES: Record<string, string> = {
  photo: 'Фото',
  document: 'Документ',
  result_photo: 'Фото результата',
  other: 'Файл',
}

export function AttachmentsCard({ attachments }: { attachments: AppealAttachment[] }) {
  if (attachments.length === 0) return null
  return (
    <div className="card">
      <h3>Вложения</h3>
      {attachments.map((item) => (
        <div className="kv" key={item.id}>
          <span>{ATTACHMENT_TYPES[item.attachment_type] ?? item.attachment_type}</span>
          <b className="small">
            {item.file.original_name} ({Math.ceil(item.file.size / 1024)} КБ)
          </b>
        </div>
      ))}
    </div>
  )
}

export function ReopenCard({ requests, run }: { requests: ReopenRequestItem[]; run: Run }) {
  const { viewer } = useAuth()
  const [comment, setComment] = useState('')
  if (requests.length === 0) return null
  const canReview = can(viewer, 'reviewReopen')

  return (
    <div className="card">
      <h3>Повторное открытие</h3>
      {requests.map((request) => (
        <div key={request.id} className="note">
          «{request.reason}»
          <small>
            {formatDateTime(request.created_at)} · {REOPEN_STATUS_LABELS[request.status] ?? request.status}
          </small>
          {request.status === 'pending' && canReview && (
            <div className="stack" style={{ marginTop: 8 }}>
              <input
                type="text"
                aria-label="Комментарий к решению"
                placeholder="Комментарий к решению"
                value={comment}
                onChange={(event) => setComment(event.target.value)}
              />
              <div className="row">
                <button
                  className="btn small"
                  onClick={() => void run(() => actions.reviewReopen(request.id, 'approve', comment.trim()), 'Обращение открыто снова.')}
                >
                  Открыть снова
                </button>
                <button
                  className="btn ghost small danger-text"
                  onClick={() => void run(() => actions.reviewReopen(request.id, 'reject', comment.trim()), 'Запрос отклонён.')}
                >
                  Отклонить
                </button>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
