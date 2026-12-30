import type { Metadata } from 'next'

import { DistributionConfirmView } from '@/components/distribution/distribution-confirm-view'

export const metadata: Metadata = {
  title: 'Distribution confirmation',
  description:
    'Confirm a pending distribution, reserve stock, record the household handover and issue the receipt.',
}

export default async function DistributionConfirmPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <DistributionConfirmView distributionId={id} />
}
