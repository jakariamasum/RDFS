import { StatusBadge } from '@/components/shared/status-badge'
import { COMPLAINT_CATEGORY_META } from '@/lib/constants/complaints'
import { COMPLAINT_STATUS_META, PRIORITY_META } from '@/lib/constants/labels'
import type { ComplaintCategory, ComplaintStatus, Priority } from '@/lib/types'
import { cn } from '@/lib/utils'

export function ComplaintStatusBadge({
  status,
  className,
}: {
  status: ComplaintStatus
  className?: string
}) {
  const meta = COMPLAINT_STATUS_META[status]
  return <StatusBadge label={meta.label} tone={meta.tone} className={className} />
}

export function ComplaintCategoryBadge({
  category,
  compact = false,
  className,
}: {
  category: ComplaintCategory
  compact?: boolean
  className?: string
}) {
  const meta = COMPLAINT_CATEGORY_META[category]
  return (
    <StatusBadge
      label={compact ? meta.shortLabel : meta.label}
      tone={meta.tone}
      withDot={false}
      className={className}
    />
  )
}

export function ComplaintPriorityBadge({
  priority,
  className,
}: {
  priority: Priority
  className?: string
}) {
  const meta = PRIORITY_META[priority]
  return (
    <StatusBadge
      label={meta.label}
      tone={meta.tone}
      className={cn(priority === 'CRITICAL' && 'uppercase tracking-wide', className)}
    />
  )
}
