import type { Metadata } from 'next'

import { UsersView } from '@/components/administration/users-view'

export const metadata: Metadata = {
  title: 'User management',
  description:
    'Manage administrator, field officer and beneficiary accounts, roles and access in ReliefCare.',
}

export default function UsersPage() {
  return <UsersView />
}
