import type { Metadata } from 'next'

import { ReliefPackageFormView } from '@/components/relief-packages/relief-package-form-view'

export const metadata: Metadata = {
  title: 'Create relief package',
  description:
    'Create a standard relief package from inventory items, configure quantities, estimate value and link it to campaigns.',
}

export default function NewReliefPackagePage() {
  return <ReliefPackageFormView />
}
