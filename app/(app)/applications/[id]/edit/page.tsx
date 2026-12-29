import type { Metadata } from 'next'
import { Suspense } from 'react'

import { ApplicationFormView } from '@/components/applications/application-form-view'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'

export const metadata: Metadata = {
  title: 'Edit draft application',
  description: 'Continue a draft relief application and submit it for review.',
}

interface EditApplicationPageProps {
  params: Promise<{ id: string }>
}

export default async function EditApplicationPage({ params }: EditApplicationPageProps) {
  const { id } = await params
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <LoadingSkeleton variant="page" label="Loading application form" />
        </div>
      }
    >
      <ApplicationFormView applicationId={id} />
    </Suspense>
  )
}
