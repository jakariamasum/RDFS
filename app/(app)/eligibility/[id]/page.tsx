import type { Metadata } from 'next'

import { EligibilityDetailView } from '@/components/eligibility/eligibility-detail-view'

export const metadata: Metadata = {
  title: 'Eligibility assessment',
  description:
    'Eligibility assessment details — passed and failed criteria, explanation, reviewing officer, override history and linked records.',
}

interface EligibilityDetailPageProps {
  params: Promise<{ id: string }>
}

export default async function EligibilityDetailPage({ params }: EligibilityDetailPageProps) {
  const { id } = await params
  return <EligibilityDetailView assessmentId={id} />
}
