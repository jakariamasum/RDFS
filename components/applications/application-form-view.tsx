'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { ArrowLeft, FilePlus2, Lock, Pencil, ShieldCheck } from 'lucide-react'

import { useAuth } from '@/components/auth/auth-provider'
import { ApplicationWizard } from '@/components/applications/application-wizard'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { IntakeSubnav } from '@/components/shared/intake-subnav'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { PageHeader } from '@/components/shared/page-header'
import { buttonVariants } from '@/components/ui/button'
import { useServiceQuery } from '@/hooks/use-service-query'
import { hasPermission } from '@/lib/constants/permissions'
import {
  applicationService,
  beneficiaryService,
  campaignService,
  getErrorMessage,
} from '@/lib/services'
import type {
  ApplicationEditData,
  Beneficiary,
  Campaign,
  PaginatedResult,
} from '@/lib/types'
import { toDateInputValue } from '@/lib/utils/format'
import {
  addressFromBeneficiary,
  applicationToFormValues,
  disasterFromBeneficiary,
  householdFromBeneficiary,
  personalFromBeneficiary,
} from '@/lib/utils/intake'
import { cn } from '@/lib/utils'
import {
  emptyApplicationFormValues,
  type ApplicationFormValues,
} from '@/lib/validations/application'

interface ApplicationFormViewProps {
  applicationId?: string
}

function buildNewApplicationValues(
  beneficiary: Beneficiary | null,
  campaign: Campaign | null,
  eligibleCampaigns: Campaign[],
): ApplicationFormValues {
  const base = emptyApplicationFormValues()

  if (beneficiary) {
    base.beneficiaryMode = 'existing'
    base.beneficiaryId = beneficiary.id
    base.personal = {
      ...personalFromBeneficiary(beneficiary),
      dateOfBirth: toDateInputValue(beneficiary.dateOfBirth),
    }
    base.household = householdFromBeneficiary(beneficiary)
    base.address = addressFromBeneficiary(beneficiary)
    base.disaster = { campaignId: '', ...disasterFromBeneficiary(beneficiary) }
    const linked = beneficiary.campaignIds
      .map((campaignId) => eligibleCampaigns.find((item) => item.id === campaignId))
      .find((item): item is Campaign => Boolean(item))
    const chosen = campaign ?? linked ?? null
    if (chosen) {
      base.disaster.campaignId = chosen.id
      base.disaster.disasterType = chosen.disasterType
    }
  } else if (campaign) {
    base.disaster.campaignId = campaign.id
    base.disaster.disasterType = campaign.disasterType
  }

  return base
}

export function ApplicationFormView({ applicationId }: ApplicationFormViewProps) {
  const { actor, user } = useAuth()
  const searchParams = useSearchParams()
  const editing = Boolean(applicationId)
  const canManage = Boolean(user && hasPermission(user.role, 'applications.manage'))

  const beneficiariesQuery = useServiceQuery<PaginatedResult<Beneficiary>>(
    actor && canManage ? ['beneficiaries-picker', actor.id] : null,
    () =>
      beneficiaryService.list(
        {
          page: 1,
          pageSize: 200,
          status: 'ALL',
          riskLevel: 'ALL',
          division: 'ALL',
          campaignId: 'ALL',
          disasterType: 'ALL',
          sortBy: 'fullName',
          sortDirection: 'asc',
        },
        actor!,
      ),
  )

  const campaignsQuery = useServiceQuery<Campaign[]>(
    actor && canManage ? ['campaigns-all', actor.id] : null,
    () => campaignService.listAll(actor!),
  )

  const editQuery = useServiceQuery<ApplicationEditData>(
    applicationId && actor && canManage ? ['application-edit', actor.id, applicationId] : null,
    () => applicationService.getEditable(applicationId!, actor!),
  )

  const backHref = editing ? `/applications/${applicationId}` : '/applications'
  const title = editing ? 'Edit draft application' : 'New relief application'

  if (!canManage) {
    return (
      <div className="space-y-6">
        <IntakeSubnav />
        <PageHeader
          icon={FilePlus2}
          title={title}
          description="Submitting and editing applications requires the application management permission."
        />
        <div className="rounded-xl border border-border bg-card">
          <EmptyState
            icon={Lock}
            title="You cannot edit applications"
            description="Only administrators and field officers can create and submit relief applications. You can still review applications available to your role."
            action={
              <Link
                href="/applications"
                className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
              >
                <ArrowLeft aria-hidden="true" />
                Back to applications
              </Link>
            }
          />
        </div>
      </div>
    )
  }

  const loading =
    beneficiariesQuery.isLoading ||
    campaignsQuery.isLoading ||
    (editing && editQuery.isLoading)

  if (loading) {
    return (
      <div className="space-y-6">
        <IntakeSubnav />
        <PageHeader icon={FilePlus2} title={title} description="Loading application form…" />
        <div className="rounded-xl border border-border bg-card p-4">
          <LoadingSkeleton variant="page" label="Loading application form" />
        </div>
      </div>
    )
  }

  const pageError = beneficiariesQuery.error ?? campaignsQuery.error ?? editQuery.error
  if (pageError) {
    const message = getErrorMessage(pageError)
    if (editing && message.toLowerCase().includes('only draft')) {
      return (
        <div className="space-y-6">
          <IntakeSubnav />
          <PageHeader icon={Pencil} title="Edit draft application" />
          <div className="rounded-xl border border-border bg-card">
            <EmptyState
              icon={Lock}
              title="This application is locked for review"
              description="Only draft applications can be edited. Submitted applications preserve their submitted details and are changed only through the review workflow."
              action={
                <Link
                  href={`/applications/${applicationId}`}
                  className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
                >
                  <ArrowLeft aria-hidden="true" />
                  View application
                </Link>
              }
            />
          </div>
        </div>
      )
    }
    return (
      <div className="space-y-6">
        <IntakeSubnav />
        <PageHeader icon={FilePlus2} title={title} />
        <div className="rounded-xl border border-border bg-card p-4">
          <ErrorState
            error={pageError}
            onRetry={() => {
              void beneficiariesQuery.mutate()
              void campaignsQuery.mutate()
              if (editing) void editQuery.mutate()
            }}
          />
        </div>
      </div>
    )
  }

  if (editing && !editQuery.data) {
    return (
      <div className="space-y-6">
        <IntakeSubnav />
        <PageHeader icon={Pencil} title={title} />
        <div className="rounded-xl border border-border bg-card">
          <EmptyState
            icon={FilePlus2}
            title="Draft application not found"
            description="This draft no longer exists or is outside your assignment scope."
            action={
              <Link
                href="/applications"
                className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
              >
                <ArrowLeft aria-hidden="true" />
                Back to applications
              </Link>
            }
          />
        </div>
      </div>
    )
  }

  const beneficiaries = beneficiariesQuery.data?.items ?? []
  const allCampaigns = campaignsQuery.data ?? []
  const eligibleCampaigns = allCampaigns.filter(
    (campaign) => campaign.status === 'ACTIVE' || campaign.status === 'PAUSED',
  )
  if (editing && editQuery.data) {
    const currentCampaign = allCampaigns.find(
      (campaign) => campaign.id === editQuery.data!.application.campaignId,
    )
    if (
      currentCampaign &&
      !eligibleCampaigns.some((campaign) => campaign.id === currentCampaign.id)
    ) {
      eligibleCampaigns.push(currentCampaign)
    }
  }

  let initialValues: ApplicationFormValues
  if (editing && editQuery.data) {
    initialValues = applicationToFormValues(editQuery.data.application, editQuery.data.documents)
  } else {
    const beneficiaryParam = searchParams.get('beneficiary')
    const campaignParam = searchParams.get('campaign')
    const preselectedBeneficiary = beneficiaryParam
      ? (beneficiaries.find((beneficiary) => beneficiary.id === beneficiaryParam) ?? null)
      : null
    const requestedCampaign = campaignParam
      ? (eligibleCampaigns.find((campaign) => campaign.id === campaignParam) ?? null)
      : null
    initialValues = buildNewApplicationValues(
      preselectedBeneficiary,
      requestedCampaign,
      eligibleCampaigns,
    )
  }

  return (
    <div className="space-y-6">
      <IntakeSubnav />

      <PageHeader
        icon={editing ? Pencil : FilePlus2}
        title={title}
        description={
          editing && editQuery.data
            ? `${editQuery.data.application.code} · ${editQuery.data.application.personal.fullName} — update this draft and submit it when ready.`
            : 'Complete personal details, household information, address, disaster impact and supporting documents, then review and submit. Every step can be saved as a draft.'
        }
        actions={
          <Link
            href={backHref}
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
          >
            <ArrowLeft aria-hidden="true" />
            {editing ? 'Back to application' : 'All applications'}
          </Link>
        }
      />

      {user?.role === 'FIELD_OFFICER' && (
        <p className="flex items-start gap-2.5 rounded-lg border border-primary/20 bg-accent/40 px-3.5 py-2.5 text-xs leading-relaxed text-accent-foreground">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            The campaign list is limited to campaigns assigned to you. Applications you submit for
            those campaigns move to the review queue where authorised reviewers record decisions.
          </span>
        </p>
      )}

      <ApplicationWizard
        key={applicationId ?? 'new-application'}
        application={editing && editQuery.data ? editQuery.data.application : null}
        initialValues={initialValues}
        beneficiaries={beneficiaries}
        campaigns={eligibleCampaigns}
      />
    </div>
  )
}
