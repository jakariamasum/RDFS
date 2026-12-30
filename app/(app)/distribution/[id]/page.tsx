import type { Metadata } from 'next'

import { DistributionDetailView } from '@/components/distribution/distribution-detail-view'

export const metadata: Metadata = {
  title: 'Distribution details',
  description:
    'Distribution record — allocation, item quantities, estimated value, entitlement, stock ledger movements and audit history.',
}

export default async function DistributionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <DistributionDetailView distributionId={id} />
}
