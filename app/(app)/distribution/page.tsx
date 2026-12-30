import type { Metadata } from 'next'

import { DistributionDashboardView } from '@/components/distribution/distribution-dashboard-view'

export const metadata: Metadata = {
  title: 'Distribution',
  description:
    'Relief distribution overview — eligible households, distribution queue, stock reservations, completed handovers and receipts.',
}

export default function DistributionPage() {
  return <DistributionDashboardView />
}
