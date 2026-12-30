'use client'

import Link from 'next/link'
import { useState } from 'react'
import {
  ArrowLeft,
  BadgeCheck,
  CalendarClock,
  CircleAlert,
  CircleCheck,
  ClipboardCheck,
  ClipboardList,
  FileImage,
  FileText,
  MapPin,
  MessageSquarePlus,
  Play,
  Scale,
  ShieldAlert,
  UserCheck,
  UserRound,
} from 'lucide-react'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import { ActivityTimeline, type ActivityTimelineItem } from '@/components/shared/activity-timeline'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { FormDialog } from '@/components/shared/form-dialog'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { PageHeader } from '@/components/shared/page-header'
import { SectionPanel } from '@/components/shared/section-panel'
import { StatusBadge } from '@/components/shared/status-badge'
import { AssignCaseDialog } from '@/components/verification/assign-case-dialog'
import { ReviewReportDialog } from '@/components/verification/review-report-dialog'
import { VerificationSubnav } from '@/components/verification/verification-subnav'
import { Button, buttonVariants } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useIntakeRefresh } from '@/hooks/use-intake-refresh'
import { useServiceQuery } from '@/hooks/use-service-query'
import {
  DAMAGE_CATEGORY_META,
  DISASTER_TYPE_LABELS,
  DOCUMENT_CATEGORY_LABELS,
  ELIGIBILITY_RESULT_META,
  HOUSE_DAMAGE_LABELS,
  PRIORITY_META,
  VERIFICATION_CASE_STATUS_META,
  VERIFICATION_EVIDENCE_KIND_LABELS,
  VERIFICATION_REVIEW_DECISION_META,
  DISPLACEMENT_STATUS_META,
  HOUSING_CONDITION_LABELS,
} from '@/lib/constants/labels'
import { REPORT_OUTCOME_LABELS } from '@/lib/constants/verification'
import { getErrorMessage, verificationService } from '@/lib/services'
import type {
  User,
  VerificationCaseDetailData,
  VerificationCaseEvent,
} from '@/lib/types'
import { cn } from '@/lib/utils'
import {
  formatBdt,
  formatDate,
  formatDateTime,
  formatRelativeTime,
  maskNid,
} from '@/lib/utils/format'
import { documentPreviewPath } from '@/lib/utils/intake'

function eventIcon(kind: VerificationCaseEvent['kind']) {
  if (kind === 'report') return ClipboardCheck
  if (kind === 'review') return BadgeCheck
  if (kind === 'assigned' || kind === 'reassigned') return UserCheck
  if (kind === 'started') return Play
  if (kind === 'note') return MessageSquarePlus
  if (kind === 'created') return FileText
  return undefined
}

function eventTone(kind: VerificationCaseEvent['kind']): ActivityTimelineItem['tone'] {
  if (kind === 'review') return 'success'
  if (kind === 'report') return 'info'
  if (kind === 'started') return 'warning'
  if (kind === 'reassigned') return 'navy'
  if (kind === 'note') return 'neutral'
  return 'neutral'
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{label}</dt>
      <dd className="mt-0.5 text-sm text-foreground">{children}</dd>
    </div>
  )
}

function ReportArea({
  title,
  confirmed,
  notes,
  children,
}: {
  title: string
  confirmed: boolean
  notes: string
  children?: React.ReactNode
}) {
  return (
    <div
      className={cn(
        'rounded-lg border px-3.5 py-3',
        confirmed ? 'border-success/25 bg-success/5' : 'border-warning/40 bg-warning/10',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-foreground">{title}</p>
        <span
          className={cn(
            'inline-flex shrink-0 items-center gap-1 text-xs font-medium',
            confirmed ? 'text-success' : 'text-warning-foreground dark:text-warning',
          )}
        >
          {confirmed ? (
            <CircleCheck className="size-4" aria-hidden="true" />
          ) : (
            <CircleAlert className="size-4" aria-hidden="true" />
          )}
          {confirmed ? 'Confirmed' : 'Not confirmed'}
        </span>
      </div>
      {children && <div className="mt-2 space-y-1.5 text-xs leading-relaxed text-muted-foreground">{children}</div>}
      {notes && <p className="mt-2 text-xs leading-relaxed text-foreground/80">{notes}</p>}
    </div>
  )
}

export function VerificationDetailView({ caseId }: { caseId: string }) {
  const { actor, user } = useAuth()
  const refreshIntake = useIntakeRefresh()

  const { data, error, isLoading, mutate } = useServiceQuery<VerificationCaseDetailData>(
    actor ? ['verification-case', actor.id, caseId] : null,
    () => verificationService.getDetail(caseId, actor!),
  )
  const { data: officers = [] } = useServiceQuery<User[]>(
    actor && data?.canManage ? ['verification-officers', actor.id] : null,
    () => verificationService.listFieldOfficers(actor!),
  )

  const [assignOpen, setAssignOpen] = useState(false)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [noteOpen, setNoteOpen] = useState(false)
  const [noteText, setNoteText] = useState('')
  const [noteError, setNoteError] = useState<string | null>(null)
  const [noteSubmitting, setNoteSubmitting] = useState(false)
  const [starting, setStarting] = useState(false)

  async function refreshAll() {
    await refreshIntake()
    await mutate()
  }

  async function handleStart() {
    if (!actor || !data) return
    setStarting(true)
    try {
      await verificationService.start(data.verificationCase.id, actor)
      toast.success('Field verification started', {
        description: `${data.verificationCase.code} is now in progress.`,
      })
      await refreshAll()
    } catch (startError) {
      toast.error('Could not start the verification', { description: getErrorMessage(startError) })
    } finally {
      setStarting(false)
    }
  }

  async function handleAddNote(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!actor || !data) return
    if (noteText.trim().length < 4) {
      setNoteError('Write a short field note before saving.')
      return
    }
    setNoteError(null)
    setNoteSubmitting(true)
    try {
      await verificationService.addNote(data.verificationCase.id, noteText, actor)
      toast.success('Field note added')
      setNoteText('')
      setNoteOpen(false)
      await refreshAll()
    } catch (noteFailure) {
      const message = getErrorMessage(noteFailure)
      setNoteError(message)
      toast.error('Could not save the field note', { description: message })
    } finally {
      setNoteSubmitting(false)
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

  const { verificationCase, application, beneficiary, campaign, documents, eligibility, officer } = data
  const statusMeta = VERIFICATION_CASE_STATUS_META[verificationCase.status]
  const priorityMeta = PRIORITY_META[verificationCase.priority]
  const report = verificationCase.report
  const review = verificationCase.review
  const overdue =
    verificationCase.deadline !== null &&
    ['PENDING', 'IN_PROGRESS', 'REQUIRES_INVESTIGATION'].includes(verificationCase.status) &&
    new Date(`${verificationCase.deadline.slice(0, 10)}T23:59:59`).getTime() < Date.now()

  const timelineItems: ActivityTimelineItem[] = verificationCase.history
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

  const reportOutcome = report?.outcome
  const householdAddress = `${
    application.address.detailedAddress
  }, ${application.address.village}, ward ${application.address.ward}, ${application.address.union}, ${application.address.upazila}, ${application.address.district}`

  return (
    <div className="space-y-6">
      <VerificationSubnav />

      <div>
        <Link
          href="/verification/queue"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Back to verification queue
        </Link>
      </div>

      <PageHeader
        icon={BadgeCheck}
        title={`Verification case ${verificationCase.code}`}
        description={`Application ${application.code} for ${beneficiary?.fullName ?? application.personal.fullName} under ${campaign?.title ?? 'an unknown campaign'}.`}
        meta={
          <>
            <StatusBadge label={statusMeta.label} tone={statusMeta.tone} />
            <StatusBadge label={`${priorityMeta.label} priority`} tone={priorityMeta.tone} withDot={false} />
            {reportOutcome && (
              <StatusBadge
                label={`Report: ${REPORT_OUTCOME_LABELS[reportOutcome]}`}
                tone={
                  reportOutcome === 'VERIFIED'
                    ? 'success'
                    : reportOutcome === 'REJECTED'
                      ? 'danger'
                      : 'warning'
                }
                withDot={false}
              />
            )}
            {verificationCase.deadline && (
              <span
                className={cn(
                  'text-xs tabular-nums',
                  overdue ? 'font-medium text-destructive' : 'text-muted-foreground',
                )}
              >
                {overdue ? 'Overdue — deadline was ' : 'Deadline '}
                {formatDate(verificationCase.deadline)}
              </span>
            )}
          </>
        }
        actions={
          <>
            {data.canStart && (
              <Button onClick={handleStart} disabled={starting}>
                <Play aria-hidden="true" />
                {starting ? 'Starting…' : 'Start verification'}
              </Button>
            )}
            {data.canSubmitReport && (
              <Link
                href={`/verification/${verificationCase.id}/form`}
                className={cn(buttonVariants())}
              >
                <ClipboardList aria-hidden="true" />
                {data.canResumeReport ? 'Update field report' : 'Open field verification form'}
              </Link>
            )}
            {data.canManage && !['VERIFIED', 'REJECTED'].includes(verificationCase.status) && (
              <Button variant="outline" onClick={() => setAssignOpen(true)}>
                <UserCheck aria-hidden="true" />
                {verificationCase.assignedOfficerId ? 'Reassign officer' : 'Assign officer'}
              </Button>
            )}
            {data.canReviewReport && (
              <Button variant="outline" onClick={() => setReviewOpen(true)}>
                <ClipboardCheck aria-hidden="true" />
                Review report
              </Button>
            )}
          </>
        }
      />

      {overdue && (
        <div className="flex items-start gap-2.5 rounded-xl border border-destructive/25 bg-destructive/5 px-4 py-3">
          <ShieldAlert className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
          <p className="text-sm leading-relaxed text-foreground">
            This verification case is past its deadline and has not been completed.{' '}
            {data.canManage
              ? 'Reassign the case or update the deadline from the assign dialog.'
              : 'Contact your upazila relief office if you cannot complete the visit.'}
          </p>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <SectionPanel
            title="Household & application snapshot"
            description="What the field officer is asked to verify, taken from the submitted application."
          >
            <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
              <Fact label="Household head">
                {beneficiary ? (
                  <Link href={`/beneficiaries/${beneficiary.id}`} className="font-medium text-primary hover:underline">
                    {beneficiary.fullName}
                  </Link>
                ) : (
                  application.personal.fullName
                )}
                <span className="mt-0.5 block font-mono text-[11px] text-muted-foreground">
                  {beneficiary?.code ?? '—'}
                </span>
              </Fact>
              <Fact label="Application">
                <Link href={`/applications/${application.id}`} className="font-mono text-primary hover:underline">
                  {application.code}
                </Link>
                <span className="mt-0.5 block text-[11px] text-muted-foreground">
                  Submitted {formatDate(application.submittedAt)}
                </span>
              </Fact>
              <Fact label="Phone">
                <span className="tabular-nums">{application.personal.phone}</span>
                <span className="mt-0.5 block text-[11px] text-muted-foreground">
                  NID {maskNid(application.personal.nid)}
                </span>
              </Fact>
              <Fact label="Household">
                <span className="tabular-nums">{application.household.householdSize} members</span>
                <span className="mt-0.5 block text-[11px] text-muted-foreground">
                  {application.household.childrenCount} children · {application.household.elderlyCount} elderly ·{' '}
                  {application.household.disabilityCount} with disability
                </span>
              </Fact>
              <Fact label="Monthly income">
                <span className="tabular-nums">{formatBdt(application.household.monthlyIncomeBdt)}</span>
                <span className="mt-0.5 block text-[11px] text-muted-foreground">
                  {application.household.occupation}
                </span>
              </Fact>
              <Fact label="Housing">
                {HOUSING_CONDITION_LABELS[application.household.housingCondition]}
              </Fact>
              <div className="sm:col-span-2 lg:col-span-3">
                <Fact label="Declared address">
                  {householdAddress}
                  <span className="mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <MapPin className="size-3" aria-hidden="true" />
                    {application.address.ward} · {application.address.village} · {application.address.union}
                  </span>
                </Fact>
              </div>
              <Fact label="Disaster">
                {DISASTER_TYPE_LABELS[application.disaster.disasterType]}
                <span className="mt-0.5 block text-[11px] text-muted-foreground">
                  {DAMAGE_CATEGORY_META[application.disaster.damageCategory].label} ·{' '}
                  {HOUSE_DAMAGE_LABELS[application.disaster.houseDamage]}
                </span>
              </Fact>
              <Fact label="Displacement">
                {DISPLACEMENT_STATUS_META[application.disaster.displacementStatus].label}
              </Fact>
              <Fact label="Livelihood damage">{HOUSE_DAMAGE_LABELS[application.disaster.livelihoodDamage]}</Fact>
              <div className="sm:col-span-2 lg:col-span-3">
                <Fact label="Applicant's disaster description">
                  <span className="text-muted-foreground">{application.disaster.description}</span>
                </Fact>
              </div>
            </dl>
          </SectionPanel>

          {report && reportOutcome ? (
            <SectionPanel
              title="Verification report"
              description={`Submitted by ${report.submittedByName} for the visit on ${formatDate(report.verificationDate)}.`}
              action={
                <StatusBadge
                  label={REPORT_OUTCOME_LABELS[reportOutcome]}
                  tone={
                    reportOutcome === 'VERIFIED'
                      ? 'success'
                      : reportOutcome === 'REJECTED'
                        ? 'danger'
                        : 'warning'
                  }
                />
              }
              bodyClassName="space-y-4 pt-4"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <ReportArea
                  title="Identity verification"
                  confirmed={report.identity.nidSighted && report.identity.nameMatches}
                  notes={report.identity.notes}
                >
                  <ul className="space-y-1">
                    {[
                      { label: 'National ID sighted', ok: report.identity.nidSighted },
                      { label: 'Name matches application', ok: report.identity.nameMatches },
                      { label: 'Photograph matches', ok: report.identity.photoMatches },
                    ].map((item) => (
                      <li key={item.label} className="flex items-center gap-1.5">
                        {item.ok ? (
                          <CircleCheck className="size-3.5 text-success" aria-hidden="true" />
                        ) : (
                          <CircleAlert className="size-3.5 text-warning-foreground dark:text-warning" aria-hidden="true" />
                        )}
                        <span>{item.label}</span>
                      </li>
                    ))}
                  </ul>
                </ReportArea>

                <ReportArea
                  title="Household verification"
                  confirmed={report.household.matchesDeclared}
                  notes={report.household.notes}
                >
                  <p>
                    Verified <span className="font-medium text-foreground">{report.household.verifiedMemberCount}</span>{' '}
                    members against {application.household.householdSize} declared · {report.household.childrenCount}{' '}
                    children · {report.household.elderlyCount} elderly · {report.household.disabilityCount} with
                    disability.
                  </p>
                </ReportArea>

                <ReportArea
                  title="Address verification"
                  confirmed={report.address.matchesDeclared}
                  notes={report.address.notes}
                >
                  {report.address.landmark && (
                    <p>
                      <span className="font-medium text-foreground">Landmark:</span> {report.address.landmark}
                    </p>
                  )}
                  {report.address.latitude && report.address.longitude ? (
                    <p className="tabular-nums">
                      <span className="font-medium text-foreground">GPS (demo):</span>{' '}
                      {report.address.latitude}, {report.address.longitude}
                    </p>
                  ) : (
                    <p>No GPS coordinates recorded.</p>
                  )}
                </ReportArea>

                <ReportArea
                  title="Disaster damage verification"
                  confirmed={report.disaster.matchesDeclared}
                  notes={report.disaster.notes}
                >
                  <p>
                    Observed:{' '}
                    <span className="font-medium text-foreground">
                      {HOUSE_DAMAGE_LABELS[report.disaster.houseDamage]}
                    </span>{' '}
                    (declared {HOUSE_DAMAGE_LABELS[application.disaster.houseDamage].toLowerCase()})
                  </p>
                </ReportArea>

                <ReportArea
                  title="Income verification"
                  confirmed={report.income.matchesDeclared}
                  notes={report.income.notes}
                >
                  <p className="tabular-nums">
                    Verified {formatBdt(report.income.verifiedMonthlyIncomeBdt)}/month against{' '}
                    {formatBdt(application.household.monthlyIncomeBdt)} declared.
                  </p>
                </ReportArea>

                <div className="rounded-lg border border-border bg-muted/30 px-3.5 py-3">
                  <p className="text-sm font-medium text-foreground">Supporting evidence</p>
                  <ul className="mt-2 space-y-2">
                    {report.evidence.map((item) => {
                      const preview = documentPreviewPath(item.attachmentKey)
                      return (
                        <li key={item.id} className="flex items-center gap-2.5">
                          <span className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-card">
                            {preview ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={preview} alt={`${item.label} preview`} className="size-full object-cover" />
                            ) : (
                              <FileImage className="size-4 text-muted-foreground" aria-hidden="true" />
                            )}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-xs font-medium text-foreground">{item.label}</span>
                            <span className="block truncate text-[11px] text-muted-foreground">
                              {VERIFICATION_EVIDENCE_KIND_LABELS[item.kind]} · {item.fileName}
                            </span>
                          </span>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              </div>

              <div className="rounded-lg border border-border bg-muted/20 px-3.5 py-3">
                <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                  Officer remarks
                </p>
                <p className="mt-1 text-sm leading-relaxed text-foreground">{report.remarks}</p>
              </div>

              <div className="rounded-lg border border-border px-3.5 py-3">
                {review ? (
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 text-sm font-medium text-foreground">
                        <StatusBadge
                          label={VERIFICATION_REVIEW_DECISION_META[review.decision].label}
                          tone={VERIFICATION_REVIEW_DECISION_META[review.decision].tone}
                          withDot={false}
                        />
                      </p>
                      <p className="mt-1.5 text-xs leading-relaxed text-foreground/80">{review.note}</p>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {review.reviewedByName} · {formatDateTime(review.reviewedAt)}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground">Awaiting administrator review</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        The report was submitted {formatRelativeTime(report.submittedAt)}. An administrator
                        can accept it or return it for re-verification.
                      </p>
                    </div>
                    {data.canReviewReport && (
                      <Button variant="outline" size="sm" onClick={() => setReviewOpen(true)}>
                        <ClipboardCheck aria-hidden="true" />
                        Review report
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </SectionPanel>
          ) : (
            <SectionPanel
              title="Verification report"
              description="Outcome of the household visit."
              bodyClassName="pt-2"
            >
              <EmptyState
                icon={ClipboardList}
                title="No field report submitted yet"
                description={
                  data.canSubmitReport
                    ? 'Open the field verification form to capture identity, household, address, disaster damage, income and evidence from the visit.'
                    : 'The assigned field officer will record identity, household, address, disaster damage and income findings here.'
                }
                action={
                  data.canSubmitReport ? (
                    <Link
                      href={`/verification/${verificationCase.id}/form`}
                      className={cn(buttonVariants({ size: 'sm' }))}
                    >
                      <ClipboardList aria-hidden="true" />
                      Open field verification form
                    </Link>
                  ) : data.canStart ? (
                    <Button size="sm" variant="outline" onClick={handleStart} disabled={starting}>
                      <Play aria-hidden="true" />
                      {starting ? 'Starting…' : 'Start verification'}
                    </Button>
                  ) : undefined
                }
                compact
              />
            </SectionPanel>
          )}

          <SectionPanel
            title="Case timeline"
            description="Assignments, deadlines, field notes, reports and reviews for this verification case."
            bodyClassName="pt-4"
          >
            <ActivityTimeline items={timelineItems} emptyLabel="No activity recorded for this case yet." />
          </SectionPanel>
        </div>

        <div className="space-y-4">
          <SectionPanel
            title="Assignment"
            description="Field officer responsible for the household visit."
            bodyClassName="space-y-3 pt-4"
          >
            <div className="flex items-start gap-3 rounded-lg border border-border bg-muted/30 px-3.5 py-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <UserRound className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                {verificationCase.assignedOfficerName ? (
                  <>
                    <p className="text-sm font-medium text-foreground">{verificationCase.assignedOfficerName}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {officer?.designation ?? 'Field officer'}
                      {officer?.organization ? ` · ${officer.organization}` : ''}
                    </p>
                    {officer?.phone && (
                      <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">{officer.phone}</p>
                    )}
                  </>
                ) : (
                  <>
                    <p className="text-sm font-medium text-foreground">Not assigned yet</p>
                    <p className="text-[11px] text-muted-foreground">
                      An administrator needs to assign a field officer and set a deadline.
                    </p>
                  </>
                )}
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-3">
              <Fact label="Assigned on">
                {verificationCase.assignedAt ? formatDate(verificationCase.assignedAt) : '—'}
              </Fact>
              <Fact label="Assigned by">{verificationCase.assignedByName ?? '—'}</Fact>
              <Fact label="Deadline">
                {verificationCase.deadline ? (
                  <span className={overdue ? 'font-medium text-destructive' : undefined}>
                    {formatDate(verificationCase.deadline)}
                  </span>
                ) : (
                  '—'
                )}
              </Fact>
              <Fact label="Completed">
                {report ? formatDate(report.submittedAt) : '—'}
              </Fact>
            </dl>

            {data.canManage && !['VERIFIED', 'REJECTED'].includes(verificationCase.status) && (
              <Button variant="outline" className="w-full" onClick={() => setAssignOpen(true)}>
                <CalendarClock aria-hidden="true" />
                {verificationCase.assignedOfficerId ? 'Reassign or change deadline' : 'Assign officer & deadline'}
              </Button>
            )}
            {data.canSubmitReport && (
              <Button variant="outline" className="w-full" onClick={() => setNoteOpen(true)}>
                <MessageSquarePlus aria-hidden="true" />
                Add field note
              </Button>
            )}
          </SectionPanel>

          <SectionPanel title="Linked records" description="Where this verification case propagates." bodyClassName="space-y-2 pt-4">
            <Link
              href={`/applications/${application.id}`}
              className="flex items-center justify-between gap-2 rounded-lg border border-border px-3.5 py-2.5 text-sm transition-colors hover:border-primary/30 hover:bg-muted/40"
            >
              <span className="min-w-0">
                <span className="block text-xs text-muted-foreground">Application</span>
                <span className="font-mono text-xs font-medium text-primary">{application.code}</span>
              </span>
              <StatusBadge
                label={application.status === 'ELIGIBLE' ? 'Eligible' : application.status.replace('_', ' ').toLowerCase()}
                tone={application.status === 'ELIGIBLE' ? 'success' : application.status === 'VERIFIED' ? 'navy' : 'warning'}
                withDot={false}
              />
            </Link>
            {beneficiary && (
              <Link
                href={`/beneficiaries/${beneficiary.id}`}
                className="flex items-center justify-between gap-2 rounded-lg border border-border px-3.5 py-2.5 text-sm transition-colors hover:border-primary/30 hover:bg-muted/40"
              >
                <span className="min-w-0">
                  <span className="block text-xs text-muted-foreground">Household profile</span>
                  <span className="text-xs font-medium text-foreground">{beneficiary.fullName}</span>
                </span>
                <span className="font-mono text-[11px] text-muted-foreground">{beneficiary.code}</span>
              </Link>
            )}
            {eligibility ? (
              <Link
                href={`/eligibility/${eligibility.id}`}
                className="flex items-center justify-between gap-2 rounded-lg border border-border px-3.5 py-2.5 text-sm transition-colors hover:border-primary/30 hover:bg-muted/40"
              >
                <span className="min-w-0">
                  <span className="block text-xs text-muted-foreground">Eligibility assessment</span>
                  <span className="font-mono text-xs font-medium text-primary">{eligibility.code}</span>
                </span>
                <StatusBadge
                  label={ELIGIBILITY_RESULT_META[eligibility.result].label}
                  tone={ELIGIBILITY_RESULT_META[eligibility.result].tone}
                  withDot={false}
                />
              </Link>
            ) : (
              <div className="flex items-start gap-2.5 rounded-lg border border-dashed border-border px-3.5 py-2.5">
                <Scale className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <p className="text-xs leading-relaxed text-muted-foreground">
                  No eligibility assessment yet. A verified report triggers the automatic assessment.
                </p>
              </div>
            )}
          </SectionPanel>

          <SectionPanel
            title="Beneficiary documents"
            description={`${documents.length} document${documents.length === 1 ? '' : 's'} on file for this household.`}
            action={
              <Link href="/documents" className="text-xs font-medium text-primary hover:underline">
                View all
              </Link>
            }
            bodyClassName="space-y-2 pt-4"
          >
            {documents.length === 0 ? (
              <p className="text-xs text-muted-foreground">No documents are attached to this household.</p>
            ) : (
              <ul className="space-y-2">
                {documents.slice(0, 4).map((document) => (
                  <li key={document.id} className="flex items-center justify-between gap-2 text-xs">
                    <span className="min-w-0">
                      <span className="block truncate text-foreground">
                        {DOCUMENT_CATEGORY_LABELS[document.category]}
                      </span>
                      <span className="block truncate font-mono text-[11px] text-muted-foreground">
                        {document.code}
                      </span>
                    </span>
                    <span className="shrink-0 text-[11px] text-muted-foreground capitalize">
                      {document.status.toLowerCase()}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </SectionPanel>
        </div>
      </div>

      <AssignCaseDialog
        open={assignOpen}
        onOpenChange={setAssignOpen}
        verificationCase={verificationCase}
        officers={officers}
        onAssigned={async () => {
          await mutate()
        }}
      />

      {data.canReviewReport && (
        <ReviewReportDialog
          open={reviewOpen}
          onOpenChange={setReviewOpen}
          verificationCase={verificationCase}
          onReviewed={async () => {
            await mutate()
          }}
        />
      )}

      <FormDialog
        open={noteOpen}
        onOpenChange={(next) => !noteSubmitting && setNoteOpen(next)}
        title="Add field note"
        description="Field notes are shown in the case timeline for the verification team and reviewers."
        onSubmit={handleAddNote}
        submitLabel="Save field note"
        submittingLabel="Saving…"
        submitting={noteSubmitting}
        size="md"
      >
        <div className="space-y-1.5">
          <Label htmlFor="field-note">Field note</Label>
          <Textarea
            id="field-note"
            rows={3}
            value={noteText}
            onChange={(event) => setNoteText(event.target.value)}
            placeholder="e.g. Reached the household by boat; visit rescheduled to tomorrow morning."
            disabled={noteSubmitting}
            aria-invalid={Boolean(noteError) || undefined}
          />
          {noteError && (
            <p role="alert" className="text-xs text-destructive">
              {noteError}
            </p>
          )}
        </div>
      </FormDialog>
    </div>
  )
}
