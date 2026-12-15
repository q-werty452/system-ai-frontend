import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '../auth/AuthContext'
import { readTokens } from '../api/tokens'
import { mockApi, page } from '../test/server'
import { LoginPage } from './LoginPage'

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<p>Главная</p>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  )
}

afterEach(() => vi.unstubAllGlobals())

describe('LoginPage', () => {
  it('показывает ошибку при неверном пароле', async () => {
    mockApi({
      'POST /api/v1/accounts/auth/login/': () => new Response(JSON.stringify({ detail: 'no' }), { status: 401 }),
    })
    renderLogin()
    await userEvent.type(screen.getByLabelText('Рабочая почта'), 'operator@jalalabad.kg')
    await userEvent.type(screen.getByLabelText('Пароль'), 'wrong')
    await userEvent.click(screen.getByRole('button', { name: 'Войти' }))
    expect(await screen.findByText('Неверная почта или пароль.')).toBeInTheDocument()
    expect(readTokens()).toBeNull()
  })

  it('входит, сохраняет токены и узнаёт роли', async () => {
    const { calls } = mockApi({
      'POST /api/v1/accounts/auth/login/': { access: 'a', refresh: 'r', user: {} },
      'GET /api/v1/accounts/users/me/': {
        id: 'u1', email: 'operator@jalalabad.kg', first_name: 'Айгуль', last_name: 'Осмонова', is_staff: false, date_joined: '',
      },
      'GET /api/v1/staff/': page([{ id: 'm1', user_id: 'u1', roles: ['OPERATOR'] }]),
    })
    renderLogin()
    await userEvent.type(screen.getByLabelText('Рабочая почта'), 'operator@jalalabad.kg')
    await userEvent.type(screen.getByLabelText('Пароль'), 'secret')
    await userEvent.click(screen.getByRole('button', { name: 'Войти' }))
    expect(await screen.findByText('Главная')).toBeInTheDocument()
    expect(readTokens()).toEqual({ access: 'a', refresh: 'r' })
    expect(calls).toContain('GET /api/v1/staff/?search=operator%40jalalabad.kg')
  })
})
