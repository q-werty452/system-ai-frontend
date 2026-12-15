import { describe, expect, it } from 'vitest'
import { ApiError, errorText, unwrap } from './errors'

describe('errorText', () => {
  it('собирает ошибки полей DRF', () => {
    expect(errorText({ to_status: ['Переход ROUTED -> CLOSED запрещён.'] })).toBe(
      'to_status: Переход ROUTED -> CLOSED запрещён.',
    )
  })

  it('берёт detail без имени поля', () => {
    expect(errorText({ detail: 'Недостаточно прав.' })).toBe('Недостаточно прав.')
  })

  it('показывает причину сбоя доставки', () => {
    expect(errorText({ status: 'failed', last_error: 'Telegram bot token не настроен.' })).toBe(
      'Сообщение не доставлено: Telegram bot token не настроен.',
    )
  })

  it('не показывает HTML-страницу ошибки сервера', () => {
    expect(errorText('<!DOCTYPE html><html><title>InvalidStatusTransition</title></html>', 500)).toBe(
      'Ошибка на сервере. Действие не выполнено.',
    )
  })

  it('подставляет текст по коду, если тело пустое', () => {
    expect(errorText(undefined, 403)).toBe('Недостаточно прав для этого действия.')
    expect(errorText(undefined, 418)).toBe('Не удалось выполнить запрос.')
  })
})

describe('unwrap', () => {
  it('возвращает данные успешного ответа', () => {
    expect(unwrap({ data: { ok: true }, response: new Response(null, { status: 200 }) })).toEqual({ ok: true })
  })

  it('пропускает успешный ответ без тела', () => {
    expect(unwrap({ data: undefined, response: new Response(null, { status: 200 }) })).toBeUndefined()
  })

  it('бросает ApiError с кодом и текстом', () => {
    const call = () => unwrap({ error: { detail: 'Нет доступа.' }, response: new Response(null, { status: 403 }) })
    expect(call).toThrow(ApiError)
    expect(call).toThrow('Нет доступа.')
  })
})
