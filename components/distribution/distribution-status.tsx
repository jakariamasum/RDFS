import { Info, ShieldAlert } from 'lucide-react'

import { StatusBadge } from '@/components/shared/status-badge'
import {
  CONFIRMATION_METHOD_META,
  ENTITLEMENT_STATUS_META,
  SIMULATED_FEATURE_NOTICE,
} from '@/lib/constants/distributions'
import { DISTRIBUTION_STATUS_META, type Tone } from '@/lib/constants/labels'
import type {
  DistributionConfirmationMethod,
  DistributionStatus,
  EntitlementStatus,
} from '@/lib/types'
import { cn } from '@/lib/utils'

export function DistributionStatusBadge({
  status,
  className,
}: {
  status: DistributionStatus
  className?: string
}) {
  const meta = DISTRIBUTION_STATUS_META[status]
  return <StatusBadge label={meta.label} tone={meta.tone} className={className} />
}

const ENTITLEMENT_TONE: Record<EntitlementStatus, Tone> = {
  AVAILABLE: 'success',
  RESERVED: 'info',
  CONSUMED: 'navy',
  REVOKED: 'danger',
}

export function EntitlementStatusBadge({
  status,
  className,
}: {
  status: EntitlementStatus
  className?: string
}) {
  const meta = ENTITLEMENT_STATUS_META[status]
  return <StatusBadge label={meta.label} tone={ENTITLEMENT_TONE[status]} className={className} />
}

export function ConfirmationMethodLabel({
  method,
  className,
}: {
  method: DistributionConfirmationMethod
  className?: string
}) {
  const meta = CONFIRMATION_METHOD_META[method]
  return (
    <span className={cn('inline-flex flex-wrap items-center gap-1.5', className)}>
      <span>{meta.label}</span>
      {meta.simulated && (
        <span className="inline-flex items-center rounded-full border border-warning/40 bg-warning/15 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-warning-foreground uppercase dark:text-warning">
          Simulated
        </span>
      )}
    </span>
  )
}

export function SimulatedFeatureNotice({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'flex items-start gap-2.5 rounded-lg border border-info/25 bg-info/10 px-3.5 py-2.5 text-xs leading-relaxed text-info',
        className,
      )}
    >
      <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>
        <span className="font-semibold">Simulated verification.</span> {SIMULATED_FEATURE_NOTICE}
      </span>
    </div>
  )
}

export function SimulatedTag({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border border-info/30 bg-info/10 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-info uppercase',
        className,
      )}
    >
      <Info className="size-3" aria-hidden="true" />
      Simulated
    </span>
  )
}
