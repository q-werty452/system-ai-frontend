// Разбор ошибок DRF в одну строку для показа сотруднику.

const STATUS_TEXT: Record<number, string> = {
  400: 'Проверьте заполнение полей.',
  401: 'Нужно войти заново.',
  403: 'Недостаточно прав для этого действия.',
  404: 'Запись не найдена или недоступна.',
  429: 'Слишком много запросов, попробуйте позже.',
  500: 'Ошибка на сервере. Действие не выполнено.',
  502: 'Канал связи не ответил, попробуйте ещё раз.',
}

function flatten(value: unknown, prefix = ''): string[] {
  if (value == null) return []
  if (typeof value === 'string') return [prefix ? `${prefix}: ${value}` : value]
  if (Array.isArray(value)) return value.flatMap((item) => flatten(item, prefix))
  if (typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>).flatMap(([key, item]) => {
      const label = key === 'detail' || key === 'non_field_errors' ? prefix : key
      return flatten(item, label)
    })
  }
  return [String(value)]
}

export function errorText(error: unknown, status?: number): string {
  // Ответ канала доставки (Telegram, WhatsApp) при сбое: важна только причина.
  if (error && typeof error === 'object' && 'last_error' in error) {
    const reason = (error as { last_error?: unknown }).last_error
    if (typeof reason === 'string' && reason) return `Сообщение не доставлено: ${reason}`
  }
  // Текст вместо JSON (например, HTML-страница ошибки сервера) не показываем.
  if (typeof error === 'string') return (status && STATUS_TEXT[status]) || 'Не удалось выполнить запрос.'
  const parts = flatten(error).filter(Boolean)
  if (parts.length) return parts.join(' ')
  if (status && STATUS_TEXT[status]) return STATUS_TEXT[status]
  return 'Не удалось выполнить запрос.'
}

export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

/** Возвращает data или бросает ApiError с понятным текстом. */
export function unwrap<T>(result: { data?: T; error?: unknown; response: Response }): T {
  if (result.error !== undefined || result.data === undefined) {
    if (result.response.ok && result.error === undefined) return result.data as T
    throw new ApiError(errorText(result.error, result.response.status), result.response.status)
  }
  return result.data
}
