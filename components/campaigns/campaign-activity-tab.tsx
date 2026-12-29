'use client'

import { useState } from 'react'

import { activityTimelineItems } from '@/components/campaigns/campaign-activity'
import { ActivityTimeline } from '@/components/shared/activity-timeline'
import { SectionPanel } from '@/components/shared/section-panel'
import { Button } from '@/components/ui/button'
import type { CampaignDetailData } from '@/lib/types'

const INITIAL_VISIBLE = 15

export function CampaignActivityTab({ data }: { data: CampaignDetailData }) {
  const [showAll, setShowAll] = useState(false)
  const entries = data.activity
  const visible = showAll ? entries : entries.slice(0, INITIAL_VISIBLE)
  const hiddenCount = entries.length - visible.length

  return (
    <SectionPanel
      title="Activity timeline"
      description={`Audit trail, application decisions and distribution milestones for ${data.campaign.code} — ${entries.length} event${entries.length === 1 ? '' : 's'}.`}
    >
      <ActivityTimeline
        items={activityTimelineItems(visible)}
        emptyLabel="No activity has been recorded for this campaign yet."
      />
      {(entries.length > INITIAL_VISIBLE || showAll) && (
        <div className="mt-4 border-t border-border pt-4">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowAll((current) => !current)}
          >
            {showAll ? 'Show recent events only' : `Show all ${entries.length} events`}
          </Button>
          {!showAll && hiddenCount > 0 && (
            <span className="ml-2 text-xs text-muted-foreground">
              {hiddenCount} older event{hiddenCount === 1 ? '' : 's'} hidden
            </span>
          )}
        </div>
      )}
    </SectionPanel>
  )
}
