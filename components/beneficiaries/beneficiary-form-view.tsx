'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Lock, Pencil, UserPlus, Users } from 'lucide-react'

import { useAuth } from '@/components/auth/auth-provider'
import { BeneficiaryForm } from '@/components/beneficiaries/beneficiary-form'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { IntakeSubnav } from '@/components/shared/intake-subnav'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { PageHeader } from '@/components/shared/page-header'
import { buttonVariants } from '@/components/ui/button'
import { useServiceQuery } from '@/hooks/use-service-query'
import { hasPermission } from '@/lib/constants/permissions'
import { beneficiaryService } from '@/lib/services'
import type { Beneficiary } from '@/lib/types'
import { cn } from '@/lib/utils'

interface BeneficiaryFormViewProps {
  beneficiaryId?: string
}

export function BeneficiaryFormView({ beneficiaryId }: BeneficiaryFormViewProps) {
  const { actor, user } = useAuth()
  const router = useRouter()
  const editing = Boolean(beneficiaryId)
  const canManage = Boolean(user && hasPermission(user.role, 'beneficiaries.manage'))

  const beneficiaryQuery = useServiceQuery<Beneficiary | null>(
    beneficiaryId && actor && canManage ? ['beneficiary-edit', actor.id, beneficiaryId] : null,
    () => beneficiaryService.getById(beneficiaryId!, actor!),
  )

  const backHref = editing ? `/beneficiaries/${beneficiaryId}` : '/beneficiaries'
  const title = editing ? 'Edit beneficiary' : 'Register beneficiary'
  const description = editing
    ? 'Correct personal, household, address and disaster details for this registered household.'
    : 'Register a household profile with identity, household composition, address and disaster impact before submitting relief applications.'

  if (!canManage) {
    return (
      <div className="space-y-6">
        <IntakeSubnav />
        <PageHeader
          icon={UserPlus}
          title={title}
          description="Beneficiary registration is limited to authorised administrators."
        />
        <div className="rounded-xl border border-border bg-card">
          <EmptyState
            icon={Lock}
            title="You cannot register or edit beneficiaries"
            description="Registering household profiles requires the beneficiary management permission. You can still view linked households, attach documents and submit applications."
            action={
              <Link
                href="/beneficiaries"
                className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
              >
                <ArrowLeft aria-hidden="true" />
                Back to registry
              </Link>
            }
          />
        </div>
      </div>
    )
  }

  if (editing && beneficiaryQuery.isLoading) {
    return (
      <div className="space-y-6">
        <IntakeSubnav />
        <PageHeader icon={Pencil} title={title} description="Loading household profile…" />
        <div className="rounded-xl border border-border bg-card p-4">
          <LoadingSkeleton variant="page" label="Loading beneficiary form" />
        </div>
      </div>
    )
  }

  if (editing && beneficiaryQuery.error) {
    return (
      <div className="space-y-6">
        <IntakeSubnav />
        <PageHeader icon={Pencil} title={title} />
        <div className="rounded-xl border border-border bg-card p-4">
          <ErrorState error={beneficiaryQuery.error} onRetry={() => beneficiaryQuery.mutate()} />
        </div>
      </div>
    )
  }

  const beneficiary = editing ? (beneficiaryQuery.data ?? null) : null

  if (editing && !beneficiary) {
    return (
      <div className="space-y-6">
        <IntakeSubnav />
        <PageHeader icon={Pencil} title={title} />
        <div className="rounded-xl border border-border bg-card">
          <EmptyState
            icon={Users}
            title="Beneficiary not found"
            description="This household record no longer exists or is outside your assignment scope."
            action={
              <Link
                href="/beneficiaries"
                className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
              >
                <ArrowLeft aria-hidden="true" />
                Back to registry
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
      <PageHeader
        icon={editing ? Pencil : UserPlus}
        title={title}
        description={
          editing && beneficiary
            ? `${beneficiary.code} · ${beneficiary.fullName}. ${description}`
            : description
        }
        actions={
          <Link
            href={backHref}
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
          >
            <ArrowLeft aria-hidden="true" />
            {editing ? 'Back to profile' : 'All beneficiaries'}
          </Link>
        }
      />

      <BeneficiaryForm
        beneficiary={beneficiary}
        onSaved={(saved) => router.push(`/beneficiaries/${saved.id}`)}
        onCancel={() => router.push(backHref)}
      />
    </div>
  )
}
