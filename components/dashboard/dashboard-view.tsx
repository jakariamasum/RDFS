'use client'

import { useAuth } from '@/components/auth/auth-provider'
import { AdminDashboardView } from '@/components/dashboard/admin-dashboard-view'
import { FieldOfficerDashboardView } from '@/components/dashboard/field-officer-dashboard-view'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'

/**
 * Role-based dashboard entry point for `/dashboard`.
 * Administrators and field officers each get a distinct dashboard built from
 * the same repository-backed service layer.
 */
export function DashboardView() {
  const { user, status } = useAuth()

  if (status === 'loading' || !user) {
    return <LoadingSkeleton variant="page" label="Loading dashboard" />
  }

  if (user.role === 'FIELD_OFFICER') {
    return <FieldOfficerDashboardView />
  }

  if (user.role === 'ADMIN') {
    return <AdminDashboardView />
  }

  return <LoadingSkeleton variant="page" label="Loading dashboard" />
}
