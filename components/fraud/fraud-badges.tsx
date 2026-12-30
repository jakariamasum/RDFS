import { StatusBadge } from '@/components/shared/status-badge'
import { FRAUD_CATEGORY_META } from '@/lib/constants/fraud'
import { FRAUD_STATUS_META, SEVERITY_META, type Tone } from '@/lib/constants/labels'
import type { FraudAlertStatus, FraudCategory, Severity } from '@/lib/types'
import { cn } from '@/lib/utils'

const SEVERITY_TONES: Record<Severity, Tone> = {
  LOW: 'neutral',
  MEDIUM: 'warning',
  HIGH: 'danger',
  CRITICAL: 'danger',
}

export function SeverityBadge({ severity, className }: { severity: Severity; className?: string }) {
  const meta = SEVERITY_META[severity]
  return (
    <StatusBadge
      label={meta.label}
      tone={SEVERITY_TONES[severity]}
      className={cn(severity === 'CRITICAL' && 'uppercase tracking-wide', className)}
    />
  )
}

export function FraudStatusBadge({
  status,
  className,
}: {
  status: FraudAlertStatus
  className?: string
}) {
  const meta = FRAUD_STATUS_META[status]
  return <StatusBadge label={meta.label} tone={meta.tone} className={className} />
}

export function FraudCategoryBadge({
  category,
  compact = false,
  className,
}: {
  category: FraudCategory
  compact?: boolean
  className?: string
}) {
  const meta = FRAUD_CATEGORY_META[category]
  return (
    <StatusBadge
      label={compact ? meta.shortLabel : meta.label}
      tone={meta.tone}
      withDot={false}
      className={className}
    />
  )
}
