import type { Metadata } from 'next'

import { FraudDashboardView } from '@/components/fraud/fraud-dashboard-view'

export const metadata: Metadata = {
  title: 'Fraud Monitoring',
  description:
    'Rule-based fraud prevention dashboard — alerts by category, trends, high-signal records, recent incidents and rule performance.',
}

export default function FraudMonitoringPage() {
  return <FraudDashboardView />
}
