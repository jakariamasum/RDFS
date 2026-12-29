import type { Metadata } from 'next'

import { BeneficiaryFormView } from '@/components/beneficiaries/beneficiary-form-view'

export const metadata: Metadata = {
  title: 'Register beneficiary',
  description:
    'Register a household profile with personal, household, address and disaster information.',
}

export default function NewBeneficiaryPage() {
  return <BeneficiaryFormView />
}
