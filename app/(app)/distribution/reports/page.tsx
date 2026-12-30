import type { Metadata } from 'next'

import { DistributionReportsView } from '@/components/distribution/distribution-reports-view'

export const metadata: Metadata = {
  title: 'Distribution reports',
  description:
    'Distribution coverage, value, package and officer outcomes, cancellations and review queue reporting.',
}

export default function DistributionReportsPage() {
  return <DistributionReportsView />
}
