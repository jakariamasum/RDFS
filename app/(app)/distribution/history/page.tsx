import type { Metadata } from 'next'

import { DistributionHistoryView } from '@/components/distribution/distribution-history-view'

export const metadata: Metadata = {
  title: 'Distribution history',
  description:
    'Every distribution record — completed handovers, open reservations, flagged records and cancellations with reasons.',
}

export default function DistributionHistoryPage() {
  return <DistributionHistoryView />
}
