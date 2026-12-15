import { api } from '../api/client'
import { unwrap } from '../api/errors'
import type { AppealCategory, Department, Organization } from '../api/types'

// Справочники для фильтров и форм. Списки на бэкенде постраничные, поэтому
// забираем все страницы подряд.

async function allPages<T>(load: (page: number) => Promise<{ results: T[]; next?: string | null }>): Promise<T[]> {
  const items: T[] = []
  for (let page = 1; page < 50; page += 1) {
    const data = await load(page)
    items.push(...data.results)
    if (!data.next) break
  }
  return items
}

export function loadCategories(): Promise<AppealCategory[]> {
  return allPages(async (page) =>
    unwrap(await api.GET('/api/v1/categories/', { params: { query: { page, ordering: 'name_ru' } } })),
  )
}

export function loadOrganizations(): Promise<Organization[]> {
  return allPages(async (page) =>
    unwrap(await api.GET('/api/v1/organizations/', { params: { query: { page, ordering: 'name_ru' } } })),
  )
}

export function loadDepartments(organization?: string): Promise<Department[]> {
  return allPages(async (page) =>
    unwrap(
      await api.GET('/api/v1/departments/', {
        params: { query: { page, organization, ordering: 'name_ru' } },
      }),
    ),
  )
}
