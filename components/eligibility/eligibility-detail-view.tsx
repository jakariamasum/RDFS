'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import {
  ArrowLeft,
  BadgeCheck,
  CircleCheck,
  ClipboardCheck,
  History,
  PenLine,
  RefreshCw,
  Scale,
  TriangleAlert,
} from 'lucide-react'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import { ActivityTimeline, type ActivityTimelineItem } from '@/components/shared/activity-timeline'
import { ErrorState } from '@/components/shared/error-state'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { PageHeader } from '@/components/shared/page-header'
import { SectionPanel } from '@/components/shared/section-panel'
import { StatusBadge } from '@/components/shared/status-badge'
import { EligibilityCriteriaList } from '@/components/eligibility/eligibility-criteria-list'
import { OverrideEligibilityDialog } from '@/components/eligibility/override-eligibility-dialog'
import { VerificationSubnav } from '@/components/verification/verification-subnav'
import { Button, buttonVariants } from '@/components/ui/button'
import { useIntakeRefresh } from '@/hooks/use-intake-refresh'
import { useServiceQuery } from '@/hooks/use-service-query'
import {
  APPLICATION_STATUS_META,
  ELIGIBILITY_RESULT_META,
  VERIFICATION_CASE_STATUS_META,
} from '@/lib/constants/labels'
import { hasPermission } from '@/lib/constants/permissions'
import { REPORT_OUTCOME_LABELS } from '@/lib/constants/verification'
import { eligibilityService, getErrorMessage } from '@/lib/services'
import type {
  EligibilityAssessmentEvent,
  EligibilityDetailData,
} from '@/lib/types'
import { cn } from '@/lib/utils'
import { formatBdt, formatDate, formatDateTime } from '@/lib/utils/format'

function eventIcon(kind: EligibilityAssessmentEvent['kind']) {
  if (kind === 'override') return PenLine
  if (kind === 'returned') return TriangleAlert
  return Scale
}

function eventTone(kind: EligibilityAssessmentEvent['kind']): ActivityTimelineItem['tone'] {
  if (kind === 'override') return 'navy'
  if (kind === 'returned') return 'warning'
  return 'info'
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{label}</dt>
      <dd className="mt-0.5 text-sm text-foreground">{children}</dd>
    </div>
  )
}

export function EligibilityDetailView({ assessmentId }: { assessmentId: string }) {
  const { actor, user } = useAuth()
  const router = useRouter()
  const refreshIntake = useIntakeRefresh()
  const canOverride = Boolean(user && hasPermission(user.role, 'eligibility.override'))
  const canAssess = Boolean(user && hasPermission(user.role, 'eligibility.assess'))

  const { data, error, isLoading, mutate } = useServiceQuery<EligibilityDetailData>(
    actor ? ['eligibility-assessment', actor.id, assessmentId] : null,
    () => eligibilityService.getDetail(assessmentId, actor!),
  )

  const [overrideOpen, setOverrideOpen] = useState(false)
  const [reassessing, setReassessing] = useState(false)

  async function handleReassess() {
    if (!actor || !data) return
    setReassessing(true)
    try {
      const created = await eligibilityService.assess(data.application.id, actor)
      toast.success('New eligibility assessment recorded', {
        description: `${created.code}: ${ELIGIBILITY_RESULT_META[created.result].label}.`,
      })
      await refreshIntake()
      router.push(`/eligibility/${created.id}`)
    } catch (assessError) {
      toast.error('Could not re-run the assessment', {
        description: getErrorMessage(assessError),
      })
    } finally {
      setReassessing(false)
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <VerificationSubnav />
        <LoadingSkeleton variant="detail" />
      </div>
    )
  }

  if (error && !data) {
    return (
      <div className="space-y-6">
        <VerificationSubnav />
        <ErrorState error={error} onRetry={() => mutate()} />
      </div>
    )
  }

  if (!data) return null

  const { assessment, application, beneficiary, campaign, verificationCase, current, rulesChanged } = data
  const meta = ELIGIBILITY_RESULT_META[assessment.result]
  const automaticMeta = ELIGIBILITY_RESULT_META[assessment.automaticResult]
  const required = assessment.criteria.filter((criterion) => criterion.required)
  const passedRequired = required.filter((criterion) => criterion.passed).length
  const isOverridden = assessment.overrides.length > 0
  const rules = assessment.rulesSnapshot
  const currentMeta = ELIGIBILITY_RESULT_META[current.result]

  const timelineItems: ActivityTimelineItem[] = assessment.history
    .slice()
    .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))
    .map((event) => ({
      id: event.id,
      title: event.title,
      description: event.description ?? undefined,
      timestamp: event.at,
      actor: event.byName,
      icon: eventIcon(event.kind),
      tone: eventTone(event.kind),
    }))

  return (
    <div className="space-y-6">
      <VerificationSubnav />

      <div>
        <Link
          href="/eligibility"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Back to eligibility assessments
        </Link>
      </div>

      <PageHeader
        icon={Scale}
        title={`Eligibility assessment ${assessment.code}`}
        description={`Application ${application.code} for ${beneficiary?.fullName ?? application.personal.fullName} under ${campaign?.title ?? 'an unknown campaign'}.`}
        meta={
          <>
            <StatusBadge label={meta.label} tone={meta.tone} />
            {isOverridden && (
              <StatusBadge label="Administratively overridden" tone="navy" withDot={false} />
            )}
            {rulesChanged && (
              <StatusBadge label="Campaign rules changed since assessment" tone="warning" withDot={false} />
            )}
          </>
        }
        actions={
          <>
            {canAssess && (
              <Button variant="outline" onClick={handleReassess} disabled={reassessing}>
                <RefreshCw className={reassessing ? 'animate-spin' : undefined} aria-hidden="true" />
                {reassessing ? 'Assessing…' : 'Re-run assessment'}
              </Button>
            )}
            {canOverride && (
              <Button onClick={() => setOverrideOpen(true)}>
                <PenLine aria-hidden="true" />
                Override eligibility
              </Button>
            )}
          </>
        }
      />

      {rulesChanged && (
        <div className="flex items-start gap-2.5 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning-foreground dark:text-warning" aria-hidden="true" />
          <p className="text-sm leading-relaxed text-foreground">
            The campaign&apos;s eligibility rules changed after this assessment was recorded. The
            recorded result and criteria are kept as a snapshot for transparency; run a new
            assessment to evaluate the household against the current rules.
          </p>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <SectionPanel
            title="Assessment outcome"
            description="The result, how it was reached, and who reviewed it."
            bodyClassName="space-y-4 pt-4"
          >
            <div
              className={cn(
                'rounded-xl border px-4 py-4',
                assessment.result === 'ELIGIBLE' && 'border-success/25 bg-success/5',
                assessment.result === 'INELIGIBLE' && 'border-destructive/25 bg-destructive/5',
                assessment.result === 'REQUIRES_REVIEW' && 'border-info/25 bg-info/5',
                assessment.result === 'PENDING' && 'border-warning/40 bg-warning/10',
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-foreground">{meta.label}</p>
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  Passed {passedRequired} of {required.length} required criteria
                </span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-foreground/90">{assessment.explanation}</p>
            </div>

            <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
              <Fact label="Automatic result">
                <StatusBadge label={automaticMeta.label} tone={automaticMeta.tone} withDot={false} />
              </Fact>
              <Fact label="Final result">
                <StatusBadge label={meta.label} tone={meta.tone} withDot={false} />
              </Fact>
              <Fact label="Assessment date">{formatDateTime(assessment.assessedAt)}</Fact>
              <Fact label="Assessed by">{assessment.assessedByName}</Fact>
              <Fact label="Reviewing officer">
                {assessment.reviewedByName ? (
                  <>
                    {assessment.reviewedByName}
                    <span className="mt-0.5 block text-[11px] text-muted-foreground">
                      {formatDateTime(assessment.reviewedAt)}
                    </span>
                  </>
                ) : (
                  <span className="text-muted-foreground">
                    {assessment.result === 'ELIGIBLE' || assessment.result === 'INELIGIBLE'
                      ? 'Not yet reviewed by an administrator'
                      : 'Awaiting an administrator decision'}
                  </span>
                )}
              </Fact>
              <Fact label="Overrides recorded">
                <span className="tabular-nums">{assessment.overrides.length}</span>
              </Fact>
            </dl>
          </SectionPanel>

          <SectionPanel
            title="Criteria results"
            description="Each campaign criterion evaluated for this household, with the evidence behind the result."
            bodyClassName="pt-4"
          >
            <EligibilityCriteriaList criteria={assessment.criteria} />
          </SectionPanel>

          {rulesChanged && (
            <SectionPanel
              title="Re-evaluation against current rules"
              description="What the criteria engine returns today using the campaign's current rules and records. This is not stored until you run a new assessment."
              action={
                <StatusBadge label={currentMeta.label} tone={currentMeta.tone} withDot={false} />
              }
              bodyClassName="space-y-4 pt-4"
            >
              <p className="text-sm leading-relaxed text-foreground/90">{current.explanation}</p>
              <EligibilityCriteriaList criteria={current.criteria} />
              {canAssess && (
                <Button variant="outline" size="sm" onClick={handleReassess} disabled={reassessing}>
                  <RefreshCw className={reassessing ? 'animate-spin' : undefined} aria-hidden="true" />
                  {reassessing ? 'Assessing…' : 'Run new assessment'}
                </Button>
              )}
            </SectionPanel>
          )}

          <SectionPanel
            title="Administrative override history"
            description="Every change made by an administrator, with the mandatory reason."
            bodyClassName="space-y-3 pt-4"
          >
            {assessment.overrides.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No administrative overrides have been recorded for this assessment.
              </p>
            ) : (
              <ol className="space-y-3">
                {assessment.overrides.map((record) => (
                  <li key={record.id} className="rounded-lg border border-border bg-muted/20 px-3.5 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge
                        label={ELIGIBILITY_RESULT_META[record.previousResult].label}
                        tone={ELIGIBILITY_RESULT_META[record.previousResult].tone}
                        withDot={false}
                      />
                      <span aria-hidden="true" className="text-xs text-muted-foreground">
                        →
                      </span>
                      <StatusBadge
                        label={ELIGIBILITY_RESULT_META[record.newResult].label}
                        tone={ELIGIBILITY_RESULT_META[record.newResult].tone}
                        withDot={false}
                      />
                      <span className="ml-auto text-[11px] text-muted-foreground tabular-nums">
                        {formatDateTime(record.at)}
                      </span>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-foreground">{record.reason}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">Recorded by {record.byName}</p>
                  </li>
                ))}
              </ol>
            )}
          </SectionPanel>

          <SectionPanel
            title="Assessment history"
            description="Automatic assessments, overrides and suspended results for this application."
            bodyClassName="pt-4"
          >
            <ActivityTimeline items={timelineItems} emptyLabel="No assessment history recorded yet." />
          </SectionPanel>
        </div>

        <div className="space-y-4">
          <SectionPanel title="Linked records" description="Where this assessment propagates." bodyClassName="space-y-2 pt-4">
            <Link
              href={`/applications/${application.id}`}
              className="flex items-center justify-between gap-2 rounded-lg border border-border px-3.5 py-2.5 transition-colors hover:border-primary/30 hover:bg-muted/40"
            >
              <span className="min-w-0">
                <span className="block text-xs text-muted-foreground">Application</span>
                <span className="font-mono text-xs font-medium text-primary">{application.code}</span>
              </span>
              <StatusBadge
                label={APPLICATION_STATUS_META[application.status].label}
                tone={APPLICATION_STATUS_META[application.status].tone}
                withDot={false}
              />
            </Link>
            {beneficiary && (
              <Link
                href={`/beneficiaries/${beneficiary.id}`}
                className="flex items-center justify-between gap-2 rounded-lg border border-border px-3.5 py-2.5 transition-colors hover:border-primary/30 hover:bg-muted/40"
              >
                <span className="min-w-0">
                  <span className="block text-xs text-muted-foreground">Household profile</span>
                  <span className="text-xs font-medium text-foreground">{beneficiary.fullName}</span>
                </span>
                <span className="font-mono text-[11px] text-muted-foreground">{beneficiary.code}</span>
              </Link>
            )}
            {campaign && (
              <Link
                href={`/campaigns/${campaign.id}`}
                className="flex items-center justify-between gap-2 rounded-lg border border-border px-3.5 py-2.5 transition-colors hover:border-primary/30 hover:bg-muted/40"
              >
                <span className="min-w-0">
                  <span className="block text-xs text-muted-foreground">Campaign</span>
                  <span className="line-clamp-1 text-xs font-medium text-foreground">{campaign.title}</span>
                </span>
                <span className="shrink-0 font-mono text-[11px] text-muted-foreground">{campaign.code}</span>
              </Link>
            )}
            {verificationCase && (
              <Link
                href={`/verification/${verificationCase.id}`}
                className="flex items-center justify-between gap-2 rounded-lg border border-border px-3.5 py-2.5 transition-colors hover:border-primary/30 hover:bg-muted/40"
              >
                <span className="min-w-0">
                  <span className="block text-xs text-muted-foreground">Field verification</span>
                  <span className="font-mono text-xs font-medium text-primary">{verificationCase.code}</span>
                </span>
                <StatusBadge
                  label={VERIFICATION_CASE_STATUS_META[verificationCase.status].label}
                  tone={VERIFICATION_CASE_STATUS_META[verificationCase.status].tone}
                  withDot={false}
                />
              </Link>
            )}
          </SectionPanel>

          <SectionPanel
            title="Eligibility rules snapshot"
            description="The campaign rules this assessment was evaluated against."
            bodyClassName="space-y-3 pt-4"
          >
            <dl className="grid grid-cols-2 gap-3">
              <Fact label="Income ceiling">
                <span className="tabular-nums">{formatBdt(rules.maxMonthlyIncomeBdt)}</span>
              </Fact>
              <Fact label="Household size">
                <span className="tabular-nums">
                  {rules.minHouseholdSize}–{rules.maxHouseholdSize}
                </span>
              </Fact>
            </dl>
            <ul className="space-y-1.5 text-xs">
              {[
                ['Affected-area residence required', rules.requireAffectedArea],
                ['Verified application required', rules.requireVerifiedApplication],
                ['Household verification required', rules.requireVerifiedHousehold],
                ['Identity & photograph documents required', rules.requireRequiredDocuments],
                ['Confirmed duplicates restricted', rules.requireNoConfirmedDuplicate],
                ['Approved application required', rules.requireApprovedApplication],
                ['Fraud alerts block eligibility', rules.excludeOpenFraudAlerts],
              ].map(([label, enabled]) => (
                <li key={label as string} className="flex items-center justify-between gap-2">
                  <span className={enabled ? 'text-foreground' : 'text-muted-foreground'}>{label}</span>
                  {enabled ? (
                    <CircleCheck className="size-3.5 shrink-0 text-success" aria-label="Required" />
                  ) : (
                    <span className="shrink-0 text-[11px] text-muted-foreground">Not required</span>
                  )}
                </li>
              ))}
            </ul>
          </SectionPanel>

          <SectionPanel
            title="Verification summary"
            description="Field verification evidence behind this assessment."
            bodyClassName="space-y-3 pt-4"
          >
            {verificationCase ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge
                    label={VERIFICATION_CASE_STATUS_META[verificationCase.status].label}
                    tone={VERIFICATION_CASE_STATUS_META[verificationCase.status].tone}
                  />
                  {verificationCase.report && (
                    <StatusBadge
                      label={REPORT_OUTCOME_LABELS[verificationCase.report.outcome]}
                      tone={verificationCase.report.outcome === 'VERIFIED' ? 'success' : 'warning'}
                      withDot={false}
                    />
                  )}
                </div>
                {verificationCase.report ? (
                  <dl className="grid grid-cols-2 gap-3">
                    <Fact label="Visit date">{formatDate(verificationCase.report.verificationDate)}</Fact>
                    <Fact label="Field officer">{verificationCase.report.submittedByName}</Fact>
                    <Fact label="Verified income">
                      <span className="tabular-nums">
                        {formatBdt(verificationCase.report.income.verifiedMonthlyIncomeBdt)}
                      </span>
                    </Fact>
                    <Fact label="Verified members">
                      <span className="tabular-nums">
                        {verificationCase.report.household.verifiedMemberCount}
                      </span>
                    </Fact>
                    <div className="col-span-2">
                      <Fact label="Officer remarks">
                        <span className="text-muted-foreground">{verificationCase.report.remarks}</span>
                      </Fact>
                    </div>
                  </dl>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    No field report has been submitted for this case yet.
                  </p>
                )}
                <Link
                  href={`/verification/${verificationCase.id}`}
                  className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'w-full')}
                >
                  <BadgeCheck aria-hidden="true" />
                  Open verification case
                </Link>
              </>
            ) : (
              <p className="text-xs leading-relaxed text-muted-foreground">
                This application was not routed through the field verification workflow. Eligibility
                was assessed from the application snapshot and campaign rules.
              </p>
            )}
          </SectionPanel>

          <SectionPanel title="Where this result appears" description="Records updated by the outcome." bodyClassName="space-y-2 pt-4">
            <ul className="space-y-2 text-xs leading-relaxed text-muted-foreground">
              <li className="flex items-start gap-2">
                <ClipboardCheck className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
                Application status, beneficiary profile and campaign dashboards follow the recorded
                result.
              </li>
              <li className="flex items-start gap-2">
                <History className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
                Every override is stored in the assessment history and the workspace audit log.
              </li>
            </ul>
          </SectionPanel>
        </div>
      </div>

      <OverrideEligibilityDialog
        open={overrideOpen}
        onOpenChange={setOverrideOpen}
        assessment={assessment}
        onOverridden={async () => {
          await mutate()
        }}
      />
    </div>
  )
}
