import type {
  AppealPriority,
  AppealStatus,
  Channel,
  OrganizationType,
  ResultType,
} from '../api/types'

// Подписи совпадают с choices бэкенда (apps/appeals/constants.py и др.).

export const STATUS_LABELS: Record<AppealStatus, string> = {
  NEW: 'Новое',
  NEEDS_CLARIFICATION: 'Требуется уточнение',
  REGISTERED: 'Зарегистрировано',
  OPERATOR_REVIEW: 'Проверка оператора',
  ROUTED: 'Направлено',
  ACCEPTED: 'Принято службой',
  ASSIGNED: 'Назначен исполнитель',
  IN_PROGRESS: 'В работе',
  WAITING_INFORMATION: 'Ожидается информация',
  COMPLETED: 'Выполнено',
  REJECTED: 'Отклонено',
  CLOSED: 'Закрыто',
  REOPENED: 'Повторно открыто',
}

export const STATUSES = Object.keys(STATUS_LABELS) as AppealStatus[]

/** Цвет метки статуса: те же группы, что в старой панели. */
export function statusTone(status: AppealStatus): string {
  switch (status) {
    case 'NEW':
    case 'REGISTERED':
    case 'REOPENED':
      return 'st-new'
    case 'OPERATOR_REVIEW':
    case 'ROUTED':
    case 'ACCEPTED':
    case 'ASSIGNED':
    case 'IN_PROGRESS':
      return 'st-in_progress'
    case 'NEEDS_CLARIFICATION':
    case 'WAITING_INFORMATION':
      return 'st-waiting'
    case 'COMPLETED':
    case 'CLOSED':
      return 'st-done'
    case 'REJECTED':
      return 'st-rejected'
  }
}

/** Группы для плиток на главной. */
export const STATUS_GROUPS = {
  incoming: ['NEW', 'NEEDS_CLARIFICATION', 'REGISTERED', 'OPERATOR_REVIEW', 'REOPENED'],
  working: ['ROUTED', 'ACCEPTED', 'ASSIGNED', 'IN_PROGRESS', 'WAITING_INFORMATION'],
  finished: ['COMPLETED', 'CLOSED'],
} satisfies Record<string, AppealStatus[]>

export const PRIORITY_LABELS: Record<AppealPriority, string> = {
  LOW: 'Низкий',
  NORMAL: 'Обычный',
  HIGH: 'Высокий',
  CRITICAL: 'Критический',
}

export const CHANNEL_LABELS: Record<Channel, string> = {
  telegram: 'Telegram',
  whatsapp: 'WhatsApp',
  web: 'Сайт',
  other: 'Другое',
}

export const RESULT_LABELS: Record<ResultType, string> = {
  resolved: 'Решено',
  rejected: 'Отклонено',
  transferred: 'Передано',
  partially_resolved: 'Решено частично',
}

export const ORGANIZATION_TYPE_LABELS: Record<OrganizationType, string> = {
  MAYOR_OFFICE: 'Мэрия',
  GOVERNMENT: 'Госорган',
  MUNICIPAL: 'Муниципальная служба',
  EMERGENCY: 'Экстренная служба',
  OTHER: 'Другое',
}

export const ROLE_LABELS: Record<string, string> = {
  OPERATOR: 'Оператор',
  DISPATCHER: 'Диспетчер',
  EXECUTOR: 'Исполнитель',
  MANAGER: 'Руководитель',
}

export const NOTIFICATION_LABELS: Record<string, string> = {
  appeal_assigned: 'Назначено обращение',
  appeal_reassigned: 'Обращение переназначено',
  reopen_requested: 'Запрос на повторное открытие',
}

export const REOPEN_STATUS_LABELS: Record<string, string> = {
  pending: 'ожидает рассмотрения',
  approved: 'одобрен',
  rejected: 'отклонён',
}

export function label<T extends string>(map: Record<T, string>, value: T | null | undefined): string {
  return value ? (map[value] ?? value) : ''
}
