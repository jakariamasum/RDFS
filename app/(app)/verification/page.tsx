import type { Metadata } from 'next'

import { VerificationDashboardView } from '@/components/verification/verification-dashboard-view'

export const metadata: Metadata = {
  title: 'Verification',
  description:
    'Field verification dashboard — assignments, deadlines, officer workload and reports awaiting review.',
}

export default function VerificationPage() {
  return <VerificationDashboardView />
}
