'use client'

import { Info } from 'lucide-react'

import { useAuth } from '@/components/auth/auth-provider'
import { DemoModePill } from '@/components/shared/demo-mode-indicator'
import { ErrorState } from '@/components/shared/error-state'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { useServiceQuery } from '@/hooks/use-service-query'
import { settingsService, type ApplicationInfo } from '@/lib/services'

function InfoRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 border-b border-border/60 py-3 last:border-b-0 sm:grid-cols-[190px_minmax(0,1fr)] sm:gap-4">
      <dt className="text-[10.5px] font-semibold tracking-[0.12em] text-muted-foreground uppercase sm:pt-0.5">
        {label}
      </dt>
      <dd className="text-sm leading-relaxed break-words text-foreground">{children}</dd>
    </div>
  )
}

export function ApplicationInfoPanel() {
  const { actor } = useAuth()

  const { data, error, isLoading, mutate } = useServiceQuery<ApplicationInfo>(
    actor ? ['application-info', actor.id] : null,
    () => settingsService.getApplicationInfo(actor!),
  )

  return (
    <section className="rounded-xl border border-border bg-card" aria-label="Application information">
      <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Info className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-foreground">Application information</h2>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              Release, runtime and demonstration environment details for this workspace.
            </p>
          </div>
        </div>
        <DemoModePill className="shrink-0" />
      </div>

      {isLoading && !data ? (
        <div className="px-5 py-5">
          <LoadingSkeleton variant="list" rows={6} label="Loading application information" />
        </div>
      ) : error ? (
        <div className="px-5 py-5">
          <ErrorState error={error} onRetry={() => mutate()} />
        </div>
      ) : data ? (
        <div className="px-5 py-2">
          <dl>
            <InfoRow label="Application">{data.name}</InfoRow>
            <InfoRow label="Purpose">{data.subtitle}</InfoRow>
            <InfoRow label="Organisation">{data.organization}</InfoRow>
            <InfoRow label="Version">
              <span className="font-mono">{data.version}</span>
            </InfoRow>
            <InfoRow label="Release">{data.release}</InfoRow>
            <InfoRow label="Demo data version">
              <span className="font-mono">{data.dataVersion}</span>
            </InfoRow>
            <InfoRow label="Workspace modules">
              {data.readyModules} ready · {data.plannedModules} planned
            </InfoRow>
            <InfoRow label="Runtime">{data.runtime}</InfoRow>
            <InfoRow label="Data storage">{data.storage}</InfoRow>
            <InfoRow label="Authentication">{data.authentication}</InfoRow>
          </dl>
          <p className="my-4 rounded-lg border border-warning/40 bg-warning/10 px-3.5 py-2.5 text-xs leading-relaxed text-foreground">
            This application is a demonstration prototype. Do not enter real personal, financial or
            sensitive data — sign-in, permissions and records are simulated in this browser only.
          </p>
        </div>
      ) : null}
    </section>
  )
}
