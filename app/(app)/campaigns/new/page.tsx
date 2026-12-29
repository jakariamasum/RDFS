import type { Metadata } from 'next'

import { CampaignFormView } from '@/components/campaigns/campaign-form-view'

export const metadata: Metadata = {
  title: 'Create campaign',
  description: 'Plan a new relief distribution campaign with coverage, staffing and eligibility rules.',
}

export default function NewCampaignPage() {
  return <CampaignFormView />
}
