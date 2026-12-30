import type { Metadata } from 'next'

import { EligibilityDashboardView } from '@/components/eligibility/eligibility-dashboard-view'

export const metadata: Metadata = {
  title: 'Eligibility',
  description:
    'Eligibility dashboard — campaign criteria, automatic assessments, results requiring review and recorded overrides.',
}

export default function EligibilityPage() {
  return <EligibilityDashboardView />
}
