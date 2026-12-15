const dateTime = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

const shortDateTime = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
})

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : dateTime.format(date).replace(',', '')
}

export function formatShort(value: string | null | undefined): string {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : shortDateTime.format(date).replace(',', '')
}

export function fullName(user: { last_name?: string; first_name?: string; middle_name?: string; email?: string }): string {
  const name = [user.last_name, user.first_name, user.middle_name].filter(Boolean).join(' ')
  return name || user.email || ''
}

export function initial(text: string): string {
  return text.trim().charAt(0).toUpperCase() || '?'
}

export function newIdempotencyKey(): string {
  return crypto.randomUUID()
}
