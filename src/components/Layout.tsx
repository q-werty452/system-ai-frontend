import type { ReactNode } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router'
import { api } from '../api/client'
import { useAuth } from '../auth/context'
import { useLoad } from '../hooks/useLoad'
import { fullName, initial } from '../lib/format'
import { ROLE_LABELS } from '../lib/labels'
import { can } from '../lib/permissions'
import { Icon, type IconName } from './Icon'

function Item({ to, icon, children, end }: { to: string; icon: IconName; children: ReactNode; end?: boolean }) {
  return (
    <NavLink to={to} end={end} className={({ isActive }) => (isActive ? 'active' : '')}>
      <Icon name={icon} />
      {children}
    </NavLink>
  )
}

export function Layout() {
  const { user, viewer, logout } = useAuth()
  const navigate = useNavigate()

  const unread = useLoad(async () => {
    const result = await api.GET('/api/v1/notifications/', { params: { query: { is_read: false } } })
    return result.data?.count ?? 0
  }, [])

  const name = user ? fullName(user) : ''
  const roleText = viewer.isStaff
    ? 'Администратор'
    : (viewer.roles ?? []).map((role) => ROLE_LABELS[role] ?? role).join(', ') || 'Сотрудник'

  return (
    <div className="layout">
      <aside className="sidebar">
        <NavLink className="brand" to="/">
          <img src="/logo.png" alt="Джалал-Абадская область" />
          <span>панель обращений</span>
        </NavLink>
        <nav className="nav">
          <Item to="/" icon="grid" end>Обращения</Item>
          <Item to="/notifications" icon="bell">
            Уведомления
            {unread.data ? <span className="count">{unread.data}</span> : null}
          </Item>
          <div className="sep">Аналитика</div>
          <Item to="/stats" icon="chart">Статистика</Item>
          {viewer.isStaff && (
            <>
              <div className="sep">Каналы и ИИ</div>
              <Item to="/channels" icon="chat">Каналы связи</Item>
              <Item to="/ai" icon="bot">Разбор ИИ</Item>
            </>
          )}
          <div className="sep">Администрирование</div>
          <Item to="/directory" icon="book">Справочники</Item>
          {can(viewer, 'staff') && (
            <Item to="/staff" icon="people">Сотрудники</Item>
          )}
          {can(viewer, 'audit') && <Item to="/audit" icon="shield">Журнал</Item>}
        </nav>
        <div className="whoami">
          <div className="avatar">{initial(name)}</div>
          <div>
            <b>{name}</b>
            <small>{roleText}</small>
          </div>
          <button
            className="btn-bare"
            title="Выйти"
            style={{ marginLeft: 'auto' }}
            onClick={() => {
              logout()
              navigate('/login')
            }}
          >
            <Icon name="exit" />
          </button>
        </div>
      </aside>
      <main className="main">
        <div className="inner">
          <Outlet context={{ reloadUnread: unread.reload }} />
        </div>
      </main>
    </div>
  )
}
