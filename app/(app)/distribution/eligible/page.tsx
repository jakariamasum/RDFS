import type { Metadata } from 'next'

import { EligibleBeneficiariesView } from '@/components/distribution/eligible-beneficiaries-view'

export const metadata: Metadata = {
  title: 'Eligible households',
  description:
    'Households assessed eligible for a campaign with their unique campaign entitlement status and duplicate-distribution guard.',
}

export default function EligibleHouseholdsPage() {
  return <EligibleBeneficiariesView />
}
