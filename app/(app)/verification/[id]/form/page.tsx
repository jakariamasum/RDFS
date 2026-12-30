import type { Metadata } from 'next'

import { FieldVerificationFormView } from '@/components/verification/field-verification-form-view'

export const metadata: Metadata = {
  title: 'Field verification form',
  description:
    'Field verification form — identity, household, address, disaster damage and income checks with evidence uploads and officer remarks.',
}

interface FieldVerificationPageProps {
  params: Promise<{ id: string }>
}

export default async function FieldVerificationPage({ params }: FieldVerificationPageProps) {
  const { id } = await params
  return <FieldVerificationFormView caseId={id} />
}
