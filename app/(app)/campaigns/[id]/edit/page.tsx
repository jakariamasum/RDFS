import type { Metadata } from 'next'

import { CampaignFormView } from '@/components/campaigns/campaign-form-view'

export const metadata: Metadata = {
  title: 'Edit campaign',
  description: 'Update a campaign plan, coverage, staffing and eligibility rules.',
}

interface EditCampaignPageProps {
  params: Promise<{ id: string }>
}

export default async function EditCampaignPage({ params }: EditCampaignPageProps) {
  const { id } = await params
  return <CampaignFormView campaignId={id} />
}
