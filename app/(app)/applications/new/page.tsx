import type { Metadata } from 'next'
import { Suspense } from 'react'

import { ApplicationFormView } from '@/components/applications/application-form-view'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'

export const metadata: Metadata = {
  title: 'New application',
  description:
    'Submit a relief application through personal, household, address, disaster impact, document and review steps.',
}

export default function NewApplicationPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <LoadingSkeleton variant="page" label="Loading application form" />
        </div>
      }
    >
      <ApplicationFormView />
    </Suspense>
  )
}
