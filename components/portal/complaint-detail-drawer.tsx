'use client'

import {
  CheckCircle2,
  Circle,
  Clock,
  MessageSquareWarning,
  Paperclip,
  XCircle,
  type LucideIcon,
} from 'lucide-react'

import { ActivityTimeline } from '@/components/shared/activity-timeline'
import { DetailDrawer } from '@/components/shared/detail-drawer'
import { StatusBadge } from '@/components/shared/status-badge'
import {
  ComplaintCategoryBadge,
  ComplaintPriorityBadge,
  ComplaintStatusBadge,
} from '@/components/complaints/complaint-badges'
import { COMPLAINT_CATEGORY_META } from '@/lib/constants/complaints'
import type { ComplaintBeneficiaryView, ProgressStepState } from '@/lib/types'
import { cn } from '@/lib/utils'
import { formatDate, formatDateTime, formatRelativeTime } from '@/lib/utils/format'

const STEP_ICONS: Record<ProgressStepState, LucideIcon> = {
  complete: CheckCircle2,
  current: Clock,
  upcoming: Circle,
  blocked: XCircle,
}

const STEP_CLASSES: Record<ProgressStepState, string> = {
  complete: 'border-success/25 bg-success/10 text-success',
  current: 'border-primary/25 bg-primary/10 text-primary',
  upcoming: 'border-border bg-muted text-muted-foreground',
  blocked: 'border-destructive/25 bg-destructive/10 text-destructive',
}

interface ComplaintDetailDrawerProps {
  complaint: ComplaintBeneficiaryView | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function ComplaintDetailDrawer({
  complaint,
  open,
  onOpenChange,
}: ComplaintDetailDrawerProps) {
  if (!complaint) return null
  const { complaint: record, steps, updates, attachments } = complaint

  return (
    <DetailDrawer
      open={open}
      onOpenChange={onOpenChange}
      width="lg"
      eyebrow={`${record.code} · ${COMPLAINT_CATEGORY_META[record.category].label}`}
      title={record.subject}
      description={`Complaint ${record.code} details, progress and resolution`}
      badges={
        <>
          <ComplaintStatusBadge status={record.status} />
          <ComplaintPriorityBadge priority={record.priority} />
          <ComplaintCategoryBadge category={record.category} compact />
        </>
      }
    >
      <section aria-label="Complaint summary" className="space-y-3">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
          <div>
            <dt className="text-[11px] text-muted-foreground">Complaint ID</dt>
            <dd className="mt-0.5 font-mono text-xs text-foreground">{record.code}</dd>
          </div>
          <div>
            <dt className="text-[11px] text-muted-foreground">Submitted</dt>
            <dd className="mt-0.5 text-xs font-medium text-foreground">
              {formatDate(record.submittedAt)}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-muted-foreground">Campaign</dt>
            <dd className="mt-0.5 text-xs font-medium text-foreground">{complaint.campaignTitle}</dd>
          </div>
          <div>
            <dt className="text-[11px] text-muted-foreground">Investigator</dt>
            <dd className="mt-0.5 text-xs font-medium text-foreground">
              {complaint.investigatorName ?? 'Not assigned yet'}
            </dd>
          </div>
          {record.resolvedAt && (
            <>
              <div>
                <dt className="text-[11px] text-muted-foreground">Outcome recorded</dt>
                <dd className="mt-0.5 text-xs font-medium text-foreground">
                  {formatDate(record.resolvedAt)}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-muted-foreground">Last updated</dt>
                <dd className="mt-0.5 text-xs font-medium text-foreground">
                  {formatRelativeTime(record.updatedAt)}
                </dd>
              </div>
            </>
          )}
        </dl>

        <div className="rounded-lg border border-border bg-muted/30 px-3.5 py-3">
          <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
            Your description
          </p>
          <p className="mt-1.5 text-sm leading-relaxed whitespace-pre-line text-foreground text-pretty">
            {record.description}
          </p>
        </div>

        {record.resolution && (
          <div
            className={cn(
              'rounded-lg border px-3.5 py-3',
              record.status === 'REJECTED'
                ? 'border-destructive/25 bg-destructive/5'
                : 'border-success/25 bg-success/10',
            )}
          >
            <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
              {record.status === 'REJECTED' ? 'Reason for rejection' : 'Resolution'}
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-foreground text-pretty">
              {record.resolution}
            </p>
          </div>
        )}
      </section>

      <section aria-label="Complaint progress" className="space-y-3">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Progress</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Follow each stage from submission to resolution.
          </p>
        </div>
        <ol className="space-y-0">
          {steps.map((step, index) => {
            const Icon = STEP_ICONS[step.state]
            const isLast = index === steps.length - 1
            return (
              <li key={step.key} className="relative flex gap-3 pb-4 last:pb-0">
                {!isLast && (
                  <span aria-hidden="true" className="absolute top-7 -bottom-1 left-3.5 w-px bg-border" />
                )}
                <span
                  aria-hidden="true"
                  className={cn(
                    'relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full border',
                    STEP_CLASSES[step.state],
                  )}
                >
                  <Icon className="size-3.5" />
                </span>
                <div className="min-w-0 flex-1 pt-0.5">
                  <p className="text-xs leading-snug font-medium text-foreground">{step.title}</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground text-pretty">
                    {step.description}
                  </p>
                  {step.timestamp && (
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {formatDateTime(step.timestamp)}
                    </p>
                  )}
                </div>
              </li>
            )
          })}
        </ol>
      </section>

      {attachments.length > 0 && (
        <section aria-label="Your evidence attachments" className="space-y-2">
          <h3 className="text-sm font-semibold text-foreground">Your evidence attachments</h3>
          <ul className="space-y-1.5">
            {attachments.map((attachment) => (
              <li
                key={attachment.id}
                className="flex items-start gap-2.5 rounded-lg border border-border px-3 py-2"
              >
                <Paperclip className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-foreground">{attachment.label}</p>
                  <p className="mt-0.5 text-[11px] break-all text-muted-foreground">
                    {attachment.fileName} · {attachment.sizeKb} KB · Added {formatDate(attachment.uploadedAt)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-label="Complaint updates" className="space-y-3">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Updates</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Messages shared with you by the grievance desk.
          </p>
        </div>
        {updates.length === 0 ? (
          <div className="flex items-center gap-2 rounded-lg border border-dashed border-border px-3 py-4 text-xs text-muted-foreground">
            <MessageSquareWarning className="size-4 shrink-0" aria-hidden="true" />
            Updates will appear here as your complaint progresses.
          </div>
        ) : (
          <ActivityTimeline
            items={[...updates].reverse().map((update) => ({
              id: update.id,
              title: update.title,
              description: update.description ?? undefined,
              timestamp: update.at,
              actor: update.actorName,
            }))}
          />
        )}
      </section>

      <p className="rounded-lg bg-muted/40 px-3 py-2.5 text-[11px] leading-relaxed text-muted-foreground">
        Notifications about this complaint are simulated — they appear in your portal notices and the
        notification center, and no email or SMS is sent.
      </p>
    </DetailDrawer>
  )
}
