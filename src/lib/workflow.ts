import type { AppealStatus } from '../api/types'

// Копия ALLOWED_TRANSITIONS и TRANSITION_ROLES из
// apps/appeals/services/workflow.py. Бэкенд всё равно проверяет переход сам,
// здесь список нужен только чтобы не показывать заведомо запрещённые кнопки.

export const ALLOWED_TRANSITIONS: Record<AppealStatus, AppealStatus[]> = {
  NEW: ['NEEDS_CLARIFICATION', 'REGISTERED', 'OPERATOR_REVIEW', 'ASSIGNED'],
  NEEDS_CLARIFICATION: ['REGISTERED', 'OPERATOR_REVIEW'],
  REGISTERED: ['OPERATOR_REVIEW', 'ROUTED', 'ASSIGNED'],
  OPERATOR_REVIEW: ['NEEDS_CLARIFICATION', 'ROUTED', 'ASSIGNED', 'REJECTED'],
  ROUTED: ['ACCEPTED', 'ASSIGNED', 'OPERATOR_REVIEW'],
  ACCEPTED: ['ASSIGNED', 'IN_PROGRESS'],
  ASSIGNED: ['IN_PROGRESS'],
  IN_PROGRESS: ['WAITING_INFORMATION', 'COMPLETED', 'REJECTED'],
  WAITING_INFORMATION: ['IN_PROGRESS'],
  COMPLETED: ['CLOSED', 'REOPENED'],
  REJECTED: [],
  CLOSED: ['REOPENED'],
  REOPENED: ['OPERATOR_REVIEW', 'ASSIGNED', 'IN_PROGRESS'],
}

export const TRANSITION_ROLES: Partial<Record<AppealStatus, string[]>> = {
  NEEDS_CLARIFICATION: ['OPERATOR', 'EXECUTOR', 'MANAGER'],
  REGISTERED: ['OPERATOR', 'MANAGER'],
  OPERATOR_REVIEW: ['OPERATOR', 'MANAGER'],
  ROUTED: ['DISPATCHER', 'MANAGER'],
  ACCEPTED: ['EXECUTOR', 'MANAGER'],
  ASSIGNED: ['DISPATCHER', 'MANAGER'],
  IN_PROGRESS: ['EXECUTOR', 'MANAGER'],
  WAITING_INFORMATION: ['EXECUTOR', 'MANAGER'],
  COMPLETED: ['EXECUTOR', 'MANAGER'],
  REJECTED: ['OPERATOR', 'DISPATCHER', 'MANAGER'],
  CLOSED: ['OPERATOR', 'MANAGER'],
  REOPENED: ['OPERATOR', 'MANAGER'],
}

export interface Viewer {
  isStaff: boolean
  /** null, если роли узнать не удалось: тогда решает бэкенд. */
  roles: string[] | null
}

/** Переходы из текущего статуса, доступные сотруднику по ролям. */
export function availableTransitions(status: AppealStatus, viewer: Viewer): AppealStatus[] {
  return ALLOWED_TRANSITIONS[status].filter((next) => {
    const allowed = TRANSITION_ROLES[next] ?? []
    return hasRole(viewer, ...allowed)
  })
}

export function hasRole(viewer: Viewer, ...roles: string[]): boolean {
  if (viewer.isStaff || viewer.roles === null) return true
  const own = viewer.roles
  return roles.some((role) => own.includes(role))
}
