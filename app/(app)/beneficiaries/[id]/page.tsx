import type { Metadata } from 'next'

import { BeneficiaryProfileView } from '@/components/beneficiaries/beneficiary-profile-view'

export const metadata: Metadata = {
  title: 'Beneficiary profile',
  description:
    'Household profile summary, applications, supporting documents, verification and activity timeline.',
}

interface BeneficiaryProfilePageProps {
  params: Promise<{ id: string }>
}

export default async function BeneficiaryProfilePage({ params }: BeneficiaryProfilePageProps) {
  const { id } = await params
  return <BeneficiaryProfileView beneficiaryId={id} />
}
