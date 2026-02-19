import { Navigate } from 'react-router-dom'
import { useAuthStore } from '@/stores/authStore'
import type { ReactNode } from 'react'

interface Props {
  children: ReactNode
  requiredRole?: 'admin' | 'vendedor'
}

export function ProtectedRoute({ children, requiredRole }: Props) {
  const { user } = useAuthStore()

  if (!user) return <Navigate to="/login" replace />

  if (requiredRole && user.role !== requiredRole && user.role !== 'admin') {
    return <Navigate to="/dashboard" replace />
  }

  return <>{children}</>
}
