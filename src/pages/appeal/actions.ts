import { api } from '../../api/client'
import { unwrap } from '../../api/errors'
import type { AppealDetail, AppealRating, AppealStatus, ResultType } from '../../api/types'
import { newIdempotencyKey } from '../../lib/format'

// Все действия карточки обращения. Пути и тела сверены со схемой OpenAPI
// бэкенда: TypeScript не соберёт проект, если путь или поле не совпадут.

export async function sendReply(appeal: AppealDetail, text: string) {
  const body = { text, idempotency_key: newIdempotencyKey() }
  const path = { id: appeal.id }
  if (appeal.source_channel === 'telegram') {
    return unwrap(await api.POST('/api/v1/integrations/telegram/appeals/{id}/reply/', { params: { path }, body }))
  }
  if (appeal.source_channel === 'whatsapp') {
    return unwrap(await api.POST('/api/v1/integrations/whatsapp/appeals/{id}/reply/', { params: { path }, body }))
  }
  return unwrap(await api.POST('/api/v1/appeals/{id}/messages/outbound/', { params: { path }, body }))
}

export async function addComment(id: string, text: string, isInternal: boolean) {
  return unwrap(
    await api.POST('/api/v1/appeals/{id}/comments/', {
      params: { path: { id } },
      body: { text, is_internal: isInternal },
    }),
  )
}

export async function changeStatus(id: string, toStatus: AppealStatus, reason: string, comment: string) {
  return unwrap(
    await api.POST('/api/v1/appeals/{id}/transition/', {
      params: { path: { id } },
      body: { to_status: toStatus, reason, comment },
    }),
  )
}

export async function setCategory(id: string, category: string) {
  return unwrap(await api.POST('/api/v1/appeals/{id}/category/', { params: { path: { id } }, body: { category } }))
}

export async function assign(
  id: string,
  organization: string,
  department: string | null,
  assignedTo: string | null,
  reason: string,
) {
  return unwrap(
    await api.POST('/api/v1/appeals/{id}/assign/', {
      params: { path: { id } },
      body: { organization, department, assigned_to: assignedTo, reason },
    }),
  )
}

export async function complete(id: string, resultType: ResultType, description: string) {
  return unwrap(
    await api.POST('/api/v1/appeals/{id}/complete/', {
      params: { path: { id } },
      body: { result_type: resultType, description },
    }),
  )
}

export async function loadCard(id: string) {
  const path = { id }
  const [appeal, timeline] = await Promise.all([
    api.GET('/api/v1/appeals/{id}/', { params: { path } }),
    api.GET('/api/v1/appeals/{id}/timeline/', { params: { path } }),
  ])
  return { appeal: unwrap(appeal), timeline: unwrap(timeline) }
}

export interface ReopenRequestItem {
  id: string
  reason: string
  status: string
  created_at: string
  reviewed_at: string | null
}

export interface FeedbackInfo {
  rating: AppealRating | null
  reopenRequests: ReopenRequestItem[]
}

/**
 * Схема OpenAPI описывает ответ /feedback/ как AppealRating, а бэкенд
 * на самом деле отдаёт { rating, reopen_requests, feedback_token }.
 * Разбираем оба варианта, чтобы фронт не сломался, когда схему поправят.
 */
export function parseFeedback(raw: unknown): FeedbackInfo {
  if (!raw || typeof raw !== 'object') return { rating: null, reopenRequests: [] }
  const value = raw as Record<string, unknown>
  if ('rating' in value || 'reopen_requests' in value) {
    return {
      rating: (value.rating as AppealRating | null) ?? null,
      reopenRequests: Array.isArray(value.reopen_requests) ? (value.reopen_requests as ReopenRequestItem[]) : [],
    }
  }
  return { rating: 'score' in value ? (raw as AppealRating) : null, reopenRequests: [] }
}

export async function loadExtras(id: string) {
  const path = { appeal_id: id }
  const [feedback, attachments] = await Promise.all([
    api.GET('/api/v1/appeals/{appeal_id}/feedback/', { params: { path } }),
    api.GET('/api/v1/appeals/{appeal_id}/attachments/', { params: { path } }),
  ])
  return {
    ...parseFeedback(feedback.data),
    attachments: attachments.data?.results ?? [],
  }
}

export async function reviewReopen(id: string, decision: 'approve' | 'reject', comment: string) {
  return unwrap(
    await api.POST('/api/v1/reopen-requests/{id}/review/', {
      params: { path: { id } },
      body: { decision, comment },
    }),
  )
}

export async function loadStaff(organization: string, department?: string) {
  const result = await api.GET('/api/v1/staff/', { params: { query: { organization, department } } })
  return result.data?.results ?? null
}
