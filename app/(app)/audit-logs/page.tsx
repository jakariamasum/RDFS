import type { Metadata } from 'next'

import { ActivityView } from '@/components/activity/activity-view'

export const metadata: Metadata = {
  title: 'Audit logs',
  description: 'Immutable trail of every change recorded by every actor in ReliefCare.',
}

export default function AuditLogsPage() {
  return <ActivityView />
}
