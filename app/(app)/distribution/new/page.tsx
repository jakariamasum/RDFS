import type { Metadata } from 'next'

import { NewDistributionView } from '@/components/distribution/new-distribution-view'

export const metadata: Metadata = {
  title: 'New distribution',
  description:
    'Confirm a household entitlement, select a relief package, check available stock and record a distribution in one transaction.',
}

export default async function NewDistributionPage({
  searchParams,
}: {
  searchParams: Promise<{ campaignId?: string; beneficiaryId?: string }>
}) {
  const params = await searchParams
  return (
    <NewDistributionView
      initialCampaignId={params.campaignId}
      initialBeneficiaryId={params.beneficiaryId}
    />
  )
}
