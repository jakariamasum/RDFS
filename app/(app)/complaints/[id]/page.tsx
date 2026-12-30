import type { Metadata } from 'next'

import { ComplaintDetailView } from '@/components/complaints/complaint-detail-view'

export const metadata: Metadata = {
  title: 'Complaint details',
  description:
    'Complaint record — evidence, investigation history, internal notes, assignment, priority, status updates and resolution.',
}

export default async function ComplaintDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <ComplaintDetailView complaintId={id} />
}
