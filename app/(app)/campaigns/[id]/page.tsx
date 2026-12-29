import type { Metadata } from 'next'

import { CampaignDetailView } from '@/components/campaigns/campaign-detail-view'

export const metadata: Metadata = {
  title: 'Campaign details',
  description: 'Campaign overview, coverage, officers, beneficiaries, eligibility, distribution and activity.',
}

interface CampaignDetailPageProps {
  params: Promise<{ id: string }>
}

export default async function CampaignDetailPage({ params }: CampaignDetailPageProps) {
  const { id } = await params
  return <CampaignDetailView campaignId={id} />
}
