import { useState, type FormEvent, type ReactNode } from 'react'
import { api } from '../api/client'
import { unwrap } from '../api/errors'
import type {
  AppealCategory,
  AppealPriority,
  Department,
  Organization,
  OrganizationType,
  UrgencyLevel,
} from '../api/types'
import { useAuth } from '../auth/context'
import { Icon } from '../components/Icon'
import { useToast } from '../components/toast'
import { Empty, ErrorNote, Loading, Modal, PageHead } from '../components/ui'
import { useLoad } from '../hooks/useLoad'
import { ORGANIZATION_TYPE_LABELS, PRIORITY_LABELS } from '../lib/labels'
import { loadCategories, loadDepartments, loadOrganizations } from '../lib/lookups'

type Tab = 'categories' | 'organizations' | 'departments' | 'urgency'

const TABS: [Tab, string][] = [
  ['categories', 'Категории'],
  ['organizations', 'Организации'],
  ['departments', 'Подразделения'],
  ['urgency', 'Срочность'],
]

async function loadUrgency(): Promise<UrgencyLevel[]> {
  return unwrap(await api.GET('/api/v1/urgency-levels/', { params: { query: { ordering: 'order' } } })).results
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="field">
      <label>
        {label}
        {children}
      </label>
    </div>
  )
}

function Active({ value }: { value: boolean | undefined }) {
  return value === false ? <span className="badge st-rejected">выключено</span> : <span className="badge st-done">активно</span>
}

type Save = (task: () => Promise<unknown>) => Promise<void>

function CategoryForm({ item, onSave }: { item?: AppealCategory; onSave: Save }) {
  const [form, setForm] = useState({
    code: item?.code ?? '',
    name_ru: item?.name_ru ?? '',
    name_kg: item?.name_kg ?? '',
    default_priority: (item?.default_priority ?? 'NORMAL') as AppealPriority,
    requires_location: item?.requires_location ?? false,
    requires_photo: item?.requires_photo ?? false,
    is_active: item?.is_active ?? true,
  })
  function submit(event: FormEvent) {
    event.preventDefault()
    void onSave(async () =>
      item
        ? unwrap(await api.PATCH('/api/v1/categories/{id}/', { params: { path: { id: item.id } }, body: form }))
        : unwrap(await api.POST('/api/v1/categories/', { body: form })),
    )
  }
  return (
    <form onSubmit={submit}>
      <Field label="Код"><input type="text" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} required /></Field>
      <Field label="Название"><input type="text" value={form.name_ru} onChange={(e) => setForm({ ...form, name_ru: e.target.value })} required /></Field>
      <Field label="Название на кыргызском"><input type="text" value={form.name_kg} onChange={(e) => setForm({ ...form, name_kg: e.target.value })} /></Field>
      <Field label="Приоритет по умолчанию">
        <select value={form.default_priority} onChange={(e) => setForm({ ...form, default_priority: e.target.value as AppealPriority })}>
          {(Object.keys(PRIORITY_LABELS) as AppealPriority[]).map((p) => <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>)}
        </select>
      </Field>
      <div className="stack field">
        <label className="checkbox"><input type="checkbox" checked={form.requires_location} onChange={(e) => setForm({ ...form, requires_location: e.target.checked })} />Нужен адрес</label>
        <label className="checkbox"><input type="checkbox" checked={form.requires_photo} onChange={(e) => setForm({ ...form, requires_photo: e.target.checked })} />Нужно фото</label>
        <label className="checkbox"><input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />Активна</label>
      </div>
      <div className="actions"><button className="btn">Сохранить</button></div>
    </form>
  )
}

function OrganizationForm({ item, onSave }: { item?: Organization; onSave: Save }) {
  const [form, setForm] = useState({
    code: item?.code ?? '',
    name_ru: item?.name_ru ?? '',
    short_name: item?.short_name ?? '',
    organization_type: (item?.organization_type ?? 'MUNICIPAL') as OrganizationType,
    address: item?.address ?? '',
    phone: item?.phone ?? '',
    email: item?.email ?? '',
    is_active: item?.is_active ?? true,
  })
  function submit(event: FormEvent) {
    event.preventDefault()
    void onSave(async () =>
      item
        ? unwrap(await api.PATCH('/api/v1/organizations/{id}/', { params: { path: { id: item.id } }, body: form }))
        : unwrap(await api.POST('/api/v1/organizations/', { body: form })),
    )
  }
  return (
    <form onSubmit={submit}>
      <Field label="Код"><input type="text" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} required /></Field>
      <Field label="Название"><input type="text" value={form.name_ru} onChange={(e) => setForm({ ...form, name_ru: e.target.value })} required /></Field>
      <Field label="Короткое название"><input type="text" value={form.short_name} onChange={(e) => setForm({ ...form, short_name: e.target.value })} /></Field>
      <Field label="Тип">
        <select value={form.organization_type} onChange={(e) => setForm({ ...form, organization_type: e.target.value as OrganizationType })}>
          {(Object.keys(ORGANIZATION_TYPE_LABELS) as OrganizationType[]).map((t) => <option key={t} value={t}>{ORGANIZATION_TYPE_LABELS[t]}</option>)}
        </select>
      </Field>
      <Field label="Адрес"><input type="text" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Field>
      <div className="grid-2">
        <Field label="Телефон"><input type="text" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
        <Field label="Почта"><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
      </div>
      <div className="field"><label className="checkbox"><input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />Активна</label></div>
      <div className="actions"><button className="btn">Сохранить</button></div>
    </form>
  )
}

function DepartmentForm({ item, organizations, onSave }: { item?: Department; organizations: Organization[]; onSave: Save }) {
  const [form, setForm] = useState({
    organization: item?.organization ?? organizations[0]?.id ?? '',
    code: item?.code ?? '',
    name_ru: item?.name_ru ?? '',
    phone: item?.phone ?? '',
    email: item?.email ?? '',
    is_active: item?.is_active ?? true,
  })
  function submit(event: FormEvent) {
    event.preventDefault()
    void onSave(async () =>
      item
        ? unwrap(await api.PATCH('/api/v1/departments/{id}/', { params: { path: { id: item.id } }, body: form }))
        : unwrap(await api.POST('/api/v1/departments/', { body: form })),
    )
  }
  return (
    <form onSubmit={submit}>
      <Field label="Организация">
        <select value={form.organization} onChange={(e) => setForm({ ...form, organization: e.target.value })} required>
          {organizations.map((o) => <option key={o.id} value={o.id}>{o.name_ru}</option>)}
        </select>
      </Field>
      <Field label="Код"><input type="text" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} required /></Field>
      <Field label="Название"><input type="text" value={form.name_ru} onChange={(e) => setForm({ ...form, name_ru: e.target.value })} required /></Field>
      <div className="grid-2">
        <Field label="Телефон"><input type="text" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
        <Field label="Почта"><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
      </div>
      <div className="field"><label className="checkbox"><input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />Активно</label></div>
      <div className="actions"><button className="btn">Сохранить</button></div>
    </form>
  )
}

function UrgencyForm({ item, onSave }: { item?: UrgencyLevel; onSave: Save }) {
  const [form, setForm] = useState({
    code: item?.code ?? '',
    name_ru: item?.name_ru ?? '',
    order: item?.order ?? 0,
    is_active: item?.is_active ?? true,
  })
  function submit(event: FormEvent) {
    event.preventDefault()
    void onSave(async () =>
      item
        ? unwrap(await api.PATCH('/api/v1/urgency-levels/{id}/', { params: { path: { id: item.id } }, body: form }))
        : unwrap(await api.POST('/api/v1/urgency-levels/', { body: form })),
    )
  }
  return (
    <form onSubmit={submit}>
      <Field label="Код"><input type="text" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} required /></Field>
      <Field label="Название"><input type="text" value={form.name_ru} onChange={(e) => setForm({ ...form, name_ru: e.target.value })} required /></Field>
      <Field label="Порядок"><input type="number" value={form.order} onChange={(e) => setForm({ ...form, order: Number(e.target.value) })} /></Field>
      <div className="field"><label className="checkbox"><input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />Активен</label></div>
      <div className="actions"><button className="btn">Сохранить</button></div>
    </form>
  )
}

export function DirectoryPage() {
  const { viewer } = useAuth()
  const toast = useToast()
  const [tab, setTab] = useState<Tab>('categories')
  const [editing, setEditing] = useState<{ item?: unknown } | null>(null)
  const data = useLoad(async () => {
    const [categories, organizations, departments, urgency] = await Promise.all([
      loadCategories(),
      loadOrganizations(),
      loadDepartments(),
      loadUrgency(),
    ])
    return { categories, organizations, departments, urgency }
  }, [])

  // Изменять справочники бэкенд разрешает только администратору (IsAdminUser).
  const canEdit = viewer.isStaff

  async function save(task: () => Promise<unknown>) {
    try {
      await task()
      toast('Сохранено.')
      setEditing(null)
      data.reload()
    } catch (reason) {
      toast(reason instanceof Error ? reason.message : 'Не удалось сохранить.', 'error')
    }
  }

  const orgName = (id: string) => data.data?.organizations.find((o) => o.id === id)?.name_ru ?? ''
  const title = TABS.find(([key]) => key === tab)?.[1] ?? ''

  function editButton(item: unknown) {
    return canEdit ? (
      <button className="btn ghost small" onClick={() => setEditing({ item })}>
        <Icon name="pencil" />Изменить
      </button>
    ) : null
  }

  let table: ReactNode = null
  if (data.data) {
    const d = data.data
    if (tab === 'categories') {
      table = d.categories.length ? (
        <table className="list">
          <thead><tr><th>Название</th><th>Код</th><th>Приоритет</th><th>Требования</th><th>Состояние</th><th></th></tr></thead>
          <tbody>
            {d.categories.map((c) => (
              <tr key={c.id}>
                <td>{c.name_ru}{c.name_kg && <><br /><small className="muted">{c.name_kg}</small></>}</td>
                <td className="small mono">{c.code}</td>
                <td>{c.default_priority && <span className={`badge pr-${c.default_priority}`}>{PRIORITY_LABELS[c.default_priority]}</span>}</td>
                <td className="small">{[c.requires_location && 'адрес', c.requires_photo && 'фото'].filter(Boolean).join(', ') || 'нет'}</td>
                <td><Active value={c.is_active} /></td>
                <td className="right">{editButton(c)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <Empty icon="book" text="Категорий нет." />
    }
    if (tab === 'organizations') {
      table = d.organizations.length ? (
        <table className="list">
          <thead><tr><th>Название</th><th>Тип</th><th>Контакты</th><th>Состояние</th><th></th></tr></thead>
          <tbody>
            {d.organizations.map((o) => (
              <tr key={o.id}>
                <td>{o.name_ru}<br /><small className="muted mono">{o.code}</small></td>
                <td className="small">{ORGANIZATION_TYPE_LABELS[o.organization_type]}</td>
                <td className="small">{[o.phone, o.email, o.address].filter(Boolean).join(', ') || 'нет'}</td>
                <td><Active value={o.is_active} /></td>
                <td className="right">{editButton(o)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <Empty icon="book" text="Организаций нет." />
    }
    if (tab === 'departments') {
      table = d.departments.length ? (
        <table className="list">
          <thead><tr><th>Подразделение</th><th>Организация</th><th>Контакты</th><th>Состояние</th><th></th></tr></thead>
          <tbody>
            {d.departments.map((dep) => (
              <tr key={dep.id}>
                <td>{dep.name_ru}<br /><small className="muted mono">{dep.code}</small></td>
                <td className="small">{orgName(dep.organization)}</td>
                <td className="small">{[dep.phone, dep.email].filter(Boolean).join(', ') || 'нет'}</td>
                <td><Active value={dep.is_active} /></td>
                <td className="right">{editButton(dep)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <Empty icon="book" text="Подразделений нет." />
    }
    if (tab === 'urgency') {
      table = d.urgency.length ? (
        <table className="list">
          <thead><tr><th>Порядок</th><th>Название</th><th>Код</th><th>Состояние</th><th></th></tr></thead>
          <tbody>
            {d.urgency.map((u) => (
              <tr key={u.id}>
                <td className="mono">{u.order}</td>
                <td>{u.name_ru}</td>
                <td className="small mono">{u.code}</td>
                <td><Active value={u.is_active} /></td>
                <td className="right">{editButton(u)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <Empty icon="book" text="Уровней срочности нет." />
    }
  }

  const item = editing?.item
  return (
    <>
      <PageHead title="Справочники">
        {canEdit && (
          <button className="btn" onClick={() => setEditing({})}><Icon name="plus" />Добавить</button>
        )}
      </PageHead>
      <div className="tabs" role="tablist">
        {TABS.map(([key, name]) => (
          <button key={key} role="tab" aria-selected={tab === key} className={tab === key ? 'active' : ''} onClick={() => setTab(key)}>
            {name}
          </button>
        ))}
      </div>
      {data.error && <ErrorNote text={data.error} />}
      <div className="table-wrap">{data.loading && !data.data ? <Loading /> : table}</div>
      {editing && data.data && (
        <Modal title={`${item ? 'Изменить' : 'Добавить'}: ${title.toLowerCase()}`} onClose={() => setEditing(null)}>
          {tab === 'categories' && <CategoryForm item={item as AppealCategory | undefined} onSave={save} />}
          {tab === 'organizations' && <OrganizationForm item={item as Organization | undefined} onSave={save} />}
          {tab === 'departments' && <DepartmentForm item={item as Department | undefined} organizations={data.data.organizations} onSave={save} />}
          {tab === 'urgency' && <UrgencyForm item={item as UrgencyLevel | undefined} onSave={save} />}
        </Modal>
      )}
    </>
  )
}
