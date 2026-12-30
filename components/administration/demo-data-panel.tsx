'use client'

import {
  DatabaseBackup,
  Info,
  RotateCcw,
  ShieldAlert,
  Trash2,
} from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { DemoModePill } from '@/components/shared/demo-mode-indicator'
import { ErrorState } from '@/components/shared/error-state'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { Button } from '@/components/ui/button'
import { useServiceQuery } from '@/hooks/use-service-query'
import { DATA_VERSION } from '@/lib/constants/app'
import { hasPermission } from '@/lib/constants/permissions'
import { demoService, getErrorMessage } from '@/lib/services'
import type { DemoDataInfo } from '@/lib/types'
import { formatDateTime, formatNumber } from '@/lib/utils/format'

function InfoTile({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="rounded-lg border border-border bg-card px-3.5 py-3">
      <p className="text-[10.5px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
        {label}
      </p>
      <p className="mt-1 text-lg font-semibold break-words text-foreground">{value}</p>
      {hint && <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{hint}</p>}
    </div>
  )
}

interface DemoDataPanelProps {
  /** Revalidates the surrounding settings queries after the dataset is rebuilt. */
  onReset?: () => Promise<unknown> | unknown
}

export function DemoDataPanel({ onReset }: DemoDataPanelProps) {
  const { actor, resetDemoData } = useAuth()
  const canReset = Boolean(actor && hasPermission(actor.role, 'demo.reset'))
  const [pending, setPending] = useState<'seed' | 'all' | null>(null)
  const [busy, setBusy] = useState(false)

  const { data, error, isLoading, mutate } = useServiceQuery<DemoDataInfo>(
    actor ? ['demo', actor.id] : null,
    () => demoService.getDemoDataInfo(actor!),
  )

  async function handleConfirm() {
    if (!pending) return
    setBusy(true)
    try {
      await resetDemoData(pending)
      if (pending === 'all') {
        toast.success('All demo data reset', {
          description: 'Every collection was cleared and rebuilt from the original seed.',
        })
      } else {
        toast.success('Original seed data restored', {
          description: 'Operational collections were re-seeded; accounts and settings were preserved.',
        })
      }
      setPending(null)
      await Promise.all([mutate(), onReset?.()])
    } catch (resetError) {
      toast.error('Could not reset demo data', {
        description: getErrorMessage(resetError),
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <section
        className="flex flex-col gap-3 rounded-xl border border-warning/50 bg-warning/10 px-5 py-4 sm:flex-row sm:items-start sm:justify-between"
        aria-label="Demonstration features notice"
      >
        <div className="flex items-start gap-3">
          <ShieldAlert
            className="mt-0.5 size-5 shrink-0 text-warning-foreground dark:text-warning"
            aria-hidden="true"
          />
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-foreground">
              Demonstration features only
            </h2>
            <p className="mt-0.5 max-w-2xl text-xs leading-relaxed text-foreground/80">
              These controls reset the browser-local demonstration dataset stored under{' '}
              <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px]">
                rdfps:{DATA_VERSION}:*
              </code>
              . They do not touch any server or production data. Confirmations are required because
              every change made in this browser is erased.
            </p>
          </div>
        </div>
        <DemoModePill className="shrink-0" />
      </section>

      {isLoading && !data ? (
        <LoadingSkeleton variant="detail" rows={6} label="Loading demo data information" />
      ) : error ? (
        <ErrorState error={error} onRetry={() => mutate()} />
      ) : data ? (
        <>
          <section className="rounded-xl border border-border bg-card" aria-label="Demo dataset information">
            <div className="flex items-start gap-3 border-b border-border px-5 py-4">
              <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <DatabaseBackup className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-foreground">Demo dataset</h2>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                  Live counts of every browser-local collection. The dataset version increments
                  whenever the seeded shape changes.
                </p>
              </div>
            </div>
            <div className="space-y-5 px-5 py-5">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <InfoTile
                  label="Demo data version"
                  value={<span className="font-mono">{data.dataVersion}</span>}
                  hint={`Seed ${data.seedVersion}`}
                />
                <InfoTile
                  label="Total records"
                  value={formatNumber(data.totalRecords)}
                  hint={`${data.collections.length} collections`}
                />
                <InfoTile
                  label="Storage"
                  value={data.persistent ? 'Browser localStorage' : 'In-memory only'}
                  hint={
                    data.persistent
                      ? `Namespace ${data.storageNamespace}:${data.dataVersion}:*`
                      : 'Private browsing or quota — data resets on reload'
                  }
                />
                <InfoTile
                  label="Snapshot generated"
                  value={formatDateTime(data.generatedAt)}
                  hint="Computed live from the in-browser repositories"
                />
              </div>

              <div>
                <h3 className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                  Collections · {data.collections.length}
                </h3>
                <ul className="mt-3 grid gap-x-6 gap-y-1.5 sm:grid-cols-2 lg:grid-cols-3">
                  {data.collections.map((collection) => (
                    <li
                      key={collection.name}
                      className="flex items-center justify-between gap-3 border-b border-border/60 py-1.5 text-sm"
                    >
                      <span className="min-w-0 truncate text-foreground">{collection.label}</span>
                      <span className="shrink-0 font-medium text-foreground tabular-nums">
                        {formatNumber(collection.count)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-border bg-card" aria-label="Demo data actions">
            <div className="border-b border-border px-5 py-4">
              <h2 className="text-sm font-semibold text-foreground">Demo data management</h2>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                Both actions are destructive and require confirmation. Every reset is recorded in
                the audit trail.
              </p>
            </div>
            <div className="grid gap-4 px-5 py-5 lg:grid-cols-2">
              <div className="flex flex-col gap-3 rounded-lg border border-border bg-muted/20 p-4">
                <div>
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <RotateCcw className="size-4 text-primary" aria-hidden="true" />
                    Restore original seed data
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    Re-applies the deterministic seed to every operational collection (campaigns,
                    beneficiaries, applications, verification, eligibility, inventory, packages,
                    distributions, fraud, complaints, notifications and audit logs). Workspace
                    accounts and system settings are preserved.
                  </p>
                </div>
                <div>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!canReset}
                    onClick={() => setPending('seed')}
                  >
                    <RotateCcw aria-hidden="true" />
                    Restore seed data
                  </Button>
                </div>
              </div>

              <div className="flex flex-col gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4">
                <div>
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <Trash2 className="size-4 text-destructive" aria-hidden="true" />
                    Reset all demo data
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    Clears every browser-local collection — including user accounts, system
                    settings and audit records — and rebuilds the original demo seed from scratch.
                    You are signed back in to the seeded administrator account.
                  </p>
                </div>
                <div>
                  <Button
                    variant="destructive"
                    size="sm"
                    disabled={!canReset}
                    onClick={() => setPending('all')}
                  >
                    <Trash2 aria-hidden="true" />
                    Reset all demo data
                  </Button>
                </div>
              </div>
            </div>
            {!canReset && (
              <p className="flex items-start gap-2 border-t border-border px-5 py-3 text-xs leading-relaxed text-muted-foreground">
                <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                The demo.reset permission is required to reset or restore demonstration data.
              </p>
            )}
          </section>
        </>
      ) : null}

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open && !busy) setPending(null)
        }}
        title={
          pending === 'all'
            ? 'Reset all demo data?'
            : 'Restore the original seed data?'
        }
        description={
          pending === 'all'
            ? `This clears every browser-local collection (including accounts, settings and audit logs) for version ${DATA_VERSION} and rebuilds the original seed. All changes made in this browser will be lost.`
            : 'Every operational collection returns to the deterministic seed. Workspace accounts and system settings are kept, but all other edits made in this browser will be lost.'
        }
        confirmLabel={pending === 'all' ? 'Reset all demo data' : 'Restore seed data'}
        destructive={pending === 'all'}
        loading={busy}
        onConfirm={handleConfirm}
      />
    </div>
  )
}
