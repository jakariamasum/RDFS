import type { Metadata } from 'next'
import { Suspense } from 'react'

import { BeneficiariesView } from '@/components/beneficiaries/beneficiaries-view'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'

export const metadata: Metadata = {
  title: 'Beneficiaries',
  description: 'Household registry with verification status, risk level and location.',
}

export default function BeneficiariesPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <LoadingSkeleton variant="page" label="Loading beneficiaries" />
        </div>
      }
    >
      <BeneficiariesView />
    </Suspense>
  )
}
