import type { Metadata } from 'next'
import { Suspense } from 'react'

import { AccessDeniedView } from '@/components/auth/access-denied-view'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'

export const metadata: Metadata = {
  title: 'Access denied',
  description: 'Your demo role does not have permission to open the requested page.',
}

export default function AccessDeniedPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <LoadingSkeleton variant="page" label="Loading access details" />
        </div>
      }
    >
      <AccessDeniedView />
    </Suspense>
  )
}
