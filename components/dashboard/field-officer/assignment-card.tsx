import Link from 'next/link'
import { ArrowUpRight, CalendarDays, MapPin, Truck } from 'lucide-react'

import { StatusBadge } from '@/components/shared/status-badge'
import {
  CAMPAIGN_CATEGORY_LABELS,
  CAMPAIGN_STATUS_META,
  PRIORITY_META,
} from '@/lib/constants/labels'
import type { OfficerAssignment } from '@/lib/types'
import { formatDate } from '@/lib/utils/format'
import { cn } from '@/lib/utils'

export function AssignmentCard({ assignment }: { assignment: OfficerAssignment }) {
  const statusMeta = CAMPAIGN_STATUS_META[assignment.status]
  const priorityMeta = PRIORITY_META[assignment.priority]
  const showPriority = assignment.priority === 'HIGH' || assignment.priority === 'CRITICAL'

  return (
    <article className="flex min-w-0 flex-col rounded-xl border border-border bg-card p-4 transition-shadow hover:shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <span className="font-mono text-[11px] text-muted-foreground">{assignment.code}</span>
        <div className="flex shrink-0 items-center gap-1.5">
          <StatusBadge
            label={statusMeta.label}
            tone={statusMeta.tone}
            className="h-5 px-2 text-[11px]"
          />
          {showPriority && (
            <StatusBadge
              label={priorityMeta.label}
              tone={priorityMeta.tone}
              withDot={false}
              className="h-5 px-2 text-[11px]"
            />
          )}
        </div>
      </div>

      <h3 className="mt-2 text-[15px] leading-snug font-semibold text-foreground text-pretty">
        <Link
          href="/campaigns"
          className="rounded-sm transition-colors hover:text-primary hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          {assignment.title}
        </Link>
      </h3>

      <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
        <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        {assignment.union} Union, {assignment.upazila}, {assignment.district}
      </p>
      <p className="mt-1 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted-foreground">
        <CalendarDays className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        {formatDate(assignment.startDate)} – {formatDate(assignment.endDate)} ·{' '}
        {CAMPAIGN_CATEGORY_LABELS[assignment.category]}
      </p>

      <div className="mt-4">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xs text-muted-foreground">Approved households</span>
          <span className="text-xs font-medium text-foreground tabular-nums">
            {assignment.approved} / {assignment.target} · {assignment.progressPercent}%
          </span>
        </div>
        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            className={cn(
              'h-full rounded-full',
              assignment.status === 'PAUSED' ? 'bg-warning' : 'bg-primary',
            )}
            style={{
              width: `${assignment.progressPercent > 0 ? Math.max(assignment.progressPercent, 2) : 0}%`,
            }}
          />
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-border pt-3">
        <div>
          <dt className="text-[11px] text-muted-foreground">Eligible</dt>
          <dd className="mt-0.5 text-sm font-semibold text-foreground tabular-nums">
            {assignment.eligibleHouseholds}
          </dd>
        </div>
        <div>
          <dt className="text-[11px] text-muted-foreground">Pending visits</dt>
          <dd className="mt-0.5 text-sm font-semibold text-foreground tabular-nums">
            {assignment.pendingVerifications}
          </dd>
        </div>
        <div>
          <dt className="text-[11px] text-muted-foreground">Delivered</dt>
          <dd className="mt-0.5 text-sm font-semibold text-foreground tabular-nums">
            {assignment.deliveredHouseholds}
          </dd>
        </div>
      </dl>

      <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <Truck className="size-3.5" aria-hidden="true" />
          {assignment.upcomingDistributions}{' '}
          {assignment.upcomingDistributions === 1 ? 'delivery' : 'deliveries'} scheduled
        </span>
        <Link
          href="/campaigns"
          className="inline-flex items-center gap-1 font-medium text-primary hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          Open campaign
          <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
    </article>
  )
}
