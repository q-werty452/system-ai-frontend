import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { AuthContext, type AuthState } from '../auth/context'
import { ToastProvider } from '../components/Feedback'
import type { Viewer } from '../lib/workflow'

const USER = {
  id: 'u1',
  email: 'manager@jalalabad.kg',
  first_name: 'Гульнара',
  last_name: 'Садыкова',
  is_staff: false,
  date_joined: '',
}

/** Рендер страницы с вошедшим сотрудником и нужными ролями. */
export function renderAs(element: ReactNode, { path = '/', url = '/', viewer }: { path?: string; url?: string; viewer?: Viewer } = {}) {
  const auth: AuthState = {
    user: USER,
    viewer: viewer ?? { isStaff: false, roles: ['MANAGER'] },
    loading: false,
    login: async () => undefined,
    logout: () => undefined,
  }
  return render(
    <MemoryRouter initialEntries={[url]}>
      <ToastProvider>
        <AuthContext.Provider value={auth}>
          <Routes>
            <Route path={path} element={element} />
          </Routes>
        </AuthContext.Provider>
      </ToastProvider>
    </MemoryRouter>,
  )
}
