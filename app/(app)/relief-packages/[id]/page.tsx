import type { Metadata } from 'next'

import { ReliefPackageDetailView } from '@/components/relief-packages/relief-package-detail-view'

export const metadata: Metadata = {
  title: 'Relief package',
  description:
    'Relief package details — items, quantities, estimated value, stock availability, campaign links and enable or disable controls.',
}

export default async function ReliefPackageDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <ReliefPackageDetailView packageId={id} />
}
