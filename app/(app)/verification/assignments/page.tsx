import type { Metadata } from 'next'

import { AssignmentManagementView } from '@/components/verification/assignment-management-view'

export const metadata: Metadata = {
  title: 'Verification assignments',
  description:
    'Assign verification cases to field officers, reassign work and set verification deadlines.',
}

export default function VerificationAssignmentsPage() {
  return <AssignmentManagementView />
}
