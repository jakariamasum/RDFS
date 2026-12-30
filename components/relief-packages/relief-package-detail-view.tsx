'use client'

import Link from 'next/link'
import { useState } from 'react'
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Layers,
  Loader2,
  Package,
  Pencil,
  Power,
  RefreshCw,
  TriangleAlert,
  Wallet,
} from 'lucide-react'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { PageHeader } from '@/components/shared/page-header'
import { SectionPanel, SectionPanelLink } from '@/components/shared/section-panel'
import { StatCard, type StatCardTone } from '@/components/shared/stat-card'
import { StatusBadge } from '@/components/shared/status-badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { InventoryCategoryBadge, InventoryStockBadge } from '@/components/inventory/inventory-status'
import { InventorySubnav } from '@/components/inventory/inventory-subnav'
import {
  PackageAvailabilityBadge,
  PackageStatusBadge,
} from '@/components/relief-packages/relief-package-status'
import { useIntakeRefresh } from '@/hooks/use-intake-refresh'
import { useServiceQuery } from '@/hooks/use-service-query'
import {
  CAMPAIGN_STATUS_META,
  INVENTORY_UNIT_LABELS,
  PACKAGE_AVAILABILITY_META,
} from '@/lib/constants/labels'
import { hasPermission } from '@/lib/constants/permissions'
import {
  getErrorMessage,
  reliefPackageService,
  type PackageAvailabilityCheck,
} from '@/lib/services'
import type {
  PackageAvailabilityState,
  ReliefPackageDetailData,
  ReliefPackageStatus,
} from '@/lib/types'
import { cn } from '@/lib/utils'
import { formatBdt, formatDate, formatDateTime, formatNumber } from '@/lib/utils/format'

const AVAILABILITY_TONE: Record<PackageAvailabilityState, StatCardTone> = {
  AVAILABLE: 'success',
  PARTIAL: 'warning',
  UNAVAILABLE: 'danger',
}

export function ReliefPackageDetailView({ packageId }: { packageId: string }) {
  const { actor, user } = useAuth()
  const canManage = Boolean(user && hasPermission(user.role, 'packages.manage'))
  const refreshIntake = useIntakeRefresh()

  const { data, error, isLoading, mutate } = useServiceQuery<ReliefPackageDetailData>(
    actor ? ['relief-package', actor.id, packageId] : null,
    () => reliefPackageService.getDetail(actor!, packageId),
  )

  const [requested, setRequested] = useState('1')
  const [check, setCheck] = useState<PackageAvailabilityCheck | null>(null)
  const [checking, setChecking] = useState(false)
  const [checkError, setCheckError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const pkg = data?.pkg

  async function handleToggleStatus() {
    if (!actor || !pkg) return
    const next: ReliefPackageStatus = pkg.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
    setBusy(true)
    try {
      const result = await reliefPackageService.setStatus(actor, pkg.id, next)
      toast.success(next === 'ACTIVE' ? 'Relief package enabled' : 'Relief package disabled', {
        description: `${result.pkg.code} — ${result.pkg.name}`,
      })
      await refreshIntake()
    } catch (toggleError) {
      toast.error('Could not update the package status', {
        description: getErrorMessage(toggleError),
      })
    } finally {
      setBusy(false)
    }
  }

  async function handleCheckAvailability(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!actor) return
    const parsed = Number(requested)
    if (!Number.isInteger(parsed) || parsed < 1) {
      setCheckError('Enter a whole number of packages, at least 1.')
      return
    }
    if (parsed > 100_000) {
      setCheckError('Enter a number of packages up to 1,00,000.')
      return
    }
    setCheckError(null)
    setChecking(true)
    try {
      const result = await reliefPackageService.checkAvailability(actor, packageId, parsed)
      setCheck(result)
    } catch (availabilityError) {
      setCheckError(getErrorMessage(availabilityError))
      setCheck(null)
    } finally {
      setChecking(false)
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <InventorySubnav />
        <LoadingSkeleton variant="page" />
      </div>
    )
  }

  if (error && !data) {
    return (
      <div className="space-y-6">
        <InventorySubnav />
        <ErrorState error={error} onRetry={() => mutate()} />
        <Link href="/relief-packages" className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}>
          <ArrowLeft aria-hidden="true" />
          Back to relief packages
        </Link>
      </div>
    )
  }

  if (!data || !pkg) return null

  const shortageLines = data.lines.filter((line) => !line.sufficient)

  return (
    <div className="space-y-6">
      <InventorySubnav />

      <PageHeader
        icon={Package}
        title={pkg.name}
        description={
          pkg.description ||
          'No description has been recorded for this relief package yet.'
        }
        meta={
          <>
            <span className="font-mono text-[11px] text-muted-foreground">{pkg.code}</span>
            <PackageStatusBadge status={pkg.status} />
            <PackageAvailabilityBadge availability={data.availability} />
            <span className="text-xs text-muted-foreground tabular-nums">
              {data.itemCount} item{data.itemCount === 1 ? '' : 's'} ·{' '}
              {formatNumber(data.totalUnits)} units per package
            </span>
          </>
        }
        actions={
          <>
            <Link
              href="/relief-packages"
              className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }))}
            >
              <ArrowLeft aria-hidden="true" />
              All packages
            </Link>
            {canManage && (
              <>
                <Link
                  href={`/relief-packages/${pkg.id}/edit`}
                  className={cn(buttonVariants({ variant: 'outline' }))}
                >
                  <Pencil aria-hidden="true" />
                  Edit package
                </Link>
                <Button
                  variant={pkg.status === 'ACTIVE' ? 'outline' : 'default'}
                  onClick={handleToggleStatus}
                  disabled={busy}
                >
                  {busy ? (
                    <Loader2 className="animate-spin" aria-hidden="true" />
                  ) : (
                    <Power aria-hidden="true" />
                  )}
                  {busy ? 'Saving…' : pkg.status === 'ACTIVE' ? 'Disable' : 'Enable'}
                </Button>
              </>
            )}
          </>
        }
      />

      {pkg.status === 'INACTIVE' && (
        <div className="flex items-start gap-3 rounded-xl border border-border bg-muted/50 px-4 py-3">
          <Power className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <p className="text-sm leading-relaxed text-foreground">
            This relief package is disabled. It stays saved for reference but should not be used in
            distribution planning until it is enabled again.
          </p>
        </div>
      )}

      {data.availability !== 'AVAILABLE' && shortageLines.length > 0 && (
        <div
          className={cn(
            'flex items-start gap-3 rounded-xl border px-4 py-3',
            data.availability === 'UNAVAILABLE'
              ? 'border-destructive/30 bg-destructive/10'
              : 'border-warning/40 bg-warning/10',
          )}
        >
          <TriangleAlert
            className={cn(
              'mt-0.5 size-4 shrink-0',
              data.availability === 'UNAVAILABLE'
                ? 'text-destructive'
                : 'text-warning-foreground dark:text-warning',
            )}
            aria-hidden="true"
          />
          <div className="min-w-0 space-y-1.5">
            <p
              className={cn(
                'text-sm font-medium',
                data.availability === 'UNAVAILABLE' ? 'text-destructive' : 'text-foreground',
              )}
            >
              Insufficient inventory for one package — {shortageLines.length} item line
              {shortageLines.length === 1 ? '' : 's'} short of usable stock.
            </p>
            <ul className="space-y-1 text-xs leading-relaxed text-foreground">
              {shortageLines.map((line) => (
                <li key={line.inventoryItemId} className="tabular-nums">
                  <Link
                    href={`/inventory/items/${line.inventoryItemId}`}
                    className="font-medium hover:underline"
                  >
                    {line.name}
                  </Link>{' '}
                  — needs {formatNumber(line.quantity)}{' '}
                  {line.unit ? INVENTORY_UNIT_LABELS[line.unit] : ''}, usable stock{' '}
                  {formatNumber(line.usableQuantity)} (short by {formatNumber(line.shortfall)})
                  {line.stockState === 'EXPIRED' && ' · batch expired'}
                  {!line.itemActive && ' · item disabled'}
                </li>
              ))}
            </ul>
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Restock, transfer stock or record an adjustment so the package can be built before
              linking it to a distribution.
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Estimated package value"
          value={formatBdt(data.totalValueBdt)}
          icon={Wallet}
          hint="Per package at current unit cost"
        />
        <StatCard
          label="Items per package"
          value={data.itemCount}
          icon={Layers}
          hint={`${formatNumber(data.totalUnits)} units in total`}
        />
        <StatCard
          label="Buildable now"
          value={formatNumber(data.buildablePackages)}
          icon={Package}
          tone={data.buildablePackages > 0 ? 'success' : 'danger'}
          hint="From current usable stock"
        />
        <StatCard
          label="Stock availability"
          value={PACKAGE_AVAILABILITY_META[data.availability].label}
          icon={data.availability === 'AVAILABLE' ? CheckCircle2 : TriangleAlert}
          tone={AVAILABILITY_TONE[data.availability]}
          hint={
            data.shortageCount === 0
              ? 'Every item has enough usable stock'
              : `${data.shortageCount} item line${data.shortageCount === 1 ? '' : 's'} short for one package`
          }
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <SectionPanel
            title="Package items"
            description="Inventory items and the quantity a household receives in one package, checked against current usable stock."
            action={<SectionPanelLink href="/inventory/items">Inventory items</SectionPanelLink>}
            bodyClassName="px-0 pb-0 pt-2"
          >
            {data.lines.length === 0 ? (
              <EmptyState
                icon={Package}
                title="No items configured for this package"
                description="Add inventory items and quantities so the package can be built and checked against stock."
                compact
                action={
                  canManage ? (
                    <Link
                      href={`/relief-packages/${pkg.id}/edit`}
                      className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
                    >
                      <Pencil aria-hidden="true" />
                      Edit package
                    </Link>
                  ) : undefined
                }
              />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <Table>
                    <caption className="sr-only">Items in {pkg.name}</caption>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="min-w-[220px] pl-5">Item</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead className="text-right">Qty per package</TableHead>
                        <TableHead className="text-right">Unit cost</TableHead>
                        <TableHead className="text-right">Line value</TableHead>
                        <TableHead className="min-w-[140px] text-right">Usable stock</TableHead>
                        <TableHead className="min-w-[140px] pr-5">Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.lines.map((line) => {
                        const unitLabel = line.unit ? INVENTORY_UNIT_LABELS[line.unit] : ''
                        return (
                          <TableRow
                            key={line.inventoryItemId}
                            className={line.sufficient ? undefined : 'bg-destructive/5'}
                          >
                            <TableCell className="align-top pl-5 whitespace-normal">
                              <Link
                                href={`/inventory/items/${line.inventoryItemId}`}
                                className="text-sm font-medium text-foreground hover:text-primary hover:underline"
                              >
                                {line.name}
                              </Link>
                              <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                                {line.sku}
                              </p>
                              {line.warehouse && (
                                <p className="mt-0.5 text-[11px] text-muted-foreground">
                                  {line.warehouse}
                                </p>
                              )}
                            </TableCell>
                            <TableCell className="align-top">
                              {line.category ? (
                                <InventoryCategoryBadge category={line.category} />
                              ) : (
                                <span className="text-xs text-muted-foreground">—</span>
                              )}
                            </TableCell>
                            <TableCell className="align-top text-right text-sm font-medium whitespace-nowrap text-foreground tabular-nums">
                              {formatNumber(line.quantity)} {unitLabel}
                            </TableCell>
                            <TableCell className="align-top text-right text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                              {formatBdt(line.unitCostBdt)}
                            </TableCell>
                            <TableCell className="align-top text-right text-sm whitespace-nowrap text-foreground tabular-nums">
                              {formatBdt(line.lineValueBdt)}
                            </TableCell>
                            <TableCell className="align-top text-right whitespace-nowrap">
                              <p className="text-sm text-foreground tabular-nums">
                                {formatNumber(line.usableQuantity)} {unitLabel}
                              </p>
                              <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                                {formatNumber(line.onHand)} on hand · {formatNumber(line.reserved)}{' '}
                                reserved
                              </p>
                            </TableCell>
                            <TableCell className="align-top pr-5 whitespace-normal">
                              {line.stockState ? (
                                <InventoryStockBadge state={line.stockState} />
                              ) : (
                                <StatusBadge label="Removed item" tone="neutral" />
                              )}
                              {!line.sufficient && (
                                <p className="mt-1 text-[11px] font-medium text-destructive tabular-nums">
                                  Short by {formatNumber(line.shortfall)} {unitLabel}
                                </p>
                              )}
                              {line.sufficient && line.maxBuildable > 0 && (
                                <p className="mt-1 text-[11px] text-muted-foreground tabular-nums">
                                  Covers {formatNumber(line.maxBuildable)} package
                                  {line.maxBuildable === 1 ? '' : 's'}
                                </p>
                              )}
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-5 py-3.5">
                  <p className="text-xs text-muted-foreground">
                    Estimate uses current unit cost of each inventory item.
                  </p>
                  <p className="text-sm font-semibold text-foreground tabular-nums">
                    Estimated package value {formatBdt(data.totalValueBdt)}
                  </p>
                </div>
              </>
            )}
          </SectionPanel>

          <SectionPanel
            title="Campaign associations"
            description="Campaigns that use this package for distribution."
            action={
              canManage ? (
                <SectionPanelLink href={`/relief-packages/${pkg.id}/edit`}>
                  Manage links
                </SectionPanelLink>
              ) : undefined
            }
            bodyClassName="px-0 pb-0 pt-2"
          >
            {data.campaigns.length === 0 ? (
              <EmptyState
                icon={ClipboardList}
                title="Not linked to any campaign yet"
                description="Associate this package with a campaign so it can be used when planning distributions."
                compact
                action={
                  canManage ? (
                    <Link
                      href={`/relief-packages/${pkg.id}/edit`}
                      className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
                    >
                      Link a campaign
                    </Link>
                  ) : undefined
                }
              />
            ) : (
              <ul className="divide-y divide-border">
                {data.campaigns.map((campaign) => {
                  const meta = CAMPAIGN_STATUS_META[campaign.status]
                  return (
                    <li
                      key={campaign.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"
                    >
                      <div className="min-w-0">
                        <Link
                          href={`/campaigns/${campaign.id}`}
                          className="text-sm font-medium text-foreground hover:text-primary hover:underline"
                        >
                          {campaign.title}
                        </Link>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          <span className="font-mono">{campaign.code}</span> ·{' '}
                          {formatDate(campaign.startDate)} – {formatDate(campaign.endDate)}
                        </p>
                      </div>
                      <StatusBadge label={meta.label} tone={meta.tone} />
                    </li>
                  )
                })}
              </ul>
            )}
          </SectionPanel>
        </div>

        <div className="space-y-4">
          <SectionPanel
            title="Check available inventory"
            description="Test how many packages current usable stock can support before scheduling a distribution."
            bodyClassName="space-y-4 pt-4"
          >
            <p className="rounded-lg border border-border bg-muted/40 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground">
              Current usable stock covers{' '}
              <span className="font-semibold text-foreground tabular-nums">
                {formatNumber(data.buildablePackages)} package
                {data.buildablePackages === 1 ? '' : 's'}
              </span>
              . Usable stock excludes reserved, expired and disabled quantity.
            </p>

            <form onSubmit={handleCheckAvailability} className="space-y-2" noValidate>
              <Label htmlFor="availability-units">Packages to build</Label>
              <div className="flex items-center gap-2">
                <Input
                  id="availability-units"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  step={1}
                  value={requested}
                  onChange={(event) => setRequested(event.target.value)}
                  disabled={checking}
                  className="w-28 tabular-nums"
                  aria-invalid={Boolean(checkError) || undefined}
                />
                <Button type="submit" variant="outline" disabled={checking}>
                  {checking ? (
                    <Loader2 className="animate-spin" aria-hidden="true" />
                  ) : (
                    <RefreshCw aria-hidden="true" />
                  )}
                  {checking ? 'Checking…' : 'Check stock'}
                </Button>
              </div>
              {checkError && (
                <p role="alert" className="text-xs text-destructive">
                  {checkError}
                </p>
              )}
            </form>

            {check && (
              <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <PackageAvailabilityBadge availability={check.availability} />
                  <span className="text-xs text-muted-foreground tabular-nums">
                    For {formatNumber(check.requestedPackages)} package
                    {check.requestedPackages === 1 ? '' : 's'}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-foreground">
                  {check.shortageCount === 0 ? (
                    <>
                      Usable stock covers <span className="font-semibold">all {formatNumber(check.requestedPackages)} package{check.requestedPackages === 1 ? '' : 's'}</span>.
                    </>
                  ) : (
                    <>
                      <span className="font-semibold">{check.shortageCount} item line{check.shortageCount === 1 ? '' : 's'}</span>{' '}
                      {check.shortageCount === 1 ? 'is' : 'are'} short for{' '}
                      {formatNumber(check.requestedPackages)} package
                      {check.requestedPackages === 1 ? '' : 's'}. Current stock can still build{' '}
                      {formatNumber(check.buildablePackages)}.
                    </>
                  )}
                </p>
                <ul className="divide-y divide-border/70">
                  {check.lines.map((line) => (
                    <li
                      key={line.inventoryItemId}
                      className="flex items-start justify-between gap-3 py-2 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p
                          className={cn(
                            'text-xs font-medium',
                            line.sufficient ? 'text-foreground' : 'text-destructive',
                          )}
                        >
                          {line.name}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                          Needs {formatNumber(line.requiredQuantity)}{' '}
                          {line.unit ? INVENTORY_UNIT_LABELS[line.unit] : ''} ({formatNumber(line.requiredPerPackage)} ×{' '}
                          {formatNumber(check.requestedPackages)})
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p
                          className={cn(
                            'text-xs font-medium tabular-nums',
                            line.sufficient ? 'text-success' : 'text-destructive',
                          )}
                        >
                          {line.sufficient ? (
                            <span className="inline-flex items-center gap-1">
                              <CheckCircle2 className="size-3.5" aria-hidden="true" />
                              {formatNumber(line.usableQuantity)} usable
                            </span>
                          ) : (
                            `Short by ${formatNumber(line.shortfall)}`
                          )}
                        </p>
                        {!line.sufficient && (
                          <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                            {formatNumber(line.usableQuantity)} usable
                          </p>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </SectionPanel>

          <SectionPanel
            title="Package details"
            description="Record information for this relief package."
            bodyClassName="space-y-4 pt-4"
          >
            <dl className="space-y-3.5">
              <div>
                <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                  Internal notes
                </dt>
                <dd className="mt-1 text-sm leading-relaxed text-foreground">
                  {pkg.notes || 'No internal notes recorded.'}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                  Created
                </dt>
                <dd className="mt-1 text-sm leading-relaxed text-foreground">
                  {formatDateTime(pkg.createdAt)}
                  <span className="block text-xs text-muted-foreground">by {pkg.createdByName}</span>
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                  Last updated
                </dt>
                <dd className="mt-1 text-sm leading-relaxed text-foreground">
                  {formatDateTime(pkg.updatedAt)}
                  <span className="block text-xs text-muted-foreground">by {pkg.updatedByName}</span>
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                  Linked campaigns
                </dt>
                <dd className="mt-1 text-sm leading-relaxed text-foreground tabular-nums">
                  {data.campaigns.length === 0
                    ? 'Not linked'
                    : `${data.campaigns.length} campaign${data.campaigns.length === 1 ? '' : 's'}`}
                </dd>
              </div>
            </dl>
          </SectionPanel>
        </div>
      </div>
    </div>
  )
}
