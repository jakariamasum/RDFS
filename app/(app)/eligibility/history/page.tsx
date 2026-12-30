import type { Metadata } from 'next'

import { EligibilityHistoryView } from '@/components/eligibility/eligibility-history-view'

export const metadata: Metadata = {
  title: 'Assessment history',
  description:
    'Chronological eligibility assessment history including automatic results, administrative overrides and suspended results.',
}

export default function EligibilityHistoryPage() {
  return <EligibilityHistoryView />
}
