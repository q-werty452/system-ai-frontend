import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, onSessionEnd } from '../api/client'
import { ApiError, unwrap } from '../api/errors'
import { clearTokens, readTokens, saveTokens } from '../api/tokens'
import type { User } from '../api/types'
import type { Viewer } from '../lib/workflow'
import { AuthContext } from './context'

const GUEST: Viewer = { isStaff: false, roles: [] }

/**
 * Роли текущего сотрудника. В /accounts/users/me/ их нет, поэтому берём из
 * /staff/ по email. Этот список открыт только операторам, диспетчерам и
 * менеджерам: ответ 403 значит, что этих ролей нет, и из ролей с доступом
 * к обращениям остаётся исполнитель. При другой ошибке роли неизвестны,
 * и права на каждое действие проверяет бэкенд.
 */
async function loadRoles(user: User): Promise<string[] | null> {
  const result = await api.GET('/api/v1/staff/', { params: { query: { search: user.email } } })
  if (result.response.status === 403) return ['EXECUTOR']
  if (!result.data) return null
  const roles = result.data.results
    .filter((membership) => membership.user_id === user.id)
    .flatMap((membership) => membership.roles)
  return [...new Set(roles)]
}

async function fetchProfile(): Promise<{ user: User; viewer: Viewer }> {
  const me = unwrap(await api.GET('/api/v1/accounts/users/me/'))
  const roles = me.is_staff ? [] : await loadRoles(me)
  return { user: me, viewer: { isStaff: me.is_staff, roles } }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [viewer, setViewer] = useState<Viewer>(GUEST)
  const [loading, setLoading] = useState(() => readTokens() !== null)

  const reset = useCallback(() => {
    setUser(null)
    setViewer(GUEST)
  }, [])

  const applyProfile = useCallback((profile: { user: User; viewer: Viewer }) => {
    setUser(profile.user)
    setViewer(profile.viewer)
  }, [])

  useEffect(() => onSessionEnd(reset), [reset])

  useEffect(() => {
    if (!readTokens()) return
    fetchProfile()
      .then(applyProfile)
      .catch(() => {
        clearTokens()
        reset()
      })
      .finally(() => setLoading(false))
  }, [applyProfile, reset])

  const login = useCallback(
    async (email: string, password: string) => {
      const result = await api.POST('/api/v1/accounts/auth/login/', { body: { email, password } })
      if (!result.data) {
        throw new ApiError(
          result.response.status === 401 ? 'Неверная почта или пароль.' : 'Не удалось войти.',
          result.response.status,
        )
      }
      saveTokens({ access: result.data.access, refresh: result.data.refresh })
      applyProfile(await fetchProfile())
    },
    [applyProfile],
  )

  const logout = useCallback(() => {
    clearTokens()
    reset()
  }, [reset])

  const value = useMemo(() => ({ user, viewer, loading, login, logout }), [user, viewer, loading, login, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

