'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  CircleCheck,
  Clock,
  FilePlus2,
  FileText,
  FolderOpen,
  MoreHorizontal,
  Pencil,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import {
  AddressDetails,
  BeneficiaryAvatar,
  DisasterImpactDetails,
  HouseholdDetails,
  PersonalDetails,
} from '@/components/beneficiaries/beneficiary-summary'
import { ApplicationStatusDialog } from '@/components/applications/application-status-dialog'
import { ApplicationStatusTrack } from '@/components/applications/application-status-track'
import { DuplicateSummaryPanel } from '@/components/applications/duplicate-summary-panel'
import { DocumentDrawer } from '@/components/documents/document-drawer'
import { DocumentGallery } from '@/components/documents/document-gallery'
import { DocumentUploadDialog } from '@/components/documents/document-upload-dialog'
import { ActivityTimeline, type ActivityTimelineItem } from '@/components/shared/activity-timeline'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { IntakeSubnav } from '@/components/shared/intake-subnav'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { PageHeader } from '@/components/shared/page-header'
import { SectionPanel, SectionPanelLink } from '@/components/shared/section-panel'
import { StatCard } from '@/components/shared/stat-card'
import { StatusBadge } from '@/components/shared/status-badge'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useIntakeRefresh } from '@/hooks/use-intake-refresh'
import { useServiceQuery } from '@/hooks/use-service-query'
import { applicationTransitionLabel } from '@/lib/constants/applications'
import {
  APPLICATION_STATUS_META,
  CAMPAIGN_CATEGORY_LABELS,
  CAMPAIGN_STATUS_META,
  DISASTER_TYPE_LABELS,
  ELIGIBILITY_RESULT_META,
  ELIGIBILITY_STATUS_META,
  VERIFICATION_CASE_STATUS_META,
} from '@/lib/constants/labels'
import { hasPermission } from '@/lib/constants/permissions'
import { applicationService, getErrorMessage, userService } from '@/lib/services'
import type {
  ApplicationActivityEntry,
  ApplicationDetailData,
  ApplicationStatus,
  BeneficiaryDocument,
  DuplicateReviewStatus,
  User,
} from '@/lib/types'
import { formatBdt, formatDate, formatDateTime, formatNumber } from '@/lib/utils/format'
import { cn } from '@/lib/utils'

const ACTIVITY_ICONS: Record<ApplicationActivityEntry['kind'], typeof Clock> = {
  created: FileText,
  submitted: FilePlus2,
  status: Clock,
  document: FolderOpen,
  duplicate: ShieldAlert,
  verification: ShieldCheck,
}

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="min-w-0 space-y-0.5">
      <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
        {label}
      </dt>
      <dd className="text-sm break-words text-foreground">{value}</dd>
    </div>
  )
}

function duplicateRiskTone(risk: ApplicationDetailData['duplicate']['overallRisk']) {
  if (risk === 'HIGH') return 'danger' as const
  if (risk === 'MEDIUM') return 'warning' as const
  if (risk === 'LOW') return 'info' as const
  return 'neutral' as const
}

function riskLabel(risk: ApplicationDetailData['duplicate']['overallRisk']): string {
  if (risk === 'HIGH') return 'High duplicate risk'
  if (risk === 'MEDIUM') return 'Medium duplicate risk'
  if (risk === 'LOW') return 'Low duplicate risk'
  return 'No potential matches'
}

export function ApplicationDetailView({ applicationId }: { applicationId: string }) {
  const { actor, user } = useAuth()
  const router = useRouter()
  const refreshIntake = useIntakeRefresh()

  const [selectedDocument, setSelectedDocument] = useState<BeneficiaryDocument | null>(null)
  const [uploadOpen, setUploadOpen] = useState(false)
  const [statusTarget, setStatusTarget] = useState<ApplicationStatus | null>(null)
  const [submitOpen, setSubmitOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const {
    data,
    error,
    isLoading,
    mutate,
  } = useServiceQuery<ApplicationDetailData>(
    actor ? ['application-detail', actor.id, applicationId] : null,
    () => applicationService.getDetail(applicationId, actor!),
  )

  const { data: staff = [] } = useServiceQuery<User[]>(
    actor ? ['staff', actor.id] : null,
    () => userService.listStaff(actor!),
  )

  const canManage = Boolean(user && hasPermission(user.role, 'applications.manage'))
  const canReview = Boolean(user && hasPermission(user.role, 'applications.review'))
  const canReviewDuplicates = Boolean(user && hasPermission(user.role, 'duplicates.review'))
  const canManageDocuments = Boolean(user && hasPermission(user.role, 'documents.manage'))

  if (isLoading) {
    return (
      <div className="space-y-6">
        <IntakeSubnav />
        <PageHeader icon={FileText} title="Application details" description="Loading application…" />
        <div className="rounded-xl border border-border bg-card p-4">
          <LoadingSkeleton variant="page" label="Loading application details" />
        </div>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="space-y-6">
        <IntakeSubnav />
        <PageHeader icon={FileText} title="Application details" />
        <div className="rounded-xl border border-border bg-card p-4">
          {error ? (
            <ErrorState error={error} onRetry={() => mutate()} />
          ) : (
            <p className="text-sm text-muted-foreground">Application not found.</p>
          )}
        </div>
        <Link
          href="/applications"
          className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
        >
          <ArrowLeft aria-hidden="true" />
          Back to applications
        </Link>
      </div>
    )
  }

  const {
    application,
    beneficiary,
    campaign,
    documents,
    duplicate,
    eligibility,
    activity,
    allowedTransitions,
    verificationCase,
    eligibilityAssessment,
  } = data
  const statusMeta = APPLICATION_STATUS_META[application.status]
  const isDraft = application.status === 'DRAFT'
  const canSubmit = isDraft && allowedTransitions.includes('SUBMITTED')
  const reviewTransitions = allowedTransitions.filter((status) => status !== 'SUBMITTED')
  const reviewerName = application.reviewedBy
    ? (staff.find((member) => member.id === application.reviewedBy)?.name ?? 'Reviewer')
    : null
  const submitterName = application.submittedBy
    ? (staff.find((member) => member.id === application.submittedBy)?.name ?? 'Field officer')
    : null
  const verifiedDocuments = documents.filter((document) => document.status === 'VERIFIED').length
  const pendingDocuments = documents.filter((document) => document.status === 'PENDING').length
  const registerDocuments = documents.filter((document) => document.applicationId !== application.id)
  const eligibilityMeta = eligibility ? ELIGIBILITY_STATUS_META[eligibility.status] : null

  const timelineItems: ActivityTimelineItem[] = activity.map((entry) => ({
    id: entry.id,
    title: entry.title,
    description: entry.description ?? undefined,
    timestamp: entry.timestamp,
    actor: entry.actorName ?? undefined,
    icon: ACTIVITY_ICONS[entry.kind],
    tone: entry.tone,
  }))

  async function refreshAll() {
    await refreshIntake()
    await mutate()
  }

  async function handleSubmitApplication() {
    if (!actor) return
    setSubmitting(true)
    try {
      const updated = await applicationService.submitApplication(application.id, actor)
      toast.success('Application submitted', {
        description: `${updated.code} is now awaiting review. Editing is locked and duplicate matches are reviewed manually.`,
      })
      setSubmitOpen(false)
      await refreshAll()
    } catch (submitError) {
      toast.error('Could not submit the application', { description: getErrorMessage(submitError) })
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDeleteDraft() {
    if (!actor) return
    setDeleting(true)
    try {
      await applicationService.deleteDraft(application.id, actor)
      toast.success('Draft application deleted', {
        description: `${application.code} was removed.`,
      })
      setDeleteOpen(false)
      await refreshIntake()
      router.push('/applications')
    } catch (deleteError) {
      toast.error('Could not delete the draft', { description: getErrorMessage(deleteError) })
    } finally {
      setDeleting(false)
    }
  }

  async function handleReviewDuplicate(
    matchKey: string,
    decision: DuplicateReviewStatus,
    notes: string,
  ) {
    if (!actor) return
    await applicationService.reviewDuplicate(application.id, matchKey, decision, notes, actor)
    toast.success(
      decision === 'CONFIRMED_DUPLICATE' ? 'Duplicate match confirmed' : 'Duplicate match cleared',
      {
        description:
          'Recorded for manual review. The application status was not changed automatically.',
      },
    )
    await refreshAll()
  }

  return (
    <div className="space-y-6">
      <IntakeSubnav />

      <div>
        <Link
          href="/applications"
          className="inline-flex items-center gap-1.5 rounded-sm text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Back to applications
        </Link>
      </div>

      <PageHeader
        icon={FileText}
        title={application.personal.fullName}
        description={`${application.code} · ${campaign?.title ?? 'Unknown campaign'} · ${DISASTER_TYPE_LABELS[application.disaster.disasterType]}.`}
        meta={
          <>
            <StatusBadge label={statusMeta.label} tone={statusMeta.tone} />
            {duplicate.totalMatches > 0 && (
              <StatusBadge
                label={`${riskLabel(duplicate.overallRisk)} · ${duplicate.totalMatches}`}
                tone={duplicateRiskTone(duplicate.overallRisk)}
              />
            )}
            <StatusBadge
              label={`${application.household.householdSize}-member household`}
              tone="neutral"
              withDot={false}
            />
            {isDraft && (
              <span className="text-xs text-muted-foreground">
                Draft saved {formatDateTime(application.updatedAt)}
              </span>
            )}
          </>
        }
        actions={
          <>
            {isDraft && canManage && (
              <Link
                href={`/applications/${application.id}/edit`}
                className={cn(buttonVariants({ variant: 'outline' }))}
              >
                <Pencil aria-hidden="true" />
                Edit draft
              </Link>
            )}
            {canSubmit && (
              <Button onClick={() => setSubmitOpen(true)} disabled={submitting}>
                <ShieldCheck aria-hidden="true" />
                Submit application
              </Button>
            )}
            {!isDraft &&
              canReview &&
              reviewTransitions.map((target) => (
                <Button
                  key={target}
                  variant={
                    target === 'REJECTED'
                      ? 'destructive'
                      : target === 'ELIGIBLE'
                        ? 'default'
                        : 'outline'
                  }
                  onClick={() => setStatusTarget(target)}
                >
                  {applicationTransitionLabel(application.status, target)}
                </Button>
              ))}
            {isDraft && canManage && (
              <DropdownMenu>
                <DropdownMenuTrigger
                  aria-label={`More actions for ${application.code}`}
                  className="inline-flex size-9 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <MoreHorizontal className="size-4" aria-hidden="true" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                  <DropdownMenuItem
                    variant="destructive"
                    className="gap-2"
                    onClick={() => setDeleteOpen(true)}
                  >
                    <Trash2 aria-hidden="true" />
                    Delete draft
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </>
        }
      />

      {application.status === 'ELIGIBLE' || application.status === 'INELIGIBLE' || application.status === 'REJECTED' ? (
        <p
          className={cn(
            'flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs leading-relaxed',
            application.status === 'ELIGIBLE'
              ? 'border-success/25 bg-success/10 text-success'
              : 'border-destructive/25 bg-destructive/10 text-destructive',
          )}
        >
          {application.status === 'ELIGIBLE' ? (
            <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          ) : (
            <XCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          )}
          <span>
            <span className="font-semibold">
              Application {application.status === 'ELIGIBLE' ? 'approved — household eligible' : application.status === 'INELIGIBLE' ? 'closed — household ineligible' : 'rejected'}.
            </span>{' '}
            {application.status === 'ELIGIBLE'
              ? 'The decision is locked and the household can be scheduled for relief distribution.'
              : 'The decision is locked and preserved in the audit trail.'}
            {application.decisionNotes ? ` Reason: ${application.decisionNotes}` : ''}
          </span>
        </p>
      ) : null}

      <section
        aria-label="Application lifecycle"
        className="rounded-xl border border-border bg-card px-4 py-4 sm:px-5"
      >
        <div className="mb-4">
          <h2 className="text-sm font-semibold text-foreground">Application lifecycle</h2>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            Status history from intake to eligibility decision.
          </p>
        </div>
        <div className="overflow-x-auto pb-1">
          <ApplicationStatusTrack application={application} />
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Household size"
          value={formatNumber(application.household.householdSize)}
          icon={Users}
          hint={`${application.household.childrenCount} children · ${application.household.elderlyCount} elderly · ${application.household.disabilityCount} with disabilities`}
        />
        <StatCard
          label="Monthly income"
          value={formatBdt(application.household.monthlyIncomeBdt)}
          icon={Wallet}
          tone="navy"
          hint={application.household.occupation}
        />
        <StatCard
          label="Supporting documents"
          value={formatNumber(documents.length)}
          icon={FolderOpen}
          tone="info"
          hint={`${verifiedDocuments} verified · ${pendingDocuments} pending review`}
        />
        <StatCard
          label="Duplicate matches"
          value={formatNumber(duplicate.totalMatches)}
          icon={ShieldAlert}
          tone={
            duplicate.overallRisk === 'HIGH'
              ? 'danger'
              : duplicate.overallRisk === 'MEDIUM'
                ? 'warning'
                : duplicate.overallRisk === 'LOW'
                  ? 'info'
                  : 'success'
          }
          hint={
            duplicate.totalMatches === 0
              ? 'No potential matches detected'
              : `${duplicate.pendingReviews} pending review · ${duplicate.confirmedDuplicates} confirmed`
          }
        />
      </div>

      <Tabs defaultValue="overview" className="gap-4">
        <TabsList
          variant="line"
          className="w-full justify-start overflow-x-auto border-b border-border pb-0"
        >
          <TabsTrigger value="overview" className="flex-none gap-1.5 px-2 text-xs sm:px-2.5 sm:text-sm">
            Overview
          </TabsTrigger>
          <TabsTrigger value="documents" className="flex-none gap-1.5 px-2 text-xs sm:px-2.5 sm:text-sm">
            Documents
            {documents.length > 0 && (
              <span className="rounded-full bg-muted px-1.5 text-[11px] tabular-nums text-muted-foreground">
                {documents.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="duplicates" className="flex-none gap-1.5 px-2 text-xs sm:px-2.5 sm:text-sm">
            Duplicate check
            {duplicate.pendingReviews > 0 && (
              <span className="rounded-full bg-warning/25 px-1.5 text-[11px] tabular-nums text-warning-foreground dark:text-warning">
                {duplicate.pendingReviews}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="activity" className="flex-none gap-1.5 px-2 text-xs sm:px-2.5 sm:text-sm">
            Activity
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="pt-1">
          <div className="grid gap-4 lg:grid-cols-2">
            <SectionPanel
              title="Personal details"
              description="Applicant details recorded on the application snapshot."
              action={
                beneficiary ? (
                  <SectionPanelLink href={`/beneficiaries/${beneficiary.id}`}>
                    Beneficiary profile
                  </SectionPanelLink>
                ) : undefined
              }
            >
              <div className="mb-4 flex items-center gap-3 rounded-lg border border-border bg-muted/30 px-3 py-2.5">
                <BeneficiaryAvatar
                  name={application.personal.fullName}
                  photoUrl={application.personal.photographUrl}
                  className="size-12"
                />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">
                    {application.personal.fullName}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {beneficiary
                      ? `Linked to ${beneficiary.code}`
                      : 'Applicant registered from this application'}
                  </p>
                </div>
              </div>
              <PersonalDetails personal={application.personal} />
            </SectionPanel>

            <SectionPanel
              title="Household details"
              description="Household composition, livelihood and housing condition as declared."
            >
              <HouseholdDetails household={application.household} />
            </SectionPanel>

            <SectionPanel
              title="Address"
              description="Administrative location and detailed address of the household."
            >
              <AddressDetails address={application.address} />
            </SectionPanel>

            <SectionPanel
              title="Disaster impact"
              description="Disaster type, damage category and household account of the impact."
            >
              <DisasterImpactDetails disaster={application.disaster} />
            </SectionPanel>

            <SectionPanel
              title="Relief campaign"
              description="Campaign this application is being assessed against."
              action={
                campaign ? (
                  <SectionPanelLink href={`/campaigns/${campaign.id}`}>View campaign</SectionPanelLink>
                ) : undefined
              }
            >
              {campaign ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge
                      label={CAMPAIGN_STATUS_META[campaign.status].label}
                      tone={CAMPAIGN_STATUS_META[campaign.status].tone}
                    />
                    <StatusBadge
                      label={CAMPAIGN_CATEGORY_LABELS[campaign.category]}
                      tone="neutral"
                      withDot={false}
                    />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">{campaign.title}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                      {campaign.code}
                    </p>
                  </div>
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
                    <DetailRow
                      label="Coverage"
                      value={`${campaign.location.upazila}, ${campaign.location.district}`}
                    />
                    <DetailRow
                      label="Period"
                      value={`${formatDate(campaign.startDate)} – ${formatDate(campaign.endDate)}`}
                    />
                    <DetailRow
                      label="Target households"
                      value={<span className="tabular-nums">{formatNumber(campaign.targetBeneficiaries)}</span>}
                    />
                    <DetailRow
                      label="Allocated budget"
                      value={<span className="tabular-nums">{formatBdt(campaign.budgetBdt)}</span>}
                    />
                  </dl>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  The campaign linked to this application is no longer available.
                </p>
              )}
            </SectionPanel>

            <SectionPanel
              title="Decision & eligibility"
              description="Assessment against the campaign's eligibility rules and recorded decision."
            >
              <div className="space-y-5">
                <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
                  <DetailRow
                    label="Submitted"
                    value={isDraft ? 'Not submitted yet' : formatDateTime(application.submittedAt)}
                  />
                  <DetailRow label="Submitted by" value={submitterName ?? '—'} />
                  <DetailRow label="Reviewed" value={formatDateTime(application.reviewedAt)} />
                  <DetailRow label="Reviewed by" value={reviewerName ?? '—'} />
                  {application.decisionNotes && (
                    <div className="col-span-2">
                      <DetailRow label="Decision notes" value={application.decisionNotes} />
                    </div>
                  )}
                </dl>

                {eligibility && eligibilityMeta && (
                  <div className="space-y-3 border-t border-border pt-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                        Household eligibility
                      </p>
                      <StatusBadge label={eligibilityMeta.label} tone={eligibilityMeta.tone} />
                    </div>
                    <p className="text-xs leading-relaxed text-muted-foreground text-pretty">
                      {eligibility.summary}
                    </p>
                    <ul className="space-y-2.5">
                      {eligibility.checks.map((check) => (
                        <li key={check.key} className="flex items-start gap-2.5">
                          {check.passed ? (
                            <CircleCheck
                              className="mt-0.5 size-4 shrink-0 text-success"
                              aria-hidden="true"
                            />
                          ) : (
                            <XCircle
                              className="mt-0.5 size-4 shrink-0 text-destructive"
                              aria-hidden="true"
                            />
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-foreground">{check.label}</p>
                            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                              {check.detail}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ul>
                    <p className="text-[11px] leading-relaxed text-muted-foreground">
                      Evaluated against the campaign&apos;s configured rules. Duplicate matches are
                      advisory and never change this assessment automatically.
                    </p>
                  </div>
                )}

                {(verificationCase || eligibilityAssessment) && (
                  <div className="space-y-2 border-t border-border pt-4">
                    <p className="text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                      Verification &amp; assessment workflow
                    </p>
                    {verificationCase && (
                      <Link
                        href={`/verification/${verificationCase.id}`}
                        className="flex items-center justify-between gap-2 rounded-lg border border-border px-3.5 py-2.5 transition-colors hover:border-primary/30 hover:bg-muted/40"
                      >
                        <span className="min-w-0">
                          <span className="block text-[11px] text-muted-foreground">Field verification case</span>
                          <span className="font-mono text-xs font-medium text-primary">
                            {verificationCase.code}
                          </span>
                        </span>
                        <StatusBadge
                          label={VERIFICATION_CASE_STATUS_META[verificationCase.status].label}
                          tone={VERIFICATION_CASE_STATUS_META[verificationCase.status].tone}
                          withDot={false}
                        />
                      </Link>
                    )}
                    {eligibilityAssessment && (
                      <Link
                        href={`/eligibility/${eligibilityAssessment.id}`}
                        className="flex items-center justify-between gap-2 rounded-lg border border-border px-3.5 py-2.5 transition-colors hover:border-primary/30 hover:bg-muted/40"
                      >
                        <span className="min-w-0">
                          <span className="block text-[11px] text-muted-foreground">
                            Eligibility assessment{eligibilityAssessment.overrides.length > 0 ? ' · overridden' : ''}
                          </span>
                          <span className="font-mono text-xs font-medium text-primary">
                            {eligibilityAssessment.code}
                          </span>
                        </span>
                        <StatusBadge
                          label={ELIGIBILITY_RESULT_META[eligibilityAssessment.result].label}
                          tone={ELIGIBILITY_RESULT_META[eligibilityAssessment.result].tone}
                          withDot={false}
                        />
                      </Link>
                    )}
                  </div>
                )}
              </div>
            </SectionPanel>
          </div>
        </TabsContent>

        <TabsContent value="documents" className="pt-1">
          <SectionPanel
            title="Supporting documents"
            description="Identity papers, photographs and disaster evidence supporting this application."
            bodyClassName={documents.length === 0 ? 'px-5 py-4' : 'px-5 py-4'}
            action={
              <div className="flex flex-wrap items-center justify-end gap-2">
                <Link
                  href="/documents"
                  className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
                >
                  <FolderOpen aria-hidden="true" />
                  Document register
                </Link>
                {canManageDocuments && (
                  <Button size="sm" onClick={() => setUploadOpen(true)}>
                    <Plus aria-hidden="true" />
                    Attach document
                  </Button>
                )}
              </div>
            }
          >
            {documents.length === 0 ? (
              <EmptyState
                icon={FolderOpen}
                title="No supporting documents attached"
                description="Attach the national ID or birth registration certificate and a passport photograph before submitting this application."
                action={
                  canManageDocuments ? (
                    <Button size="sm" onClick={() => setUploadOpen(true)}>
                      <Plus aria-hidden="true" />
                      Attach document
                    </Button>
                  ) : undefined
                }
                compact
              />
            ) : (
              <div className="space-y-4">
                {registerDocuments.length > 0 && (
                  <p className="rounded-lg border border-border bg-muted/40 px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
                    {registerDocuments.length} document{registerDocuments.length === 1 ? '' : 's'}{' '}
                    shown here {registerDocuments.length === 1 ? 'is' : 'are'} shared from the
                    household document register rather than attached directly to this application.
                  </p>
                )}
                {pendingDocuments > 0 && (
                  <p className="text-xs text-muted-foreground">
                    {verifiedDocuments} document{verifiedDocuments === 1 ? '' : 's'} verified ·{' '}
                    {pendingDocuments} awaiting verification.
                  </p>
                )}
                <DocumentGallery
                  documents={documents}
                  photographUrl={beneficiary?.photographUrl ?? application.personal.photographUrl}
                  onSelect={setSelectedDocument}
                />
              </div>
            )}
          </SectionPanel>
        </TabsContent>

        <TabsContent value="duplicates" className="pt-1">
          <DuplicateSummaryPanel
            summary={duplicate}
            canReview={canReviewDuplicates}
            onReview={handleReviewDuplicate}
          />
        </TabsContent>

        <TabsContent value="activity" className="pt-1">
          <SectionPanel
            title="Activity timeline"
            description="Status changes, documents, verification and manual duplicate reviews for this application."
            action={<SectionPanelLink href="/audit-logs">Audit logs</SectionPanelLink>}
          >
            <ActivityTimeline
              items={timelineItems}
              emptyLabel="No activity has been recorded for this application yet."
            />
          </SectionPanel>
        </TabsContent>
      </Tabs>

      {canManageDocuments && (
        <DocumentUploadDialog
          open={uploadOpen}
          onOpenChange={setUploadOpen}
          defaultBeneficiaryId={application.beneficiaryId}
          defaultBeneficiaryLabel={
            beneficiary ? `${beneficiary.code} — ${beneficiary.fullName}` : undefined
          }
          defaultApplicationId={application.id}
          defaultApplicationLabel={`${application.code} · ${statusMeta.label}`}
          lockBeneficiary
          lockApplication
          onUploaded={refreshAll}
        />
      )}

      <DocumentDrawer
        open={Boolean(selectedDocument)}
        onOpenChange={(open) => {
          if (!open) setSelectedDocument(null)
        }}
        document={selectedDocument}
        beneficiary={
          beneficiary
            ? {
                id: beneficiary.id,
                fullName: beneficiary.fullName,
                code: beneficiary.code,
                photographUrl: beneficiary.photographUrl,
              }
            : {
                fullName: application.personal.fullName,
                code: application.code,
                photographUrl: application.personal.photographUrl,
              }
        }
        applicationCode={
          selectedDocument?.applicationId === application.id ? application.code : null
        }
        campaignTitle={
          selectedDocument?.applicationId === application.id
            ? (campaign?.title ?? null)
            : null
        }
        onUpdated={async (updated) => {
          setSelectedDocument(updated)
          await refreshAll()
        }}
        onRemoved={async () => {
          setSelectedDocument(null)
          await refreshAll()
        }}
      />

      <ApplicationStatusDialog
        open={Boolean(statusTarget)}
        onOpenChange={(open) => {
          if (!open) setStatusTarget(null)
        }}
        application={application}
        target={statusTarget}
        pendingDuplicateReviews={duplicate.pendingReviews}
        onUpdated={async () => {
          setStatusTarget(null)
          await refreshAll()
        }}
      />

      <ConfirmDialog
        open={submitOpen}
        onOpenChange={setSubmitOpen}
        title="Submit this application?"
        description={`${application.code} will be locked for editing and enter the review queue. Potential duplicate matches stay advisory and are reviewed manually — nothing is rejected automatically.`}
        confirmLabel="Submit application"
        loading={submitting}
        onConfirm={handleSubmitApplication}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete draft application?"
        description={`${application.code} for ${application.personal.fullName} and its attached draft documents will be removed. Submitted applications can never be deleted.`}
        confirmLabel="Delete draft"
        destructive
        loading={deleting}
        onConfirm={handleDeleteDraft}
      />
    </div>
  )
}
