import { createContext, useContext } from 'react'
import type { User } from '../api/types'
import type { Viewer } from '../lib/workflow'

export interface AuthState {
  user: User | null
  viewer: Viewer
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => void
}

export const AuthContext = createContext<AuthState | null>(null)

export function useAuth(): AuthState {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth вызван вне AuthProvider')
  return context
}
