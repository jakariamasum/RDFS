import type { Metadata } from 'next'

import { ReliefPackagesView } from '@/components/relief-packages/relief-packages-view'

export const metadata: Metadata = {
  title: 'Relief packages',
  description:
    'Define standard relief packages, configure item quantities, estimate package value and check stock availability.',
}

export default function ReliefPackagesPage() {
  return <ReliefPackagesView />
}
