import type { Metadata } from 'next'
import { Suspense } from 'react'

import { CampaignsView } from '@/components/campaigns/campaigns-view'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'

export const metadata: Metadata = {
  title: 'All campaigns',
  description: 'Search, filter and manage relief distribution campaigns.',
}

export default function CampaignListPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <LoadingSkeleton variant="page" label="Loading campaigns" />
        </div>
      }
    >
      <CampaignsView />
    </Suspense>
  )
}
