import { describe, expect, it } from 'vitest'
import { formatDateTime, fullName, initial } from './format'

describe('format', () => {
  it('форматирует дату и время', () => {
    expect(formatDateTime('2026-12-16T00:18:12+06:00')).toMatch(/^\d{2}\.\d{2}\.2026 \d{2}:\d{2}$/)
    expect(formatDateTime(null)).toBe('')
    expect(formatDateTime('мусор')).toBe('')
  })

  it('собирает ФИО и первую букву', () => {
    expect(fullName({ last_name: 'Асанов', first_name: 'Нурбек' })).toBe('Асанов Нурбек')
    expect(fullName({ email: 'a@b.kg' })).toBe('a@b.kg')
    expect(initial('асанов')).toBe('А')
    expect(initial('')).toBe('?')
  })
})
