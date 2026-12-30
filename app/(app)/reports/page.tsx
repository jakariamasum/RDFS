import type { Metadata } from 'next'

import { ReportsView } from '@/components/reports/reports-view'

export const metadata: Metadata = {
  title: 'Reports & Analytics',
  description:
    'Reporting and analytics centre across campaigns, beneficiary registration, applications, verification, eligibility, relief distribution, inventory, field officers, fraud monitoring and complaints, with charts, filters and CSV, PDF and print exports.',
}

export default function ReportsPage() {
  return <ReportsView />
}
