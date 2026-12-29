import type { LucideIcon } from 'lucide-react'
import { Activity, FileText, Pencil, Plus, Scale, Truck, UserCog } from 'lucide-react'

import type { ActivityTimelineItem } from '@/components/shared/activity-timeline'
import type { CampaignActivityEntry } from '@/lib/types'

const ICONS: Record<CampaignActivityEntry['kind'], LucideIcon> = {
  status: Activity,
  create: Plus,
  update: Pencil,
  assignment: UserCog,
  eligibility: Scale,
  application: FileText,
  distribution: Truck,
}

export function activityTimelineItems(entries: CampaignActivityEntry[]): ActivityTimelineItem[] {
  return entries.map((entry) => ({
    id: entry.id,
    title: entry.title,
    description: entry.description,
    timestamp: entry.timestamp,
    actor: entry.actorName ?? undefined,
    icon: ICONS[entry.kind],
    tone: entry.tone,
  }))
}
