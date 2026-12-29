import type { Metadata } from 'next'

import { CampaignSectionView } from '@/components/campaigns/campaign-section-view'

export const metadata: Metadata = {
  title: 'Campaign officers',
  description: 'Campaign coordinator and assigned field officers with their workload.',
}

interface CampaignOfficersPageProps {
  params: Promise<{ id: string }>
}

export default async function CampaignOfficersPage({ params }: CampaignOfficersPageProps) {
  const { id } = await params
  return <CampaignSectionView campaignId={id} section="officers" />
}
