'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import { Check, Loader2, PackagePlus, Pencil, Sparkles, TriangleAlert } from 'lucide-react'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import { ErrorState } from '@/components/shared/error-state'
import { FormSelect } from '@/components/shared/form-select'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { PageHeader } from '@/components/shared/page-header'
import { SectionPanel } from '@/components/shared/section-panel'
import { StatusBadge } from '@/components/shared/status-badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { InventorySubnav } from '@/components/inventory/inventory-subnav'
import {
  ReliefPackageItemsEditor,
  createEmptyLine,
  draftLineQuantity,
  summarisePackageDraft,
  usableQuantityOf,
  type PackageLineDraft,
} from '@/components/relief-packages/relief-package-items-editor'
import { PackageAvailabilityBadge } from '@/components/relief-packages/relief-package-status'
import { useIntakeRefresh } from '@/hooks/use-intake-refresh'
import { useServiceQuery } from '@/hooks/use-service-query'
import {
  MAX_PACKAGE_LINES,
  PACKAGE_DESCRIPTION_MAX_LENGTH,
  PACKAGE_NAME_MAX_LENGTH,
  RELIEF_PACKAGE_TEMPLATES,
} from '@/lib/constants/inventory'
import {
  CAMPAIGN_STATUS_META,
  INVENTORY_UNIT_LABELS,
  RELIEF_PACKAGE_STATUS_META,
} from '@/lib/constants/labels'
import { getErrorMessage, reliefPackageService } from '@/lib/services'
import {
  RELIEF_PACKAGE_STATUSES,
  type ReliefPackageCampaignLink,
  type ReliefPackageDetailData,
  type ReliefPackageFormOptions,
  type ReliefPackageInput,
  type ReliefPackageStatus,
} from '@/lib/types'
import { cn } from '@/lib/utils'
import { formatBdt, formatDate, formatNumber } from '@/lib/utils/format'

const TEMPLATE_CONTENTS: Record<string, Array<{ itemName: string; quantity: number }>> = {
  'Emergency Food Package': [
    { itemName: 'Rice (Miniket)', quantity: 25 },
    { itemName: 'Fortified Wheat Flour', quantity: 10 },
    { itemName: 'Soybean Oil (5L bottle)', quantity: 5 },
    { itemName: 'Lentil (Masoor Dal)', quantity: 5 },
    { itemName: 'High-energy Biscuits', quantity: 4 },
  ],
  'Flood Relief Package': [
    { itemName: 'Rice (Miniket)', quantity: 20 },
    { itemName: 'Water Purification Tablets', quantity: 6 },
    { itemName: 'Tarpaulin Sheet (12x16 ft)', quantity: 2 },
    { itemName: 'Rope 8mm (50m coil)', quantity: 2 },
    { itemName: 'Hand Sanitizer 250ml', quantity: 2 },
  ],
  'Family Hygiene Package': [
    { itemName: 'Family Hygiene Kit', quantity: 1 },
    { itemName: 'Hand Sanitizer 250ml', quantity: 3 },
    { itemName: 'Water Purification Tablets', quantity: 4 },
    { itemName: 'Plastic Water Container 20L', quantity: 1 },
  ],
  'Medical Support Package': [
    { itemName: 'First Aid Kit', quantity: 1 },
    { itemName: 'Oral Rehydration Salts', quantity: 10 },
    { itemName: 'Paracetamol 500mg (strip)', quantity: 6 },
    { itemName: 'Antibiotic Course Pack', quantity: 2 },
  ],
  'Winter Clothing Package': [
    { itemName: 'Winter Shawl', quantity: 2 },
    { itemName: 'Sweater (Children)', quantity: 2 },
    { itemName: 'Blanket (2.5 kg)', quantity: 2 },
    { itemName: 'Winter Jacket (Children)', quantity: 1 },
  ],
}

const STATUS_OPTIONS = RELIEF_PACKAGE_STATUSES.map((value) => ({
  value,
  label: RELIEF_PACKAGE_STATUS_META[value].label,
}))

function CampaignOption({
  campaign,
  selected,
  onToggle,
  disabled,
}: {
  campaign: ReliefPackageCampaignLink
  selected: boolean
  onToggle: () => void
  disabled?: boolean
}) {
  const meta = CAMPAIGN_STATUS_META[campaign.status]
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={selected}
      onClick={onToggle}
      disabled={disabled}
      className={cn(
        'flex w-full items-start gap-3 px-5 py-3 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset',
        selected ? 'bg-primary/5' : 'hover:bg-muted/40',
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-[4px] border transition-colors',
          selected ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-background',
        )}
      >
        {selected && <Check className="size-3" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-foreground">{campaign.title}</span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
          <span className="font-mono">{campaign.code}</span>
          <StatusBadge label={meta.label} tone={meta.tone} className="px-1.5 py-0 text-[10px]" />
          <span className="tabular-nums">
            {formatDate(campaign.startDate)} – {formatDate(campaign.endDate)}
          </span>
        </span>
      </span>
    </button>
  )
}

export function ReliefPackageFormView({ packageId }: { packageId?: string }) {
  const router = useRouter()
  const { actor } = useAuth()
  const refreshIntake = useIntakeRefresh()
  const isEdit = Boolean(packageId)

  const {
    data: options,
    error: optionsError,
    isLoading: optionsLoading,
    mutate: mutateOptions,
  } = useServiceQuery<ReliefPackageFormOptions>(
    actor ? ['package-options', actor.id] : null,
    () => reliefPackageService.getFormOptions(actor!),
  )

  const {
    data: existing,
    error: existingError,
    isLoading: existingLoading,
    mutate: mutateExisting,
  } = useServiceQuery<ReliefPackageDetailData>(
    actor && packageId ? ['relief-package', actor.id, packageId] : null,
    () => reliefPackageService.getDetail(actor!, packageId!),
  )

  const [initializedId, setInitializedId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [notes, setNotes] = useState('')
  const [status, setStatus] = useState<ReliefPackageStatus>('ACTIVE')
  const [campaignIds, setCampaignIds] = useState<string[]>([])
  const [lines, setLines] = useState<PackageLineDraft[]>(() => [createEmptyLine()])
  const [templateNote, setTemplateNote] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!isEdit && !packageId) {
      setInitializedId('new')
      return
    }
    if (!existing) return
    if (initializedId === existing.pkg.id) return
    const pkg = existing.pkg
    setName(pkg.name)
    setDescription(pkg.description)
    setNotes(pkg.notes)
    setStatus(pkg.status)
    setCampaignIds(pkg.campaignIds)
    setLines(
      pkg.items.length > 0
        ? pkg.items.map((line, index) => ({
            key: `line-${index}-${line.inventoryItemId}`,
            inventoryItemId: line.inventoryItemId,
            quantity: String(line.quantity),
          }))
        : [createEmptyLine()],
    )
    setInitializedId(pkg.id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEdit, packageId, existing, initializedId])

  const inventoryItems = options?.inventoryItems ?? []
  const campaignOptions = options?.campaigns ?? []
  const itemById = useMemo(
    () => new Map(inventoryItems.map((row) => [row.item.id, row])),
    [inventoryItems],
  )
  const summary = useMemo(() => summarisePackageDraft(lines, itemById), [lines, itemById])

  function applyTemplate(templateName: string, templateDescription: string) {
    setName(templateName)
    setDescription(templateDescription)
    setError(null)
    const contents = TEMPLATE_CONTENTS[templateName] ?? []
    const matched: PackageLineDraft[] = []
    contents.forEach((entry) => {
      const candidates = inventoryItems
        .filter((row) => row.item.name.toLowerCase() === entry.itemName.toLowerCase())
        .sort((a, b) => {
          const primaryDelta =
            Number(b.item.productKey === b.item.sku) - Number(a.item.productKey === a.item.sku)
          return primaryDelta || usableQuantityOf(b) - usableQuantityOf(a)
        })
      const chosen = candidates[0]
      if (chosen && !matched.some((line) => line.inventoryItemId === chosen.item.id)) {
        matched.push({
          key: `tpl-${chosen.item.id}`,
          inventoryItemId: chosen.item.id,
          quantity: String(entry.quantity),
        })
      }
    })
    setLines(matched.length > 0 ? matched : [createEmptyLine()])
    setTemplateNote(
      matched.length > 0
        ? `Loaded ${matched.length} item${matched.length === 1 ? '' : 's'} from the ${templateName} template. Review the quantities below.`
        : `Name and description filled from the ${templateName} template. Add items manually — matching stock items were not found.`,
    )
  }

  function toggleCampaign(id: string) {
    setCampaignIds((current) =>
      current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id],
    )
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!actor) return

    const trimmedName = name.trim()
    if (trimmedName.length < 3) {
      setError('Enter a package name of at least 3 characters.')
      return
    }
    if (lines.length === 0) {
      setError('Add at least one inventory item to the package.')
      return
    }
    if (lines.length > MAX_PACKAGE_LINES) {
      setError(`A package can contain up to ${MAX_PACKAGE_LINES} inventory items.`)
      return
    }
    const items: ReliefPackageInput['items'] = []
    const seen = new Set<string>()
    for (const line of lines) {
      if (!line.inventoryItemId) {
        setError('Select an inventory item for every line, or remove the empty line.')
        return
      }
      const row = itemById.get(line.inventoryItemId)
      if (!row) {
        setError('One of the selected inventory items no longer exists. Remove it and try again.')
        return
      }
      if (seen.has(line.inventoryItemId)) {
        setError(`"${row.item.name}" appears more than once. Combine it into a single quantity.`)
        return
      }
      const quantity = draftLineQuantity(line.quantity)
      if (quantity === null) {
        setError(
          `Enter a whole-number quantity greater than zero for "${row.item.name}".`,
        )
        return
      }
      seen.add(line.inventoryItemId)
      items.push({ inventoryItemId: line.inventoryItemId, quantity })
    }

    const payload: ReliefPackageInput = {
      name: trimmedName,
      description: description.trim(),
      notes: notes.trim(),
      status,
      campaignIds,
      items,
    }

    setError(null)
    setSubmitting(true)
    try {
      const result =
        isEdit && packageId
          ? await reliefPackageService.update(actor, packageId, payload)
          : await reliefPackageService.create(actor, payload)
      toast.success(isEdit ? 'Relief package updated' : 'Relief package created', {
        description: `${result.pkg.code} — ${result.pkg.name} · ${result.pkg.items.length} item${result.pkg.items.length === 1 ? '' : 's'} · estimated value ${formatBdt(result.row.estimatedValueBdt)}`,
      })
      await refreshIntake()
      router.push(`/relief-packages/${result.pkg.id}`)
    } catch (submitError) {
      const message = getErrorMessage(submitError)
      setError(message)
      toast.error(isEdit ? 'Could not update the package' : 'Could not create the package', {
        description: message,
      })
    } finally {
      setSubmitting(false)
    }
  }

  const cancelHref = isEdit && packageId ? `/relief-packages/${packageId}` : '/relief-packages'

  if (isEdit && existingLoading && !existing) {
    return (
      <div className="space-y-6">
        <InventorySubnav />
        <LoadingSkeleton variant="page" />
      </div>
    )
  }

  if (isEdit && existingError && !existing) {
    return (
      <div className="space-y-6">
        <InventorySubnav />
        <ErrorState error={existingError} onRetry={() => mutateExisting()} />
        <Link href="/relief-packages" className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}>
          Back to relief packages
        </Link>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <InventorySubnav />

      <PageHeader
        icon={isEdit ? Pencil : PackagePlus}
        title={isEdit ? 'Edit relief package' : 'Create relief package'}
        description={
          isEdit
            ? 'Update the package details, item quantities, campaign links and status. Availability is recalculated from current usable stock.'
            : 'Define a standard household package: add inventory items, set the quantity of each, link it to campaigns and review the estimated value.'
        }
        meta={
          existing ? (
            <span className="font-mono text-[11px] text-muted-foreground">{existing.pkg.code}</span>
          ) : undefined
        }
        actions={
          <Link href={cancelHref} className={cn(buttonVariants({ variant: 'outline' }))}>
            Cancel
          </Link>
        }
      />

      {optionsError && !options ? (
        <ErrorState error={optionsError} onRetry={() => mutateOptions()} />
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="space-y-4 lg:col-span-2">
              <SectionPanel
                title="Package details"
                description="The name, purpose and whether this package is currently enabled."
                bodyClassName="space-y-4 pt-4"
              >
                {!isEdit && (
                  <div className="space-y-2 rounded-xl border border-border bg-muted/30 p-3.5">
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                      <Sparkles className="size-3.5" aria-hidden="true" />
                      Start from a template
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {RELIEF_PACKAGE_TEMPLATES.map((template) => (
                        <button
                          key={template.name}
                          type="button"
                          onClick={() => applyTemplate(template.name, template.description)}
                          disabled={submitting}
                          className="rounded-full border border-border bg-card px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/30 hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:opacity-50"
                        >
                          {template.name}
                        </button>
                      ))}
                    </div>
                    {templateNote && (
                      <p className="text-xs leading-relaxed text-muted-foreground">{templateNote}</p>
                    )}
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="package-name">Package name</Label>
                  <Input
                    id="package-name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="e.g. Emergency Food Package"
                    maxLength={PACKAGE_NAME_MAX_LENGTH}
                    disabled={submitting}
                    aria-invalid={Boolean(error) || undefined}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="package-description">Description</Label>
                  <Textarea
                    id="package-description"
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    placeholder="What does one package provide and who is it for?"
                    rows={3}
                    maxLength={PACKAGE_DESCRIPTION_MAX_LENGTH}
                    disabled={submitting}
                  />
                  <p className="text-right text-[11px] text-muted-foreground tabular-nums">
                    {description.length} / {PACKAGE_DESCRIPTION_MAX_LENGTH}
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="package-status">Package status</Label>
                    <FormSelect
                      id="package-status"
                      value={status}
                      onValueChange={(value) => setStatus(value as ReliefPackageStatus)}
                      options={STATUS_OPTIONS}
                      disabled={submitting}
                    />
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      Disabled packages stay saved but are hidden from distribution planning.
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="package-notes">Internal notes</Label>
                    <Input
                      id="package-notes"
                      value={notes}
                      onChange={(event) => setNotes(event.target.value)}
                      placeholder="e.g. Sized for a household of five"
                      maxLength={300}
                      disabled={submitting}
                    />
                  </div>
                </div>
              </SectionPanel>

              <SectionPanel
                title="Package items"
                description="Add inventory items and configure the quantity each household receives in one package."
                bodyClassName="pt-4"
              >
                {optionsLoading && !options ? (
                  <LoadingSkeleton variant="form" rows={4} />
                ) : inventoryItems.length === 0 ? (
                  <p className="rounded-lg border border-warning/40 bg-warning/10 px-3.5 py-3 text-xs leading-relaxed text-foreground">
                    No inventory items are available yet. Add stock items in Inventory before
                    configuring a relief package.
                  </p>
                ) : (
                  <ReliefPackageItemsEditor
                    items={inventoryItems}
                    lines={lines}
                    onChange={setLines}
                    disabled={submitting}
                  />
                )}
              </SectionPanel>
            </div>

            <div className="space-y-4">
              <SectionPanel
                title="Package summary"
                description="Estimated value and stock availability update as you edit the items."
                bodyClassName="space-y-4 pt-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <PackageAvailabilityBadge availability={summary.availability} />
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {summary.itemCount} item{summary.itemCount === 1 ? '' : 's'}
                  </span>
                </div>
                <dl className="space-y-2.5 text-sm">
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-muted-foreground">Total units per package</dt>
                    <dd className="font-medium text-foreground tabular-nums">
                      {formatNumber(summary.totalUnits)}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-muted-foreground">Estimated value</dt>
                    <dd className="font-semibold text-foreground tabular-nums">
                      {formatBdt(summary.estimatedValueBdt)}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-muted-foreground">Buildable from usable stock</dt>
                    <dd className="font-medium text-foreground tabular-nums">
                      {formatNumber(summary.buildablePackages)} package
                      {summary.buildablePackages === 1 ? '' : 's'}
                    </dd>
                  </div>
                </dl>
                <p className="border-t border-border pt-3 text-[11px] leading-relaxed text-muted-foreground">
                  Estimated value = quantity × current unit cost for each item. Usable stock
                  excludes reserved, expired and disabled quantity.
                </p>
                {summary.shortages.length > 0 && (
                  <div className="space-y-2 rounded-lg border border-warning/40 bg-warning/10 px-3.5 py-3">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                      <TriangleAlert className="size-3.5 shrink-0" aria-hidden="true" />
                      Insufficient stock for one package
                    </p>
                    <ul className="space-y-1 text-[11px] leading-relaxed text-foreground">
                      {summary.shortages.map((shortage) => (
                        <li key={shortage.itemId} className="tabular-nums">
                          {shortage.name} — short by {formatNumber(shortage.shortfall)}{' '}
                          {shortage.unit} (needs {formatNumber(shortage.required)}, usable{' '}
                          {formatNumber(shortage.usable)})
                        </li>
                      ))}
                    </ul>
                    <p className="text-[11px] leading-relaxed text-muted-foreground">
                      You can still save the package; restock or adjust the items before
                      distributing.
                    </p>
                  </div>
                )}
              </SectionPanel>

              <SectionPanel
                title="Campaign associations"
                description="Link this package to the campaigns that will distribute it."
                bodyClassName="px-0 pb-0 pt-2"
              >
                {campaignOptions.length === 0 ? (
                  <p className="px-5 pb-4 text-sm text-muted-foreground">
                    No campaigns are available to link.
                  </p>
                ) : (
                  <>
                    <ul className="max-h-[26rem] divide-y divide-border overflow-y-auto">
                      {campaignOptions.map((campaign) => (
                        <li key={campaign.id}>
                          <CampaignOption
                            campaign={campaign}
                            selected={campaignIds.includes(campaign.id)}
                            onToggle={() => toggleCampaign(campaign.id)}
                            disabled={submitting}
                          />
                        </li>
                      ))}
                    </ul>
                    <p className="border-t border-border px-5 py-3 text-xs text-muted-foreground tabular-nums">
                      {campaignIds.length} campaign{campaignIds.length === 1 ? '' : 's'} selected
                    </p>
                  </>
                )}
              </SectionPanel>
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
            >
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
            <Link href={cancelHref} className={cn(buttonVariants({ variant: 'outline' }))}>
              Cancel
            </Link>
            <Button type="submit" disabled={submitting}>
              {submitting && <Loader2 className="animate-spin" aria-hidden="true" />}
              {submitting
                ? 'Saving…'
                : isEdit
                  ? 'Save changes'
                  : 'Create package'}
            </Button>
          </div>
        </form>
      )}
    </div>
  )
}
