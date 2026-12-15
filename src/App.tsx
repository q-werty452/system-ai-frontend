import type { ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router'
import { AuthProvider } from './auth/AuthContext'
import { useAuth } from './auth/context'
import { ToastProvider } from './components/Feedback'
import { Layout } from './components/Layout'
import { Loading } from './components/ui'
import { AiPage } from './pages/AiPage'
import { AppealsPage } from './pages/AppealsPage'
import { AuditPage } from './pages/AuditPage'
import { ChannelsPage } from './pages/ChannelsPage'
import { DirectoryPage } from './pages/DirectoryPage'
import { LoginPage } from './pages/LoginPage'
import { NotificationsPage } from './pages/NotificationsPage'
import { StaffPage } from './pages/StaffPage'
import { StatsPage } from './pages/StatsPage'
import { AppealPage } from './pages/appeal/AppealPage'

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <Loading />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  return children
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route index element={<AppealsPage />} />
        <Route path="appeals/:id" element={<AppealPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="stats" element={<StatsPage />} />
        <Route path="channels" element={<ChannelsPage />} />
        <Route path="ai" element={<AiPage />} />
        <Route path="directory" element={<DirectoryPage />} />
        <Route path="staff" element={<StaffPage />} />
        <Route path="audit" element={<AuditPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  )
}
