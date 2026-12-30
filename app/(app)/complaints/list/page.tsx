import type { Metadata } from 'next'

import { ComplaintListView } from '@/components/complaints/complaint-list-view'

export const metadata: Metadata = {
  title: 'Complaint list',
  description:
    'Search, filter and triage beneficiary complaints — status, priority, category, investigator and submission date.',
}

export default function ComplaintListPage() {
  return <ComplaintListView />
}
