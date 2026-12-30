'use client'

import { SectionPanel } from '@/components/shared/section-panel'
import { StatusBadge } from '@/components/shared/status-badge'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import {
  NOTIFICATION_CATEGORY_META,
  NOTIFICATION_CATEGORY_ORDER,
  NOTIFICATION_CHANNEL_META,
  NOTIFICATION_EXTERNAL_CHANNEL_ORDER,
  NOTIFICATION_SIMULATED_NOTICE,
} from '@/lib/constants/notifications'
import type {
  NotificationCategory,
  NotificationExternalChannel,
  NotificationPreference,
} from '@/lib/types'

interface NotificationPreferencesPanelProps {
  preferences: NotificationPreference
  busyKey: string | null
  onToggleCategory: (category: NotificationCategory, enabled: boolean) => void
  onToggleChannel: (channel: NotificationExternalChannel, enabled: boolean) => void
}

export function NotificationPreferencesPanel({
  preferences,
  busyKey,
  onToggleCategory,
  onToggleChannel,
}: NotificationPreferencesPanelProps) {
  return (
    <SectionPanel
      title="Notification preferences"
      description="Choose which updates appear in your notification center and which simulated delivery channels are recorded."
      bodyClassName="space-y-5"
    >
      <div className="space-y-3">
        <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
          In-app categories
        </p>
        <ul className="space-y-3">
          {NOTIFICATION_CATEGORY_ORDER.map((category) => {
            const meta = NOTIFICATION_CATEGORY_META[category]
            const isSystem = category === 'SYSTEM'
            const switchId = `notification-category-${category.toLowerCase()}`
            return (
              <li key={category} className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Label htmlFor={switchId} className="text-xs font-medium text-foreground">
                    {meta.label}
                  </Label>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
                    {isSystem ? 'Workspace and account notices are always delivered in-app.' : meta.description}
                  </p>
                </div>
                <Switch
                  id={switchId}
                  size="sm"
                  className="mt-0.5"
                  checked={preferences.categories[category]}
                  onCheckedChange={(checked) => onToggleCategory(category, checked)}
                  disabled={isSystem || busyKey === `category:${category}`}
                  aria-label={`${preferences.categories[category] ? 'Turn off' : 'Turn on'} ${meta.label} notifications`}
                />
              </li>
            )
          })}
        </ul>
      </div>

      <div className="space-y-3 border-t border-border pt-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
            Simulated delivery channels
          </p>
          <StatusBadge label="Simulated" tone="neutral" withDot={false} />
        </div>
        <ul className="space-y-3">
          {NOTIFICATION_EXTERNAL_CHANNEL_ORDER.map((channel) => {
            const meta = NOTIFICATION_CHANNEL_META[channel]
            const switchId = `notification-channel-${channel.toLowerCase()}`
            return (
              <li key={channel} className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Label htmlFor={switchId} className="text-xs font-medium text-foreground">
                    {meta.label} · simulated
                  </Label>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
                    {meta.description}
                  </p>
                </div>
                <Switch
                  id={switchId}
                  size="sm"
                  className="mt-0.5"
                  checked={preferences.channels[channel]}
                  onCheckedChange={(checked) => onToggleChannel(channel, checked)}
                  disabled={busyKey === `channel:${channel}`}
                  aria-label={`${preferences.channels[channel] ? 'Turn off' : 'Turn on'} simulated ${meta.label} delivery`}
                />
              </li>
            )
          })}
        </ul>
      </div>

      <p className="rounded-lg bg-muted/40 px-3 py-2.5 text-[11px] leading-relaxed text-muted-foreground">
        {NOTIFICATION_SIMULATED_NOTICE}
      </p>
    </SectionPanel>
  )
}
