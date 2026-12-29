import type { Metadata } from 'next'

import { ApplicationsView } from '@/components/applications/applications-view'

export const metadata: Metadata = {
  title: 'Applications',
  description:
    'Submit, verify and review relief applications with duplicate-check review and eligibility decisions.',
}

export default function ApplicationsPage() {
  return <ApplicationsView />
}
