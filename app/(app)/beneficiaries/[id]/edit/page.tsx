import type { Metadata } from 'next'

import { BeneficiaryFormView } from '@/components/beneficiaries/beneficiary-form-view'

export const metadata: Metadata = {
  title: 'Edit beneficiary',
  description: 'Update personal, household, address and disaster information for a household.',
}

interface EditBeneficiaryPageProps {
  params: Promise<{ id: string }>
}

export default async function EditBeneficiaryPage({ params }: EditBeneficiaryPageProps) {
  const { id } = await params
  return <BeneficiaryFormView beneficiaryId={id} />
}
