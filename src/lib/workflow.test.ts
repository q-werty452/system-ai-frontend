import { describe, expect, it } from 'vitest'
import { availableTransitions, hasRole } from './workflow'

describe('availableTransitions', () => {
  it('администратору доступны все разрешённые переходы', () => {
    expect(availableTransitions('REGISTERED', { isStaff: true, roles: [] })).toEqual([
      'OPERATOR_REVIEW',
      'ROUTED',
      'ASSIGNED',
    ])
  })

  it('диспетчер видит только свои переходы', () => {
    expect(availableTransitions('REGISTERED', { isStaff: false, roles: ['DISPATCHER'] })).toEqual(['ROUTED', 'ASSIGNED'])
  })

  it('исполнитель работает с обращением в работе', () => {
    expect(availableTransitions('IN_PROGRESS', { isStaff: false, roles: ['EXECUTOR'] })).toEqual([
      'WAITING_INFORMATION',
      'COMPLETED',
    ])
  })

  it('из отклонённого переходов нет', () => {
    expect(availableTransitions('REJECTED', { isStaff: true, roles: [] })).toEqual([])
  })

  it('если роли неизвестны, решение оставляем бэкенду', () => {
    expect(availableTransitions('COMPLETED', { isStaff: false, roles: null })).toEqual(['CLOSED', 'REOPENED'])
  })
})

describe('hasRole', () => {
  it('проверяет пересечение ролей', () => {
    expect(hasRole({ isStaff: false, roles: ['OPERATOR'] }, 'MANAGER', 'OPERATOR')).toBe(true)
    expect(hasRole({ isStaff: false, roles: ['EXECUTOR'] }, 'MANAGER', 'OPERATOR')).toBe(false)
  })
})
