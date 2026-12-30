import type { Metadata } from 'next'

import { VerificationDetailView } from '@/components/verification/verification-detail-view'

export const metadata: Metadata = {
  title: 'Verification case',
  description:
    'Verification case details — beneficiary snapshot, assignment, field report, evidence and timeline.',
}

interface VerificationDetailPageProps {
  params: Promise<{ id: string }>
}

export default async function VerificationDetailPage({ params }: VerificationDetailPageProps) {
  const { id } = await params
  return <VerificationDetailView caseId={id} />
}
