import type { Metadata } from 'next'

import { CampaignsOverviewView } from '@/components/campaigns/campaigns-overview-view'

export const metadata: Metadata = {
  title: 'Campaign management',
  description:
    'Plan, fund and monitor relief distribution campaigns across Bangladesh from draft to completion.',
}

export default function CampaignsPage() {
  return <CampaignsOverviewView />
}
