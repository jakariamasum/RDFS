'use client'

import Link from 'next/link'
import { HeartHandshake, ShieldCheck, UserRound } from 'lucide-react'

import { useAuth } from '@/components/auth/auth-provider'
import { ApplicationsPanel } from '@/components/portal/applications-panel'
import { ApplicationProgressTimeline } from '@/components/portal/application-progress-timeline'
import { ApprovedPackagePanel } from '@/components/portal/approved-package-panel'
import { BeneficiaryStatusCards } from '@/components/portal/beneficiary-status-cards'
import { ComplaintsPanel } from '@/components/portal/complaints-panel'
import { DistributionHistoryPanel } from '@/components/portal/distribution-history-panel'
import { EligibilityPanel } from '@/components/portal/eligibility-panel'
import { PortalNoticesPanel } from '@/components/portal/portal-notices-panel'
import { VerificationPanel } from '@/components/portal/verification-panel'
import { ErrorState } from '@/components/shared/error-state'
import { PageHeader } from '@/components/shared/page-header'
import { StatusBadge } from '@/components/shared/status-badge'
import { buttonVariants } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useIntakeRefresh } from '@/hooks/use-intake-refresh'
import { useServiceQuery } from '@/hooks/use-service-query'
import { BENEFICIARY_STATUS_META } from '@/lib/constants/labels'
import { formatLocationShort } from '@/lib/constants/locations'
import { portalService } from '@/lib/services'
import type { BeneficiaryPortalData, BeneficiaryStatus } from '@/lib/types'
import { formatDate } from '@/lib/utils/format'
import { cn } from '@/lib/utils'

const GUIDANCE: Record<BeneficiaryStatus, string> = {
  VERIFIED: 'Your household is verified and eligible for scheduled relief distributions.',
  PENDING: 'Your household record is awaiting verification. A field officer may visit or call you.',
  SUSPENDED: 'Your household record is temporarily suspended. Visit your union digital centre for help.',
  REJECTED: 'Your household record was not approved. You can appeal at the upazila relief office.',
}

function PortalSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <Skeleton className="h-[120px] rounded-xl" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, index) => (
          <Skeleton key={index} className="h-[124px] rounded-xl" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-[380px] rounded-xl lg:col-span-2" />
        <Skeleton className="h-[380px] rounded-xl" />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-[300px] rounded-xl lg:col-span-2" />
        <Skeleton className="h-[300px] rounded-xl" />
      </div>
    </div>
  )
}

export function PortalView() {
  const { actor, user } = useAuth()
  const refreshAll = useIntakeRefresh()
  const enabled = Boolean(actor && user?.role === 'BENEFICIARY')

  const { data, error, isLoading, mutate } = useServiceQuery<BeneficiaryPortalData>(
    enabled ? ['portal', actor!.id] : null,
    () => portalService.getData(actor!),
  )

  const firstName = data?.beneficiary.fullName.split(' ')[0]
  const householdMeta = data ? BENEFICIARY_STATUS_META[data.beneficiary.status] : null

  return (
    <div className="space-y-6">
      <PageHeader
        icon={HeartHandshake}
        title="Beneficiary dashboard"
        description={
          firstName
            ? `Welcome, ${firstName}. Track your applications, verification, eligibility, relief package, deliveries, complaints and notices.`
            : 'Track your applications, verification, relief package, deliveries, complaints and notices.'
        }
        meta={
          <>
            <StatusBadge label="Beneficiary" tone="navy" withDot={false} />
            {data && (
              <span className="text-xs text-muted-foreground">
                Household {data.beneficiary.code} · {formatLocationShort(data.beneficiary.location)}
              </span>
            )}
          </>
        }
        actions={
          <Link href="/profile" className={buttonVariants({ variant: 'outline', size: 'sm' })}>
            <UserRound aria-hidden="true" />
            My profile
          </Link>
        }
      />

      {isLoading && <PortalSkeleton />}
      {!isLoading && error && !data && (
        <ErrorState
          error={error}
          onRetry={() => {
            void mutate()
          }}
        />
      )}

      {data && householdMeta && actor && (
        <div className="space-y-6">
          <section className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3.5">
              <span
                className={cn(
                  'flex size-10 shrink-0 items-center justify-center rounded-lg',
                  data.beneficiary.status === 'VERIFIED'
                    ? 'bg-success/10 text-success'
                    : data.beneficiary.status === 'PENDING'
                      ? 'bg-warning/15 text-warning-foreground dark:text-warning'
                      : 'bg-destructive/10 text-destructive',
                )}
              >
                <ShieldCheck className="size-5" aria-hidden="true" />
              </span>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <h2 className="text-base font-semibold text-foreground">
                    {data.beneficiary.fullName}
                  </h2>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {data.beneficiary.code}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {formatLocationShort(data.beneficiary.location)} · Registered{' '}
                  {formatDate(data.beneficiary.registeredAt)}
                </p>
                <p className="max-w-xl pt-1 text-sm leading-relaxed text-foreground text-pretty">
                  {GUIDANCE[data.beneficiary.status]}
                </p>
              </div>
            </div>
            <StatusBadge
              label={householdMeta.label}
              tone={householdMeta.tone}
              className="self-start"
            />
          </section>

          <BeneficiaryStatusCards data={data} />

          <div className="grid gap-4 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <ApplicationProgressTimeline timelines={data.applicationTimelines} />
            </div>
            <EligibilityPanel eligibility={data.eligibility} />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <ApprovedPackagePanel reliefPackage={data.approvedPackage} />
            </div>
            <VerificationPanel verification={data.verification} history={data.verifications} />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <DistributionHistoryPanel
                distributions={data.distributions}
                summary={data.summary}
              />
            </div>
            <PortalNoticesPanel
              actor={actor}
              notifications={data.notifications}
              onChanged={() => mutate()}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <ApplicationsPanel applications={data.applications} />
            <ComplaintsPanel
              complaints={data.complaints}
              openComplaints={data.openComplaints}
              campaigns={data.campaigns}
              onChanged={() => refreshAll()}
            />
          </div>
        </div>
      )}
    </div>
  )
}
