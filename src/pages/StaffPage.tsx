import { useState, type FormEvent } from 'react'
import { api } from '../api/client'
import { unwrap } from '../api/errors'
import type { User } from '../api/types'
import { useAuth } from '../auth/context'
import { Icon } from '../components/Icon'
import { useToast } from '../components/toast'
import { Empty, ErrorNote, Loading, Modal, PageHead, Pager } from '../components/ui'
import { useLoad } from '../hooks/useLoad'
import { formatDateTime, fullName } from '../lib/format'
import { ROLE_LABELS } from '../lib/labels'

type Tab = 'memberships' | 'accounts'

function Memberships() {
  const [page, setPage] = useState(1)
  const list = useLoad(async () => unwrap(await api.GET('/api/v1/staff/', { params: { query: { page } } })), [page])
  return (
    <>
      {list.error && <ErrorNote text={list.error} />}
      <div className="table-wrap">
        {list.loading && !list.data ? (
          <Loading />
        ) : list.data?.results.length ? (
          <table className="list">
            <thead><tr><th>Сотрудник</th><th>Роли</th><th>Организация</th><th>Подразделение</th><th>Должность</th></tr></thead>
            <tbody>
              {list.data.results.map((item) => (
                <tr key={item.id}>
                  <td>{item.full_name}<br /><small className="muted">{item.email}</small></td>
                  <td>{item.roles.map((role) => <span key={role} className="chip" style={{ marginRight: 4 }}>{ROLE_LABELS[role] ?? role}</span>)}</td>
                  <td className="small">{item.organization_name}</td>
                  <td className="small">{item.department_name || 'нет'}</td>
                  <td className="small">{item.position || ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty icon="people" text="Сотрудников нет." />
        )}
      </div>
      {list.data && <Pager page={page} count={list.data.count} pageSize={20} shown={list.data.results.length} onPage={setPage} />}
    </>
  )
}

interface AccountForm {
  email: string
  password: string
  last_name: string
  first_name: string
  middle_name: string
  phone: string
  is_active: boolean
}

function AccountEditor({ user, onDone }: { user?: User; onDone: () => void }) {
  const toast = useToast()
  const [form, setForm] = useState<AccountForm>({
    email: user?.email ?? '',
    password: '',
    last_name: user?.last_name ?? '',
    first_name: user?.first_name ?? '',
    middle_name: user?.middle_name ?? '',
    phone: user?.phone ?? '',
    is_active: user?.is_active ?? true,
  })

  async function submit(event: FormEvent) {
    event.preventDefault()
    try {
      if (user) {
        const { password, ...rest } = form
        unwrap(
          await api.PATCH('/api/v1/accounts/users/{id}/', {
            params: { path: { id: user.id } },
            body: password ? { ...rest, password } : rest,
          }),
        )
      } else {
        const { is_active: _ignored, ...body } = form
        unwrap(await api.POST('/api/v1/accounts/users/', { body }))
      }
      toast('Сохранено.')
      onDone()
    } catch (reason) {
      toast(reason instanceof Error ? reason.message : 'Не удалось сохранить.', 'error')
    }
  }

  const set = (name: keyof AccountForm, value: string | boolean) => setForm({ ...form, [name]: value })
  return (
    <form onSubmit={submit}>
      <div className="grid-2">
        <div className="field"><label htmlFor="acc-last">Фамилия</label><input id="acc-last" type="text" value={form.last_name} onChange={(e) => set('last_name', e.target.value)} required /></div>
        <div className="field"><label htmlFor="acc-first">Имя</label><input id="acc-first" type="text" value={form.first_name} onChange={(e) => set('first_name', e.target.value)} required /></div>
      </div>
      <div className="field"><label htmlFor="acc-middle">Отчество</label><input id="acc-middle" type="text" value={form.middle_name} onChange={(e) => set('middle_name', e.target.value)} /></div>
      <div className="grid-2">
        <div className="field"><label htmlFor="acc-email">Почта</label><input id="acc-email" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} required /></div>
        <div className="field"><label htmlFor="acc-phone">Телефон</label><input id="acc-phone" type="text" value={form.phone} onChange={(e) => set('phone', e.target.value)} /></div>
      </div>
      <div className="field">
        <label htmlFor="acc-password">{user ? 'Новый пароль (если нужно сменить)' : 'Пароль'}</label>
        <input id="acc-password" type="password" autoComplete="new-password" value={form.password} onChange={(e) => set('password', e.target.value)} required={!user} />
      </div>
      {user && (
        <div className="field"><label className="checkbox"><input type="checkbox" checked={form.is_active} onChange={(e) => set('is_active', e.target.checked)} />Учётная запись активна</label></div>
      )}
      <p className="muted small">Роли и место работы назначаются в администрировании бэкенда: в API для этого нет методов.</p>
      <div className="actions"><button className="btn">Сохранить</button></div>
    </form>
  )
}

function Accounts() {
  const toast = useToast()
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<{ user?: User } | null>(null)
  const list = useLoad(async () => unwrap(await api.GET('/api/v1/accounts/users/', { params: { query: { page } } })), [page])

  async function deactivate(user: User) {
    if (!window.confirm(`Деактивировать ${fullName(user)}?`)) return
    try {
      const result = await api.DELETE('/api/v1/accounts/users/{id}/', { params: { path: { id: user.id } } })
      if (!result.response.ok) unwrap(result)
      toast('Учётная запись деактивирована.')
      list.reload()
    } catch (reason) {
      toast(reason instanceof Error ? reason.message : 'Не удалось деактивировать.', 'error')
    }
  }

  return (
    <>
      <div className="row" style={{ justifyContent: 'flex-end', marginBottom: 12 }}>
        <button className="btn" onClick={() => setEditing({})}><Icon name="plus" />Новый сотрудник</button>
      </div>
      {list.error && <ErrorNote text={list.error} />}
      <div className="table-wrap">
        {list.loading && !list.data ? (
          <Loading />
        ) : list.data?.results.length ? (
          <table className="list">
            <thead><tr><th>Сотрудник</th><th>Телефон</th><th>Добавлен</th><th>Состояние</th><th></th></tr></thead>
            <tbody>
              {list.data.results.map((user) => (
                <tr key={user.id}>
                  <td>{fullName(user)}<br /><small className="muted">{user.email}</small></td>
                  <td className="small mono">{user.phone || ''}</td>
                  <td className="small mono">{formatDateTime(user.date_joined)}</td>
                  <td>
                    {user.is_active === false ? <span className="badge st-rejected">отключён</span> : <span className="badge st-done">активен</span>}
                    {user.is_staff && <> <span className="chip">администратор</span></>}
                  </td>
                  <td className="right">
                    <button className="btn ghost small" onClick={() => setEditing({ user })}><Icon name="pencil" />Изменить</button>{' '}
                    {user.is_active !== false && (
                      <button className="btn ghost small danger-text" onClick={() => void deactivate(user)}>Отключить</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty icon="people" text="Учётных записей нет." />
        )}
      </div>
      {list.data && <Pager page={page} count={list.data.count} pageSize={20} shown={list.data.results.length} onPage={setPage} />}
      {editing && (
        <Modal title={editing.user ? 'Изменить сотрудника' : 'Новый сотрудник'} onClose={() => setEditing(null)}>
          <AccountEditor
            user={editing.user}
            onDone={() => {
              setEditing(null)
              list.reload()
            }}
          />
        </Modal>
      )}
    </>
  )
}

export function StaffPage() {
  const { viewer } = useAuth()
  const [tab, setTab] = useState<Tab>(viewer.isStaff ? 'accounts' : 'memberships')
  return (
    <>
      <PageHead title="Сотрудники" />
      <div className="tabs" role="tablist">
        {viewer.isStaff && (
          <button role="tab" aria-selected={tab === 'accounts'} className={tab === 'accounts' ? 'active' : ''} onClick={() => setTab('accounts')}>Учётные записи</button>
        )}
        <button role="tab" aria-selected={tab === 'memberships'} className={tab === 'memberships' ? 'active' : ''} onClick={() => setTab('memberships')}>Роли и подразделения</button>
      </div>
      {tab === 'accounts' && viewer.isStaff ? <Accounts /> : <Memberships />}
    </>
  )
}
