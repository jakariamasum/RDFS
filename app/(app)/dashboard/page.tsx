import type { Metadata } from 'next'

import { DashboardView } from '@/components/dashboard/dashboard-view'

export const metadata: Metadata = {
  title: 'Dashboard',
  description:
    'Role-based operational dashboard for campaigns, household verification, relief distribution and oversight.',
}

export default function DashboardPage() {
  return <DashboardView />
}
