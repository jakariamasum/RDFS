import type { Metadata } from 'next'

import { PortalView } from '@/components/portal/portal-view'

export const metadata: Metadata = {
  title: 'Beneficiary dashboard',
  description:
    'Track your applications, verification, eligibility, approved relief package, distributions, complaints and notices.',
}

export default function PortalPage() {
  return <PortalView />
}
