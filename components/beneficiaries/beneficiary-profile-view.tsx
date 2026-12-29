'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  Ban,
  Clock,
  CircleCheck,
  Eye,
  FilePlus2,
  FileText,
  FolderOpen,
  MoreHorizontal,
  Pencil,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import {
  AddressDetails,
  BeneficiaryAvatar,
  DisasterImpactDetails,
  HouseholdDetails,
  PersonalDetails,
} from '@/components/beneficiaries/beneficiary-summary'
import { DocumentDrawer } from '@/components/documents/document-drawer'
import { DocumentPreview } from '@/components/documents/document-preview'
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
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { useIntakeRefresh } from '@/hooks/use-intake-refresh'
import { useServiceQuery } from '@/hooks/use-service-query'
import {
  APPLICATION_STATUS_META,
  BENEFICIARY_STATUS_META,
  DAMAGE_CATEGORY_META,
  DISASTER_TYPE_LABELS,
  DOCUMENT_CATEGORY_LABELS,
  DOCUMENT_STATUS_META,
  ELIGIBILITY_STATUS_META,
  HOUSING_CONDITION_LABELS,
  RISK_LEVEL_META,
} from '@/lib/constants/labels'
import { hasPermission } from '@/lib/constants/permissions'
import { beneficiaryService, getErrorMessage, userService } from '@/lib/services'
import type {
  BeneficiaryDocument,
  BeneficiaryProfileData,
  BeneficiaryStatus,
  User,
} from '@/lib/types'
import { calculateAge, formatBdt, formatDate, formatDateTime, formatNumber } from '@/lib/utils/format'
import { formatBytes } from '@/lib/utils/intake'
import { cn } from '@/lib/utils'

const STATUS_TRANSITIONS: Record<BeneficiaryStatus, BeneficiaryStatus[]> = {
  PENDING: ['VERIFIED', 'SUSPENDED', 'REJECTED'],
  VERIFIED: ['SUSPENDED'],
  SUSPENDED: ['VERIFIED', 'REJECTED'],
  REJECTED: ['PENDING'],
}

const TRANSITION_ICONS: Record<BeneficiaryStatus, typeof CircleCheck> = {
  PENDING: Clock,
  VERIFIED: CircleCheck,
  SUSPENDED: Ban,
  REJECTED: XCircle,
}

function transitionLabel(from: BeneficiaryStatus, to: BeneficiaryStatus): string {
  if (to === 'VERIFIED') return from === 'SUSPENDED' ? 'Reinstate as verified' : 'Verify household'
  if (to === 'SUSPENDED') return 'Suspend record'
  if (to === 'REJECTED') return 'Reject record'
  return 'Reopen for verification'
}

const ACTIVITY_ICONS: Partial<Record<BeneficiaryProfileData['activity'][number]['kind'], typeof UserPlus>> = {
  registered: UserPlus,
  verified: ShieldCheck,
  updated: Pencil,
  application: FileText,
  document: FolderOpen,
  duplicate: ShieldAlert,
}

function ProfileSummaryCard({ data }: { data: BeneficiaryProfileData }) {
  const { beneficiary, eligibility } = data
  const eligibilityMeta = ELIGIBILITY_STATUS_META[eligibility.status]
  return (
    <section
      aria-label="Profile summary"
      className="flex flex-col gap-5 rounded-xl border border-border bg-card p-5 lg:flex-row lg:items-start"
    >
      <div className="flex min-w-0 flex-1 items-start gap-4">
        <BeneficiaryAvatar
          name={beneficiary.fullName}
          photoUrl={beneficiary.photographUrl}
          className="size-20 rounded-2xl"
          textClassName="text-xl"
        />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h2 className="text-base font-semibold text-foreground">{beneficiary.fullName}</h2>
            <span className="font-mono text-xs text-muted-foreground">{beneficiary.code}</span>
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {beneficiary.occupation} · {beneficiary.location.village}, {beneficiary.location.upazila}.{' '}
            {HOUSING_CONDITION_LABELS[beneficiary.housingCondition]}.
          </p>
          <dl className="grid grid-cols-1 gap-x-5 gap-y-2 text-xs sm:grid-cols-2 xl:grid-cols-3">
            <div>
              <dt className="text-muted-foreground">National ID</dt>
              <dd className="mt-0.5 font-mono text-[13px] text-foreground">{beneficiary.nid}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Birth registration no.</dt>
              <dd className="mt-0.5 font-mono text-[13px] text-foreground">
                {beneficiary.birthRegistrationNumber}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Mobile</dt>
              <dd className="mt-0.5 font-mono text-[13px] text-foreground">{beneficiary.phone}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Date of birth</dt>
              <dd className="mt-0.5 text-[13px] text-foreground tabular-nums">
                {formatDate(beneficiary.dateOfBirth)} · {calculateAge(beneficiary.dateOfBirth)} yrs
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Disaster</dt>
              <dd className="mt-0.5 text-[13px] text-foreground">
                {DISASTER_TYPE_LABELS[beneficiary.disasterType]}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Damage category</dt>
              <dd className="mt-0.5">
                <StatusBadge
                  label={DAMAGE_CATEGORY_META[beneficiary.damageCategory].label}
                  tone={DAMAGE_CATEGORY_META[beneficiary.damageCategory].tone}
                  withDot={false}
                />
              </dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="w-full shrink-0 rounded-lg border border-border bg-muted/40 p-3.5 lg:w-80">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
            Eligibility assessment
          </p>
          <StatusBadge label={eligibilityMeta.label} tone={eligibilityMeta.tone} />
        </div>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground text-pretty">
          {eligibility.summary}
        </p>
        <p className="mt-2 text-[11px] text-muted-foreground">
          Derived from verification status, declared income, applications and fraud alerts.
        </p>
      </div>
    </section>
  )
}

interface BeneficiaryProfileViewProps {
  beneficiaryId: string
}

export function BeneficiaryProfileView({ beneficiaryId }: BeneficiaryProfileViewProps) {
  const { actor, user } = useAuth()
  const router = useRouter()
  const refreshIntake = useIntakeRefresh()

  const [selectedDocument, setSelectedDocument] = useState<BeneficiaryDocument | null>(null)
  const [uploadOpen, setUploadOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [statusNote, setStatusNote] = useState('')
  const [pendingStatus, setPendingStatus] = useState<BeneficiaryStatus | null>(null)

  const {
    data,
    error,
    isLoading,
    mutate,
  } = useServiceQuery<BeneficiaryProfileData>(
    actor ? ['beneficiary-profile', actor.id, beneficiaryId] : null,
    () => beneficiaryService.getProfile(beneficiaryId, actor!),
  )

  const { data: staff = [] } = useServiceQuery<User[]>(
    actor ? ['staff', actor.id] : null,
    () => userService.listStaff(actor!),
  )

  useEffect(() => {
    setStatusNote('')
    setPendingStatus(null)
  }, [beneficiaryId])

  const canManage = Boolean(user && hasPermission(user.role, 'beneficiaries.manage'))
  const canVerify = Boolean(user && hasPermission(user.role, 'beneficiaries.verify'))
  const canDelete = Boolean(user && hasPermission(user.role, 'beneficiaries.delete'))
  const canCreateApplication = Boolean(user && hasPermission(user.role, 'applications.manage'))
  const canManageDocuments = Boolean(user && hasPermission(user.role, 'documents.manage'))

  if (isLoading) {
    return (
      <div className="space-y-6">
        <IntakeSubnav />
        <PageHeader icon={Users} title="Beneficiary profile" description="Loading household profile…" />
        <div className="rounded-xl border border-border bg-card p-4">
          <LoadingSkeleton variant="page" label="Loading beneficiary profile" />
        </div>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="space-y-6">
        <IntakeSubnav />
        <PageHeader icon={Users} title="Beneficiary profile" />
        <div className="rounded-xl border border-border bg-card p-4">
          {error ? (
            <ErrorState error={error} onRetry={() => mutate()} />
          ) : (
            <p className="text-sm text-muted-foreground">Beneficiary not found.</p>
          )}
        </div>
        <Link
          href="/beneficiaries"
          className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
        >
          <ArrowLeft aria-hidden="true" />
          Back to registry
        </Link>
      </div>
    )
  }

  const { beneficiary, applications, documents, activity, eligibility, stats } = data
  const statusMeta = BENEFICIARY_STATUS_META[beneficiary.status]
  const riskMeta = RISK_LEVEL_META[beneficiary.riskLevel]
  const eligibilityMeta = ELIGIBILITY_STATUS_META[eligibility.status]
  const verifiedByName = beneficiary.verifiedBy
    ? (staff.find((member) => member.id === beneficiary.verifiedBy)?.name ?? 'Field officer')
    : null
  const transitions = STATUS_TRANSITIONS[beneficiary.status]

  const timelineItems: ActivityTimelineItem[] = activity.map((entry) => ({
    id: entry.id,
    title: entry.title,
    description: entry.description ?? undefined,
    timestamp: entry.timestamp,
    actor: entry.actorName ?? undefined,
    icon: ACTIVITY_ICONS[entry.kind],
    tone: entry.tone,
  }))

  async function handleStatusChange(nextStatus: BeneficiaryStatus) {
    if (!actor) return
    setPendingStatus(nextStatus)
    try {
      const updated = await beneficiaryService.changeStatus(
        beneficiary.id,
        nextStatus,
        statusNote.trim() || undefined,
        actor,
      )
      toast.success('Verification status updated', {
        description: `${updated.fullName} is now ${BENEFICIARY_STATUS_META[nextStatus].label.toLowerCase()}.`,
      })
      setStatusNote('')
      await refreshIntake()
      await mutate()
    } catch (statusError) {
      toast.error('Could not update status', { description: getErrorMessage(statusError) })
    } finally {
      setPendingStatus(null)
    }
  }

  async function handleDelete() {
    if (!actor) return
    setDeleting(true)
    try {
      await beneficiaryService.remove(beneficiary.id, actor)
      toast.success('Beneficiary record deleted', {
        description: `${beneficiary.fullName} (${beneficiary.code}) was removed from the registry.`,
      })
      setDeleteOpen(false)
      await refreshIntake()
      router.push('/beneficiaries')
    } catch (deleteError) {
      toast.error('Could not delete beneficiary', { description: getErrorMessage(deleteError) })
    } finally {
      setDeleting(false)
    }
  }

  async function handleDocumentChanged() {
    await refreshIntake()
    await mutate()
  }

  return (
    <div className="space-y-6">
      <IntakeSubnav />

      <div>
        <Link
          href="/beneficiaries"
          className="inline-flex items-center gap-1.5 rounded-sm text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Back to registry
        </Link>
      </div>

      <PageHeader
        icon={Users}
        title={beneficiary.fullName}
        description={`${beneficiary.code} · ${beneficiary.occupation} · ${beneficiary.location.upazila}, ${beneficiary.location.district}.`}
        meta={
          <>
            <StatusBadge label={statusMeta.label} tone={statusMeta.tone} />
            <StatusBadge label={riskMeta.label} tone={riskMeta.tone} />
            <StatusBadge label={eligibilityMeta.label} tone={eligibilityMeta.tone} withDot={false} />
            <StatusBadge
              label={DISASTER_TYPE_LABELS[beneficiary.disasterType]}
              tone="info"
              withDot={false}
            />
          </>
        }
        actions={
          <>
            {canManage && (
              <Link
                href={`/beneficiaries/${beneficiary.id}/edit`}
                className={cn(buttonVariants({ variant: 'outline' }))}
              >
                <Pencil aria-hidden="true" />
                Edit profile
              </Link>
            )}
            {canCreateApplication && (
              <Link
                href={`/applications/new?beneficiary=${beneficiary.id}`}
                className={cn(buttonVariants())}
              >
                <FilePlus2 aria-hidden="true" />
                New application
              </Link>
            )}
            {canDelete && (
              <DropdownMenu>
                <DropdownMenuTrigger
                  aria-label={`More actions for ${beneficiary.fullName}`}
                  className="inline-flex size-9 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <MoreHorizontal className="size-4" aria-hidden="true" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuItem
                    variant="destructive"
                    className="gap-2"
                    onClick={() => setDeleteOpen(true)}
                  >
                    <Trash2 aria-hidden="true" />
                    Delete record
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </>
        }
      />

      <ProfileSummaryCard data={data} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Household size"
          value={formatNumber(beneficiary.householdSize)}
          icon={Users}
          hint={`${beneficiary.childrenCount} children · ${beneficiary.elderlyCount} elderly · ${beneficiary.disabilityCount} with disabilities`}
        />
        <StatCard
          label="Monthly income"
          value={formatBdt(beneficiary.monthlyIncomeBdt)}
          icon={Wallet}
          tone="navy"
          hint={HOUSING_CONDITION_LABELS[beneficiary.housingCondition]}
        />
        <StatCard
          label="Applications"
          value={formatNumber(stats.applicationCount)}
          icon={FileText}
          tone="info"
          hint={`${stats.openApplicationCount} open · ${stats.eligibleApplicationCount} eligible`}
        />
        <StatCard
          label="Documents"
          value={formatNumber(stats.documentCount)}
          icon={FolderOpen}
          tone="success"
          hint={`${stats.verifiedDocumentCount} verified · ${stats.pendingDocumentCount} pending review`}
        />
      </div>

      <Tabs defaultValue="overview" className="gap-4">
        <TabsList
          variant="line"
          className="w-full justify-start overflow-x-auto border-b border-border pb-0"
        >
          <TabsTrigger value="overview" className="flex-none gap-1.5 px-2 text-xs sm:px-2.5 sm:text-sm">
            <Users className="hidden size-3.5 xl:block" aria-hidden="true" />
            Overview
          </TabsTrigger>
          <TabsTrigger value="applications" className="flex-none gap-1.5 px-2 text-xs sm:px-2.5 sm:text-sm">
            <FileText className="hidden size-3.5 xl:block" aria-hidden="true" />
            Applications
            {applications.length > 0 && (
              <span className="rounded-full bg-muted px-1.5 text-[11px] tabular-nums text-muted-foreground">
                {applications.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="documents" className="flex-none gap-1.5 px-2 text-xs sm:px-2.5 sm:text-sm">
            <FolderOpen className="hidden size-3.5 xl:block" aria-hidden="true" />
            Documents
            {documents.length > 0 && (
              <span className="rounded-full bg-muted px-1.5 text-[11px] tabular-nums text-muted-foreground">
                {documents.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="activity" className="flex-none gap-1.5 px-2 text-xs sm:px-2.5 sm:text-sm">
            <Clock className="hidden size-3.5 xl:block" aria-hidden="true" />
            Activity
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4 pt-1">
          <div className="grid gap-4 lg:grid-cols-2">
            <SectionPanel
              title="Personal information"
              description="Identity details recorded for the household head."
            >
              <PersonalDetails
                personal={{
                  fullName: beneficiary.fullName,
                  fatherName: beneficiary.fatherName,
                  motherName: beneficiary.motherName,
                  dateOfBirth: beneficiary.dateOfBirth,
                  gender: beneficiary.gender,
                  phone: beneficiary.phone,
                  nid: beneficiary.nid,
                  birthRegistrationNumber: beneficiary.birthRegistrationNumber,
                  photographUrl: beneficiary.photographUrl,
                }}
              />
            </SectionPanel>

            <SectionPanel
              title="Household information"
              description="Composition, livelihood and housing condition."
            >
              <HouseholdDetails
                household={{
                  householdSize: beneficiary.householdSize,
                  childrenCount: beneficiary.childrenCount,
                  elderlyCount: beneficiary.elderlyCount,
                  disabilityCount: beneficiary.disabilityCount,
                  occupation: beneficiary.occupation,
                  monthlyIncomeBdt: beneficiary.monthlyIncomeBdt,
                  housingCondition: beneficiary.housingCondition,
                }}
              />
            </SectionPanel>

            <SectionPanel
              title="Registered address"
              description="Administrative location and detailed address."
            >
              <AddressDetails
                address={{ ...beneficiary.location, detailedAddress: beneficiary.detailedAddress }}
              />
            </SectionPanel>

            <SectionPanel
              title="Disaster impact"
              description="Damage reported by the household for this disaster cycle."
            >
              <DisasterImpactDetails
                disaster={{
                  disasterType: beneficiary.disasterType,
                  damageCategory: beneficiary.damageCategory,
                  houseDamage: beneficiary.houseDamage,
                  livelihoodDamage: beneficiary.livelihoodDamage,
                  displacementStatus: beneficiary.displacementStatus,
                  description: beneficiary.disasterDescription,
                }}
              />
            </SectionPanel>
          </div>

          <SectionPanel
            title="Verification record"
            description="Household verification status, field notes and status actions."
          >
            <div className="grid gap-5 lg:grid-cols-[1fr_1.2fr]">
              <div className="space-y-3">
                <dl className="grid grid-cols-2 gap-x-4 gap-y-3.5">
                  <div className="space-y-0.5">
                    <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                      Registered
                    </dt>
                    <dd className="text-sm text-foreground">{formatDateTime(beneficiary.registeredAt)}</dd>
                  </div>
                  <div className="space-y-0.5">
                    <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                      Verified
                    </dt>
                    <dd className="text-sm text-foreground">
                      {beneficiary.verifiedAt ? formatDateTime(beneficiary.verifiedAt) : 'Not yet'}
                    </dd>
                  </div>
                  <div className="space-y-0.5">
                    <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                      Verified by
                    </dt>
                    <dd className="text-sm text-foreground">{verifiedByName ?? '—'}</dd>
                  </div>
                  <div className="space-y-0.5">
                    <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                      Risk level
                    </dt>
                    <dd>
                      <StatusBadge label={riskMeta.label} tone={riskMeta.tone} />
                    </dd>
                  </div>
                </dl>
                <div className="space-y-1">
                  <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                    Field notes
                  </p>
                  <p className="text-sm leading-relaxed whitespace-pre-line text-foreground text-pretty">
                    {beneficiary.notes || 'No field notes recorded.'}
                  </p>
                </div>
              </div>

              {canVerify ? (
                <div className="space-y-3 rounded-lg border border-border bg-muted/30 p-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="profile-status-note">Verification note (optional)</Label>
                    <Textarea
                      id="profile-status-note"
                      rows={2}
                      value={statusNote}
                      onChange={(event) => setStatusNote(event.target.value)}
                      placeholder="e.g. Field visit confirmed household composition and income."
                      disabled={pendingStatus !== null}
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {transitions.map((status) => {
                      const Icon = TRANSITION_ICONS[status]
                      const pending = pendingStatus === status
                      return (
                        <Button
                          key={status}
                          variant={status === 'REJECTED' || status === 'SUSPENDED' ? 'outline' : 'default'}
                          size="sm"
                          disabled={pendingStatus !== null}
                          onClick={() => void handleStatusChange(status)}
                        >
                          {pending ? (
                            <Clock className="animate-spin" aria-hidden="true" />
                          ) : (
                            <Icon aria-hidden="true" />
                          )}
                          {transitionLabel(beneficiary.status, status)}
                        </Button>
                      )
                    })}
                  </div>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Status changes are recorded in the audit trail and notify the beneficiary portal
                    when the household has a login.
                  </p>
                </div>
              ) : (
                <div className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/30 p-4 text-xs leading-relaxed text-muted-foreground">
                  <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                  <span>
                    Household verification actions are available to field officers assigned to this
                    household and to administrators.
                  </span>
                </div>
              )}
            </div>
          </SectionPanel>
        </TabsContent>

        <TabsContent value="applications" className="pt-1">
          <SectionPanel
            title="Relief applications"
            description="Every application submitted for this household, with decision status and duplicate-check risk."
            bodyClassName={applications.length === 0 ? 'px-5 py-4' : 'px-0 pt-4 pb-0'}
            action={
              canCreateApplication ? (
                <Link
                  href={`/applications/new?beneficiary=${beneficiary.id}`}
                  className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
                >
                  <Plus aria-hidden="true" />
                  New application
                </Link>
              ) : undefined
            }
          >
            {applications.length === 0 ? (
              <EmptyState
                icon={FileText}
                title="No applications yet"
                description="Start a relief application for this household to have it reviewed for eligibility."
                action={
                  canCreateApplication ? (
                    <Link
                      href={`/applications/new?beneficiary=${beneficiary.id}`}
                      className={cn(buttonVariants({ size: 'sm' }))}
                    >
                      <FilePlus2 aria-hidden="true" />
                      New application
                    </Link>
                  ) : undefined
                }
                compact
              />
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="min-w-[140px] pl-5">Application</TableHead>
                      <TableHead className="min-w-[200px]">Campaign</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Duplicate check</TableHead>
                      <TableHead className="min-w-[110px]">Last updated</TableHead>
                      <TableHead className="w-24 pr-5 text-right">
                        <span className="sr-only">Open</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {applications.map((entry) => {
                      const application = entry.application
                      const statusBadge = APPLICATION_STATUS_META[application.status]
                      const riskTone =
                        entry.duplicateRisk === 'HIGH'
                          ? 'danger'
                          : entry.duplicateRisk === 'MEDIUM'
                            ? 'warning'
                            : entry.duplicateRisk === 'LOW'
                              ? 'info'
                              : 'neutral'
                      return (
                        <TableRow key={application.id}>
                          <TableCell className="align-top whitespace-nowrap pl-5">
                            <Link
                              href={`/applications/${application.id}`}
                              className="font-mono text-xs font-medium text-primary hover:underline"
                            >
                              {application.code}
                            </Link>
                            <p className="mt-1 text-[11px] text-muted-foreground">
                              {application.status === 'DRAFT'
                                ? `Draft · ${formatDate(application.updatedAt)}`
                                : `Submitted ${formatDate(application.submittedAt)}`}
                            </p>
                          </TableCell>
                          <TableCell className="align-top whitespace-normal">
                            <p className="text-sm text-foreground">{entry.campaignTitle}</p>
                            <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                              {entry.campaignCode}
                            </p>
                          </TableCell>
                          <TableCell className="align-top">
                            <StatusBadge label={statusBadge.label} tone={statusBadge.tone} />
                          </TableCell>
                          <TableCell className="align-top">
                            {entry.duplicateRisk === 'NONE' ? (
                              <span className="text-xs text-muted-foreground">No matches</span>
                            ) : (
                              <StatusBadge
                                label={`${entry.duplicateRisk === 'HIGH' ? 'High' : entry.duplicateRisk === 'MEDIUM' ? 'Medium' : 'Low'} risk`}
                                tone={riskTone}
                              />
                            )}
                          </TableCell>
                          <TableCell className="align-top text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                            {formatDate(application.updatedAt)}
                          </TableCell>
                          <TableCell className="align-top pr-5 text-right">
                            <Link
                              href={`/applications/${application.id}`}
                              aria-label={`Open application ${application.code}`}
                              className="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                            >
                              <Eye className="size-4" aria-hidden="true" />
                            </Link>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </SectionPanel>
        </TabsContent>

        <TabsContent value="documents" className="pt-1">
          <SectionPanel
            title="Supporting documents"
            description="Identity papers, photographs and disaster evidence attached to this household or its applications."
            bodyClassName="px-5 py-4"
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
                title="No documents attached"
                description="Attach a national ID, birth registration certificate, photograph or damage report to support this household's applications."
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
              <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {documents.map((document) => {
                  const statusBadge = DOCUMENT_STATUS_META[document.status]
                  return (
                    <li
                      key={document.id}
                      className="flex flex-col overflow-hidden rounded-xl border border-border bg-card"
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedDocument(document)}
                        aria-label={`Preview ${DOCUMENT_CATEGORY_LABELS[document.category]} — ${document.fileName}`}
                        className="block text-left focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                      >
                        <DocumentPreview
                          category={document.category}
                          attachmentKey={document.attachmentKey}
                          fileName={document.fileName}
                          mimeType={document.mimeType}
                          source={document.source}
                          photographUrl={beneficiary.photographUrl}
                          className="aspect-[4/3] rounded-none border-0 border-b"
                        />
                      </button>
                      <div className="flex flex-1 flex-col gap-2 p-3.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-foreground">
                              {DOCUMENT_CATEGORY_LABELS[document.category]}
                            </p>
                            <p className="mt-0.5 truncate text-xs text-muted-foreground">
                              {document.fileName}
                            </p>
                          </div>
                          <StatusBadge label={statusBadge.label} tone={statusBadge.tone} />
                        </div>
                        <p className="text-[11px] text-muted-foreground tabular-nums">
                          {document.code} · {formatBytes(document.sizeBytes)} ·{' '}
                          {formatDate(document.uploadedAt)}
                        </p>
                        <div className="mt-auto flex items-center justify-between gap-2 pt-1">
                          <span className="text-[11px] text-muted-foreground">
                            {document.source === 'DEMO' ? 'Safe demo attachment' : 'Uploaded file (metadata only)'}
                          </span>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedDocument(document)}
                          >
                            <Eye aria-hidden="true" />
                            Preview
                          </Button>
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </SectionPanel>
        </TabsContent>

        <TabsContent value="activity" className="pt-1">
          <SectionPanel
            title="Activity timeline"
            description="Registration, verification, applications, documents and manual duplicate reviews for this household."
            action={<SectionPanelLink href="/audit-logs">Audit logs</SectionPanelLink>}
          >
            <ActivityTimeline
              items={timelineItems}
              emptyLabel="No activity has been recorded for this household yet."
            />
          </SectionPanel>
        </TabsContent>
      </Tabs>

      {canManageDocuments && (
        <DocumentUploadDialog
          open={uploadOpen}
          onOpenChange={setUploadOpen}
          defaultBeneficiaryId={beneficiary.id}
          defaultBeneficiaryLabel={`${beneficiary.code} — ${beneficiary.fullName}`}
          lockBeneficiary
          onUploaded={handleDocumentChanged}
        />
      )}

      <DocumentDrawer
        open={Boolean(selectedDocument)}
        onOpenChange={(open) => {
          if (!open) setSelectedDocument(null)
        }}
        document={selectedDocument}
        beneficiary={{
          id: beneficiary.id,
          fullName: beneficiary.fullName,
          code: beneficiary.code,
          photographUrl: beneficiary.photographUrl,
        }}
        applicationCode={
          applications.find(
            (entry) => entry.application.id === selectedDocument?.applicationId,
          )?.application.code ?? null
        }
        campaignTitle={
          applications.find(
            (entry) => entry.application.id === selectedDocument?.applicationId,
          )?.campaignTitle ?? null
        }
        onUpdated={async (updated) => {
          setSelectedDocument(updated)
          await handleDocumentChanged()
        }}
        onRemoved={async () => {
          setSelectedDocument(null)
          await handleDocumentChanged()
        }}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete beneficiary record?"
        description={`${beneficiary.fullName} (${beneficiary.code}) will be removed from the registry. Linked applications and documents remain in the audit trail. This demo action cannot be undone.`}
        confirmLabel="Delete record"
        destructive
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  )
}
