import { describe, expect, it } from 'vitest'
import { parseFeedback } from './actions'

const rating = {
  id: 'r1',
  appeal: 'a1',
  citizen: 'c1',
  score: 4,
  problem_resolved: true,
  speed_satisfied: true,
  response_clear: true,
  comment: 'Спасибо.',
  created_at: '2026-12-16T00:00:00Z',
}

describe('parseFeedback', () => {
  it('разбирает фактический ответ бэкенда', () => {
    const parsed = parseFeedback({
      rating,
      reopen_requests: [{ id: 'q1', reason: 'Снова', status: 'pending', created_at: '', reviewed_at: null }],
      feedback_token: 't',
    })
    expect(parsed.rating?.score).toBe(4)
    expect(parsed.reopenRequests).toHaveLength(1)
  })

  it('понимает формат из схемы OpenAPI', () => {
    expect(parseFeedback(rating)).toEqual({ rating, reopenRequests: [] })
  })

  it('без оценки возвращает пустой результат', () => {
    expect(parseFeedback(undefined)).toEqual({ rating: null, reopenRequests: [] })
    expect(parseFeedback({ rating: null, reopen_requests: [] })).toEqual({ rating: null, reopenRequests: [] })
  })
})
