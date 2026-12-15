import { hasRole, type Viewer } from './workflow'

// Роли, которым бэкенд разрешает действие (allowed_roles во views
// system-ai-backend). Администратору (is_staff) доступно всё.
export const ACTION_ROLES = {
  /** integrations/{канал}/appeals/{id}/reply/ и appeals/{id}/messages/outbound/ */
  reply: ['OPERATOR', 'EXECUTOR', 'MANAGER'],
  /** appeals/{id}/comments/ */
  comment: ['OPERATOR', 'DISPATCHER', 'EXECUTOR', 'MANAGER'],
  /** appeals/{id}/category/ */
  category: ['OPERATOR', 'MANAGER'],
  /** appeals/{id}/assign/ */
  assign: ['DISPATCHER', 'MANAGER'],
  /** appeals/{id}/complete/ */
  complete: ['EXECUTOR', 'MANAGER'],
  /** reopen-requests/{id}/review/ */
  reviewReopen: ['OPERATOR', 'MANAGER'],
  /** staff/ */
  staff: ['OPERATOR', 'DISPATCHER', 'MANAGER'],
  /** audit/events/ */
  audit: ['OPERATOR', 'DISPATCHER', 'EXECUTOR', 'MANAGER'],
} as const

export type Action = keyof typeof ACTION_ROLES

export function can(viewer: Viewer, action: Action): boolean {
  return hasRole(viewer, ...ACTION_ROLES[action])
}
