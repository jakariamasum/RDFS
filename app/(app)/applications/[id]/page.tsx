import type { Metadata } from 'next'

import { ApplicationDetailView } from '@/components/applications/application-detail-view'

export const metadata: Metadata = {
  title: 'Application details',
  description:
    'Application snapshot, supporting documents, duplicate-check review, activity timeline and workflow decisions.',
}

interface ApplicationDetailPageProps {
  params: Promise<{ id: string }>
}

export default async function ApplicationDetailPage({ params }: ApplicationDetailPageProps) {
  const { id } = await params
  return <ApplicationDetailView applicationId={id} />
}
