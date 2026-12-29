'use client'

import { CircleCheck, Loader2, Pencil, ShieldCheck, XCircle } from 'lucide-react'
import { useFormContext } from 'react-hook-form'

import { DuplicateSummaryPanel } from '@/components/applications/duplicate-summary-panel'
import {
  AddressDetails,
  BeneficiaryAvatar,
  DisasterImpactDetails,
  HouseholdDetails,
  PersonalDetails,
} from '@/components/beneficiaries/beneficiary-summary'
import { DocumentPreview } from '@/components/documents/document-preview'
import { SectionPanel } from '@/components/shared/section-panel'
import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import {
  hasIdentityDocument,
  hasPhotographDocument,
} from '@/lib/constants/applications'
import {
  CAMPAIGN_STATUS_META,
  DOCUMENT_CATEGORY_LABELS,
  DISASTER_TYPE_LABELS,
} from '@/lib/constants/labels'
import { formatLocationShort } from '@/lib/constants/locations'
import type { Campaign, DuplicateSummary } from '@/lib/types'
import { toIsoDate } from '@/lib/utils/format'
import { formatBytes } from '@/lib/utils/intake'
import type { ApplicationFormValues, ApplicationStepKey } from '@/lib/validations/application'

interface WizardStepReviewProps {
  campaigns: Campaign[]
  duplicateSummary: DuplicateSummary | null
  duplicateLoading: boolean
  duplicateError: string | null
  onEditStep: (step: ApplicationStepKey) => void
}

function ReviewSection({
  title,
  description,
  onEdit,
  children,
}: {
  title: string
  description: string
  onEdit: () => void
  children: React.ReactNode
}) {
  return (
    <SectionPanel
      title={title}
      description={description}
      action={
        <Button type="button" variant="ghost" size="sm" onClick={onEdit}>
          <Pencil aria-hidden="true" />
          Edit
        </Button>
      }
    >
      {children}
    </SectionPanel>
  )
}

export function WizardStepReview({
  campaigns,
  duplicateSummary,
  duplicateLoading,
  duplicateError,
  onEditStep,
}: WizardStepReviewProps) {
  const { watch } = useFormContext<ApplicationFormValues>()
  const values = watch()
  const personal = values.personal
  const household = values.household
  const address = values.address
  const disaster = values.disaster
  const documents = values.documents ?? []
  const campaign = campaigns.find((item) => item.id === disaster.campaignId) ?? null

  const dateOfBirthIso = /^\d{4}-\d{2}-\d{2}$/.test(personal.dateOfBirth)
    ? toIsoDate(personal.dateOfBirth)
    : new Date().toISOString()
  const categories = documents.map((document) => document.category)
  const identityOk = hasIdentityDocument(categories)
  const photographOk = hasPhotographDocument(categories)
  const documentsReady = identityOk && photographOk

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2.5 rounded-lg border border-border bg-card px-3.5 py-3">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
        <p className="text-xs leading-relaxed text-muted-foreground text-pretty">
          Review every section before submitting. Use <span className="font-medium text-foreground">Edit</span>{' '}
          on any section to change it. Submission locks the application for editing and starts the
          review workflow. Potential duplicate matches never reject an application automatically.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ReviewSection
          title="Personal details"
          description="Applicant identity snapshot for this application."
          onEdit={() => onEditStep('personal')}
        >
          <div className="mb-4 flex items-center gap-3 rounded-lg border border-border bg-muted/30 px-3 py-2.5">
            <BeneficiaryAvatar
              name={personal.fullName || 'Applicant'}
              photoUrl={personal.photographUrl}
              className="size-12"
            />
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground">
                {personal.fullName || 'Full name not entered'}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {values.beneficiaryMode === 'existing'
                  ? 'Prefilled from an existing beneficiary profile'
                  : 'New applicant — a beneficiary profile will be created on save'}
              </p>
            </div>
          </div>
          <PersonalDetails
            personal={{
              fullName: personal.fullName,
              fatherName: personal.fatherName,
              motherName: personal.motherName,
              dateOfBirth: dateOfBirthIso,
              gender: personal.gender,
              phone: personal.phone,
              nid: personal.nid,
              birthRegistrationNumber: personal.birthRegistrationNumber,
              photographUrl: personal.photographUrl ?? null,
            }}
          />
        </ReviewSection>

        <ReviewSection
          title="Household details"
          description="Household composition, income and housing condition."
          onEdit={() => onEditStep('household')}
        >
          <HouseholdDetails household={household} />
        </ReviewSection>

        <ReviewSection
          title="Address"
          description="Administrative location and detailed address."
          onEdit={() => onEditStep('address')}
        >
          <AddressDetails address={address} />
        </ReviewSection>

        <ReviewSection
          title="Disaster impact"
          description="Campaign, disaster type and household account of the impact."
          onEdit={() => onEditStep('disaster')}
        >
          <DisasterImpactDetails
            disaster={{
              disasterType: disaster.disasterType,
              damageCategory: disaster.damageCategory,
              houseDamage: disaster.houseDamage,
              livelihoodDamage: disaster.livelihoodDamage,
              displacementStatus: disaster.displacementStatus,
              description: disaster.description,
            }}
          />
          <div className="mt-4 rounded-lg border border-border bg-muted/30 px-3.5 py-3">
            <p className="text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
              Applying for
            </p>
            {campaign ? (
              <>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <p className="text-sm font-medium text-foreground">{campaign.title}</p>
                  <StatusBadge
                    label={CAMPAIGN_STATUS_META[campaign.status].label}
                    tone={CAMPAIGN_STATUS_META[campaign.status].tone}
                    withDot={false}
                  />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {campaign.code} · {DISASTER_TYPE_LABELS[campaign.disasterType]} ·{' '}
                  {formatLocationShort(campaign.location)}
                </p>
              </>
            ) : (
              <p className="mt-1.5 text-sm text-muted-foreground">
                No campaign selected yet — edit the disaster impact step to choose one.
              </p>
            )}
          </div>
        </ReviewSection>
      </div>

      <ReviewSection
        title="Supporting documents"
        description="Documents that will be attached to this application."
        onEdit={() => onEditStep('documents')}
      >
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <span
              className={
                identityOk
                  ? 'inline-flex items-center gap-1.5 rounded-full border border-success/25 bg-success/10 px-2.5 py-1 text-xs font-medium text-success'
                  : 'inline-flex items-center gap-1.5 rounded-full border border-destructive/25 bg-destructive/10 px-2.5 py-1 text-xs font-medium text-destructive'
              }
            >
              {identityOk ? (
                <CircleCheck className="size-3.5" aria-hidden="true" />
              ) : (
                <XCircle className="size-3.5" aria-hidden="true" />
              )}
              {identityOk ? 'Identity document attached' : 'Identity document missing'}
            </span>
            <span
              className={
                photographOk
                  ? 'inline-flex items-center gap-1.5 rounded-full border border-success/25 bg-success/10 px-2.5 py-1 text-xs font-medium text-success'
                  : 'inline-flex items-center gap-1.5 rounded-full border border-destructive/25 bg-destructive/10 px-2.5 py-1 text-xs font-medium text-destructive'
              }
            >
              {photographOk ? (
                <CircleCheck className="size-3.5" aria-hidden="true" />
              ) : (
                <XCircle className="size-3.5" aria-hidden="true" />
              )}
              {photographOk ? 'Passport photograph attached' : 'Passport photograph missing'}
            </span>
          </div>

          {documents.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border px-3 py-4 text-center text-xs text-muted-foreground">
              No documents attached. Submission requires an identity document and a photograph.
            </p>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2">
              {documents.map((document) => (
                <li
                  key={document.tempId}
                  className="flex items-center gap-3 rounded-lg border border-border bg-card px-3 py-2"
                >
                  <div className="w-12 shrink-0 overflow-hidden rounded-md border border-border">
                    <DocumentPreview
                      category={document.category}
                      attachmentKey={document.attachmentKey}
                      fileName={document.fileName}
                      mimeType={document.mimeType}
                      source={document.source}
                      photographUrl={personal.photographUrl}
                      compact
                      className="aspect-[4/3] rounded-none border-0"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-foreground">
                      {DOCUMENT_CATEGORY_LABELS[document.category]}
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {document.fileName} · {formatBytes(document.sizeBytes)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {!documentsReady && (
            <p className="rounded-lg border border-warning/40 bg-warning/15 px-3 py-2 text-xs leading-relaxed text-warning-foreground dark:text-warning">
              You can still save this application as a draft. Attach{' '}
              {!identityOk && !photographOk
                ? 'an identity document and a passport photograph'
                : !identityOk
                  ? 'an identity document'
                  : 'a passport photograph'}{' '}
              before submitting.
            </p>
          )}
        </div>
      </ReviewSection>

      <section className="space-y-2">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Duplicate check preview</h2>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            Simulated detection runs against the household registry and existing applications before
            submission. Results are saved with the application for manual review.
          </p>
        </div>
        {duplicateLoading ? (
          <div className="flex items-center gap-2.5 rounded-xl border border-border bg-card px-4 py-6 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            Running duplicate checks…
          </div>
        ) : duplicateError ? (
          <p
            role="alert"
            className="rounded-xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-xs leading-relaxed text-destructive"
          >
            Duplicate preview could not run: {duplicateError}. You can still continue — matches are
            evaluated again when the application is saved.
          </p>
        ) : duplicateSummary ? (
          <DuplicateSummaryPanel summary={duplicateSummary} canReview={false} />
        ) : null}
      </section>
    </div>
  )
}
