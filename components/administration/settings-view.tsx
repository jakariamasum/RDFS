'use client'

import {
  BellRing,
  Building2,
  DatabaseBackup,
  Globe2,
  Info,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { ApplicationInfoPanel } from '@/components/administration/application-info-panel'
import { DemoDataPanel } from '@/components/administration/demo-data-panel'
import { PermissionMatrix } from '@/components/administration/permission-matrix'
import {
  GeneralSettingsPanel,
  NotificationSettingsPanel,
  OrganizationSettingsPanel,
  RegionalSettingsPanel,
} from '@/components/administration/settings-panels'
import { useAuth } from '@/components/auth/auth-provider'
import { DemoModePill } from '@/components/shared/demo-mode-indicator'
import { ErrorState } from '@/components/shared/error-state'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { PageHeader } from '@/components/shared/page-header'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useServiceQuery } from '@/hooks/use-service-query'
import { hasPermission } from '@/lib/constants/permissions'
import { getErrorMessage, settingsService } from '@/lib/services'
import type {
  AppSettings,
  PermissionMatrixModule,
  SettingsUpdateInput,
} from '@/lib/types'
import { formatDateTime } from '@/lib/utils/format'

const TABS = [
  { value: 'general', label: 'General', icon: SlidersHorizontal },
  { value: 'organization', label: 'Organisation', icon: Building2 },
  { value: 'regional', label: 'Regional & currency', icon: Globe2 },
  { value: 'notifications', label: 'Notifications', icon: BellRing },
  { value: 'permissions', label: 'Roles & permissions', icon: ShieldCheck },
  { value: 'demo', label: 'Demo data', icon: DatabaseBackup },
  { value: 'application', label: 'Application', icon: Info },
] as const

export function SettingsView() {
  const { actor } = useAuth()
  const canView = Boolean(actor && hasPermission(actor.role, 'settings.view'))
  const canManage = Boolean(actor && hasPermission(actor.role, 'settings.manage'))
  const [activeTab, setActiveTab] = useState<string>('general')

  const {
    data: settings,
    error: settingsError,
    isLoading: settingsLoading,
    mutate: mutateSettings,
  } = useServiceQuery<AppSettings>(
    actor && canView ? ['settings', actor.id] : null,
    () => settingsService.getSettings(actor!),
  )

  const {
    data: matrix,
    error: matrixError,
    isLoading: matrixLoading,
    mutate: mutateMatrix,
  } = useServiceQuery<PermissionMatrixModule[]>(
    actor && canView ? ['permission-matrix', actor.id] : null,
    () => settingsService.getPermissionMatrix(actor!),
  )

  async function saveSettings(patch: SettingsUpdateInput): Promise<void> {
    if (!actor) throw new Error('You must be signed in to change settings.')
    try {
      await settingsService.updateSettings(actor, patch)
    } catch (saveError) {
      toast.error('Could not save settings', { description: getErrorMessage(saveError) })
      throw saveError
    }
    toast.success('Settings saved', {
      description: 'Changes apply immediately in this browser demo and were written to the audit trail.',
    })
    await mutateSettings()
  }

  if (!canView) return null

  if (settingsLoading && !settings) {
    return <LoadingSkeleton variant="page" label="Loading system settings" />
  }

  if (settingsError && !settings) {
    return <ErrorState error={settingsError} onRetry={() => mutateSettings()} />
  }

  if (!settings) {
    return <LoadingSkeleton variant="page" label="Reloading system settings" />
  }

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Settings}
        title="System settings"
        description="Workspace configuration — organisation details, regional and currency formats, notification defaults, the role permission matrix, demo data controls and application information."
        meta={
          <>
            <DemoModePill />
            <span className="text-xs text-muted-foreground">
              Last updated {formatDateTime(settings.updatedAt)} by {settings.updatedByName}
            </span>
          </>
        }
      />

      <Tabs value={activeTab} onValueChange={setActiveTab} className="gap-4">
        <TabsList
          variant="line"
          className="w-full justify-start overflow-x-auto border-b border-border pb-0"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon
            return (
              <TabsTrigger
                key={tab.value}
                value={tab.value}
                className="flex-none gap-1.5 px-2 text-xs sm:px-2.5 sm:text-sm"
              >
                <Icon className="hidden size-3.5 xl:block" aria-hidden="true" />
                {tab.label}
              </TabsTrigger>
            )
          })}
        </TabsList>

        <TabsContent value="general" className="pt-1">
          <GeneralSettingsPanel
            settings={settings}
            canManage={canManage}
            onSave={saveSettings}
          />
        </TabsContent>

        <TabsContent value="organization" className="pt-1">
          <OrganizationSettingsPanel
            settings={settings}
            canManage={canManage}
            onSave={saveSettings}
          />
        </TabsContent>

        <TabsContent value="regional" className="pt-1">
          <RegionalSettingsPanel
            settings={settings}
            canManage={canManage}
            onSave={saveSettings}
          />
        </TabsContent>

        <TabsContent value="notifications" className="pt-1">
          <NotificationSettingsPanel
            settings={settings}
            canManage={canManage}
            onSave={saveSettings}
          />
        </TabsContent>

        <TabsContent value="permissions" className="pt-1">
          <PermissionMatrix
            modules={matrix ?? []}
            isLoading={matrixLoading && !matrix}
            error={matrixError}
            onRetry={() => mutateMatrix()}
          />
        </TabsContent>

        <TabsContent value="demo" className="pt-1">
          <DemoDataPanel
            onReset={async () => {
              await Promise.all([mutateSettings(), mutateMatrix()])
            }}
          />
        </TabsContent>

        <TabsContent value="application" className="pt-1">
          <ApplicationInfoPanel />
        </TabsContent>
      </Tabs>
    </div>
  )
}
