import type { Metadata } from 'next'

import { FraudAlertsView } from '@/components/fraud/fraud-alerts-view'

export const metadata: Metadata = {
  title: 'Fraud Alerts',
  description:
    'Search, filter, sort and investigate fraud alerts with linked records, supporting evidence and full investigation history.',
}

export default function FraudAlertsPage() {
  return <FraudAlertsView />
}
