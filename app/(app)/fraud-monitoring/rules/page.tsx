import type { Metadata } from 'next'

import { FraudRulesView } from '@/components/fraud/fraud-rules-view'

export const metadata: Metadata = {
  title: 'Fraud Rule Engine',
  description:
    'Inspect, configure and evaluate modular fraud detection rules — thresholds, detection conditions, last execution and rule performance.',
}

export default function FraudRulesPage() {
  return <FraudRulesView />
}
