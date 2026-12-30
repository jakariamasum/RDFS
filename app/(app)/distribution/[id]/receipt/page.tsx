import type { Metadata } from 'next'

import { DistributionReceiptView } from '@/components/distribution/distribution-receipt-view'

export const metadata: Metadata = {
  title: 'Distribution receipt',
  description:
    'Printable household distribution receipt with package items, quantities, estimated value, confirmation method and simulated verification notice.',
}

export default async function DistributionReceiptPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <DistributionReceiptView distributionId={id} />
}
