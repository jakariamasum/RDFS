import type { Metadata } from 'next'

import { VerificationQueueView } from '@/components/verification/verification-queue-view'

export const metadata: Metadata = {
  title: 'Verification queue',
  description:
    'Applications in the field verification queue, ordered by deadline and overdue status.',
}

export default function VerificationQueuePage() {
  return <VerificationQueueView />
}
