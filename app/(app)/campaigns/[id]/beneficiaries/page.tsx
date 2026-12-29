import type { Metadata } from 'next'

import { CampaignSectionView } from '@/components/campaigns/campaign-section-view'

export const metadata: Metadata = {
  title: 'Campaign beneficiaries',
  description: 'Households linked to a campaign with verification, application and eligibility status.',
}

interface CampaignBeneficiariesPageProps {
  params: Promise<{ id: string }>
}

export default async function CampaignBeneficiariesPage({
  params,
}: CampaignBeneficiariesPageProps) {
  const { id } = await params
  return <CampaignSectionView campaignId={id} section="beneficiaries" />
}
