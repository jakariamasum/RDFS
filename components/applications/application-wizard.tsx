'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'next/navigation'
import { ArrowLeft, ArrowRight, Check, Loader2, Save, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { FormProvider, useForm, type FieldPath } from 'react-hook-form'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import { WizardStepAddress } from '@/components/applications/wizard-step-address'
import { WizardStepDisaster } from '@/components/applications/wizard-step-disaster'
import { WizardStepDocuments } from '@/components/applications/wizard-step-documents'
import { WizardStepHousehold } from '@/components/applications/wizard-step-household'
import { WizardStepPersonal } from '@/components/applications/wizard-step-personal'
import { WizardStepReview } from '@/components/applications/wizard-step-review'
import { Button } from '@/components/ui/button'
import { useIntakeRefresh } from '@/hooks/use-intake-refresh'
import { useServiceQuery } from '@/hooks/use-service-query'
import { hasIdentityDocument, hasPhotographDocument } from '@/lib/constants/applications'
import { applicationService, getErrorMessage } from '@/lib/services'
import type { Application, Beneficiary, Campaign, DuplicateSummary } from '@/lib/types'
import { cn } from '@/lib/utils'
import {
  APPLICATION_STEPS,
  APPLICATION_STEP_FIELDS,
  applicationFormSchema,
  type ApplicationFormValues,
  type ApplicationStepKey,
} from '@/lib/validations/application'

interface ApplicationWizardProps {
  application: Application | null
  initialValues: ApplicationFormValues
  beneficiaries: Beneficiary[]
  campaigns: Campaign[]
}

export function ApplicationWizard({
  application,
  initialValues,
  beneficiaries,
  campaigns,
}: ApplicationWizardProps) {
  const { actor } = useAuth()
  const router = useRouter()
  const refreshIntake = useIntakeRefresh()

  const [stepIndex, setStepIndex] = useState(0)
  const [maxVisited, setMaxVisited] = useState(0)
  const [savingMode, setSavingMode] = useState<'draft' | 'submit' | null>(null)

  const form = useForm<ApplicationFormValues>({
    resolver: zodResolver(applicationFormSchema),
    defaultValues: initialValues,
    mode: 'onTouched',
    reValidateMode: 'onChange',
  })

  const step = APPLICATION_STEPS[stepIndex]
  const isReviewStep = step.key === 'review'
  const values = form.watch()

  const duplicateQuery = useServiceQuery<DuplicateSummary>(
    isReviewStep && actor
      ? [
          'application-duplicate-preview',
          actor.id,
          application?.id ?? 'new',
          JSON.stringify(values),
        ]
      : null,
    () => applicationService.previewDuplicates(values, actor!, application?.id ?? null),
  )

  async function validateStep(index: number): Promise<boolean> {
    const key = APPLICATION_STEPS[index].key
    const fields = [...APPLICATION_STEP_FIELDS[key]] as unknown as FieldPath<ApplicationFormValues>[]
    return form.trigger(fields)
  }

  async function jumpToFirstInvalidStep(): Promise<void> {
    for (let index = 0; index < APPLICATION_STEPS.length - 1; index += 1) {
      const valid = await validateStep(index)
      if (!valid) {
        setStepIndex(index)
        setMaxVisited((current) => Math.max(current, index))
        return
      }
    }
  }

  async function goNext() {
    const valid = await validateStep(stepIndex)
    if (!valid) {
      toast.error('Check the highlighted fields', {
        description: 'Complete the required details in this step before continuing.',
      })
      return
    }
    const next = Math.min(stepIndex + 1, APPLICATION_STEPS.length - 1)
    setMaxVisited((current) => Math.max(current, next))
    setStepIndex(next)
  }

  function goBack() {
    setStepIndex((current) => Math.max(0, current - 1))
  }

  function editStep(key: ApplicationStepKey) {
    const index = APPLICATION_STEPS.findIndex((item) => item.key === key)
    if (index >= 0) setStepIndex(index)
  }

  async function handleSaveDraft() {
    if (!actor || savingMode) return
    const valid = await form.trigger()
    if (!valid) {
      await jumpToFirstInvalidStep()
      toast.error('Complete the required fields', {
        description: 'Fix the highlighted fields before saving this application as a draft.',
      })
      return
    }
    setSavingMode('draft')
    try {
      const saved = await applicationService.saveApplication(
        {
          applicationId: application?.id,
          values: form.getValues(),
          mode: 'draft',
        },
        actor,
      )
      toast.success('Draft saved', {
        description: `${saved.code} was saved. You can continue editing it from the application page.`,
      })
      await refreshIntake()
      router.push(`/applications/${saved.id}`)
    } catch (error) {
      toast.error('Could not save the draft', { description: getErrorMessage(error) })
    } finally {
      setSavingMode(null)
    }
  }

  async function handleSubmitApplication() {
    if (!actor || savingMode) return
    const valid = await form.trigger()
    if (!valid) {
      await jumpToFirstInvalidStep()
      toast.error('Some required fields need attention', {
        description: 'Review the highlighted fields in the earlier steps.',
      })
      return
    }
    const current = form.getValues()
    const categories = current.documents.map((document) => document.category)
    const missing: string[] = []
    if (!hasIdentityDocument(categories)) {
      missing.push('a national ID or birth registration certificate')
    }
    if (!hasPhotographDocument(categories)) missing.push('a passport photograph')
    if (missing.length > 0) {
      setMaxVisited((visited) => Math.max(visited, 4))
      setStepIndex(4)
      toast.error('Attach required documents before submitting', {
        description: `Add ${missing.join(' and ')} in the Supporting documents step.`,
      })
      return
    }
    setSavingMode('submit')
    try {
      const saved = await applicationService.saveApplication(
        {
          applicationId: application?.id,
          values: current,
          mode: 'submit',
        },
        actor,
      )
      toast.success('Application submitted', {
        description: `${saved.code} is now awaiting review. Duplicate matches are reviewed manually and never reject an application automatically.`,
      })
      await refreshIntake()
      router.push(`/applications/${saved.id}`)
    } catch (error) {
      toast.error('Could not submit the application', { description: getErrorMessage(error) })
    } finally {
      setSavingMode(null)
    }
  }

  const duplicateError = duplicateQuery.error ? getErrorMessage(duplicateQuery.error) : null

  return (
    <form
      noValidate
      onSubmit={(event) => event.preventDefault()}
      className="space-y-5"
    >
      <FormProvider {...form}>
        <nav aria-label="Application form steps" className="rounded-xl border border-border bg-card p-2">
          <ol className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-6">
            {APPLICATION_STEPS.map((item, index) => {
              const active = index === stepIndex
              const completed = index < stepIndex
              const reachable = index <= maxVisited
              return (
                <li key={item.key}>
                  <button
                    type="button"
                    disabled={!reachable}
                    aria-current={active ? 'step' : undefined}
                    onClick={() => {
                      if (reachable) setStepIndex(index)
                    }}
                    className={cn(
                      'flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50',
                      active
                        ? 'bg-primary/10 text-primary'
                        : completed
                          ? 'text-foreground hover:bg-muted'
                          : 'text-muted-foreground hover:bg-muted',
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        'flex size-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold tabular-nums',
                        active
                          ? 'border-primary bg-primary text-primary-foreground'
                          : completed
                            ? 'border-primary/40 bg-primary/10 text-primary'
                            : 'border-border bg-card text-muted-foreground',
                      )}
                    >
                      {completed ? <Check className="size-3.5" /> : index + 1}
                    </span>
                    <span className="min-w-0 truncate">{item.title}</span>
                  </button>
                </li>
              )
            })}
          </ol>
        </nav>

        {step.key === 'personal' && <WizardStepPersonal beneficiaries={beneficiaries} />}
        {step.key === 'household' && <WizardStepHousehold />}
        {step.key === 'address' && <WizardStepAddress />}
        {step.key === 'disaster' && <WizardStepDisaster campaigns={campaigns} />}
        {step.key === 'documents' && <WizardStepDocuments />}
        {step.key === 'review' && (
          <WizardStepReview
            campaigns={campaigns}
            duplicateSummary={duplicateQuery.data ?? null}
            duplicateLoading={isReviewStep && duplicateQuery.isLoading}
            duplicateError={isReviewStep ? duplicateError : null}
            onEditStep={editStep}
          />
        )}

        <div className="sticky bottom-4 z-10 flex flex-col gap-3 rounded-xl border border-border bg-card/95 p-4 shadow-sm backdrop-blur supports-[backdrop-filter]:bg-card/85 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={goBack}
              disabled={stepIndex === 0 || savingMode !== null}
            >
              <ArrowLeft aria-hidden="true" />
              Back
            </Button>
            <p className="text-xs text-muted-foreground">
              Step {stepIndex + 1} of {APPLICATION_STEPS.length} · {step.title}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => void handleSaveDraft()}
              disabled={savingMode !== null}
            >
              {savingMode === 'draft' ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <Save aria-hidden="true" />
              )}
              {savingMode === 'draft' ? 'Saving…' : 'Save draft'}
            </Button>
            {!isReviewStep ? (
              <Button
                type="button"
                onClick={() => void goNext()}
                disabled={savingMode !== null}
              >
                Next
                <ArrowRight aria-hidden="true" />
              </Button>
            ) : (
              <Button
                type="button"
                onClick={() => void handleSubmitApplication()}
                disabled={savingMode !== null}
              >
                {savingMode === 'submit' ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : (
                  <ShieldCheck aria-hidden="true" />
                )}
                {savingMode === 'submit' ? 'Submitting…' : 'Submit application'}
              </Button>
            )}
          </div>
        </div>
      </FormProvider>
    </form>
  )
}
