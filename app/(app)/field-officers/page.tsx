import type { Metadata } from 'next'

import { FieldOfficersView } from '@/components/administration/field-officers-view'

export const metadata: Metadata = {
  title: 'Field officers',
  description:
    'Field officer identifiers, assigned coverage, campaign assignments, work status and verification and distribution statistics.',
}

export default function FieldOfficersPage() {
  return <FieldOfficersView />
}
