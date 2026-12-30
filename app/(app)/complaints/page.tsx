import type { Metadata } from 'next'

import { ComplaintDashboardView } from '@/components/complaints/complaint-dashboard-view'

export const metadata: Metadata = {
  title: 'Complaints',
  description:
    'Complaint management dashboard — beneficiary grievances by status, priority and category, unassigned queue, investigator workload and resolution performance.',
}

export default function ComplaintsPage() {
  return <ComplaintDashboardView />
}
