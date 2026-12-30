import type { Metadata } from 'next'

import { ReliefPackageFormView } from '@/components/relief-packages/relief-package-form-view'

export const metadata: Metadata = {
  title: 'Edit relief package',
  description:
    'Edit a relief package — update items, quantities, campaign associations and status, and review stock availability.',
}

export default async function EditReliefPackagePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <ReliefPackageFormView packageId={id} />
}
