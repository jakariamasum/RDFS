import {
  CircleCheck,
  KeyRound,
  LogOut,
  Pencil,
  Plus,
  RotateCw,
  ShieldCheck,
  Trash2,
  UserRound,
  type LucideIcon,
} from 'lucide-react'

import { ActivityTimeline, type ActivityTimelineItem } from '@/components/shared/activity-timeline'
import { SectionPanel, SectionPanelLink } from '@/components/shared/section-panel'
import type { Tone } from '@/lib/constants/labels'
import type { AuditAction, AuditLog } from '@/lib/types'

const ACTIVITY_ICONS: Record<AuditAction, LucideIcon> = {
  CREATE: Plus,
  UPDATE: Pencil,
  DELETE: Trash2,
  STATUS_CHANGE: CircleCheck,
  LOGIN: UserRound,
  LOGOUT: LogOut,
  RESET_DATA: RotateCw,
  ROLE_CHANGE: ShieldCheck,
  PASSWORD_RESET: KeyRound,
}

const ACTIVITY_TONES: Record<AuditAction, Tone> = {
  CREATE: 'success',
  UPDATE: 'info',
  DELETE: 'danger',
  STATUS_CHANGE: 'warning',
  LOGIN: 'neutral',
  LOGOUT: 'neutral',
  RESET_DATA: 'danger',
  ROLE_CHANGE: 'warning',
  PASSWORD_RESET: 'warning',
}

export function RecentActivityPanel({ entries }: { entries: AuditLog[] }) {
  const items: ActivityTimelineItem[] = entries.map((entry) => ({
    id: entry.id,
    title: entry.summary,
    actor: entry.actorName,
    timestamp: entry.createdAt,
    icon: ACTIVITY_ICONS[entry.action],
    tone: ACTIVITY_TONES[entry.action],
  }))

  return (
    <SectionPanel
      title="Recent activity"
      description="Latest changes recorded in the audit trail for this scope."
      action={<SectionPanelLink href="/audit-logs">Full audit log</SectionPanelLink>}
      className="h-full"
    >
      <ActivityTimeline items={items} emptyLabel="No activity recorded for this scope yet." />
    </SectionPanel>
  )
}
