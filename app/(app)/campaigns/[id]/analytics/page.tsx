import type { Metadata } from 'next'

import { CampaignSectionView } from '@/components/campaigns/campaign-section-view'

export const metadata: Metadata = {
  title: 'Campaign analytics',
  description: 'Coverage, eligibility, budget and distribution performance for a campaign.',
}

interface CampaignAnalyticsPageProps {
  params: Promise<{ id: string }>
}

export default async function CampaignAnalyticsPage({ params }: CampaignAnalyticsPageProps) {
  const { id } = await params
  return <CampaignSectionView campaignId={id} section="analytics" />
}
