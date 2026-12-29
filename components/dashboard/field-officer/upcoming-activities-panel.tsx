import { CalendarCheck } from 'lucide-react'

import { SectionPanel } from '@/components/shared/section-panel'
import { StatusBadge } from '@/components/shared/status-badge'
import {
  DISTRIBUTION_STATUS_META,
  VERIFICATION_STATUS_META,
} from '@/lib/constants/labels'
import type {
  DistributionStatus,
  OfficerActivity,
  VerificationStatus,
} from '@/lib/types'
import { formatDate, formatDateTime, formatRelativeTime } from '@/lib/utils/format'

export function UpcomingActivitiesPanel({ activities }: { activities: OfficerActivity[] }) {
  return (
    <SectionPanel
      title="Upcoming activities"
      description="Scheduled verification visits and relief deliveries in your assignment."
      className="h-full"
    >
      {activities.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
          <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <CalendarCheck className="size-5" aria-hidden="true" />
          </span>
          <p className="text-sm font-medium text-foreground">Nothing scheduled</p>
          <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
            No verification visits or relief deliveries are scheduled in the coming days.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {activities.map((activity) => {
            const meta =
              activity.kind === 'VERIFICATION'
                ? VERIFICATION_STATUS_META[activity.status as VerificationStatus]
                : DISTRIBUTION_STATUS_META[activity.status as DistributionStatus]
            return (
              <li key={activity.id} className="flex gap-3 py-3.5 first:pt-0 last:pb-0">
                <div className="flex w-11 shrink-0 flex-col items-center rounded-lg border border-border bg-muted/40 px-1 py-1.5 text-center">
                  <span className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                    {formatDate(activity.scheduledAt, 'MMM')}
                  </span>
                  <span className="mt-0.5 text-base leading-none font-semibold text-foreground tabular-nums">
                    {formatDate(activity.scheduledAt, 'd')}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="min-w-0 text-sm leading-snug font-medium text-foreground">
                      {activity.subject}
                    </p>
                    <StatusBadge label={meta.label} tone={meta.tone} className="shrink-0" />
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground text-pretty">
                    {activity.title} · {activity.meta}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground text-pretty">
                    {activity.campaignTitle} · {activity.location}
                  </p>
                  <p
                    className="mt-1 text-[11px] font-medium text-foreground/80"
                    title={formatDateTime(activity.scheduledAt)}
                  >
                    {formatRelativeTime(activity.scheduledAt)}
                  </p>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </SectionPanel>
  )
}
