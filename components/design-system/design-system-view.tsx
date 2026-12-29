'use client'

import {
  Boxes,
  CircleCheck,
  ClipboardList,
  Clock,
  FileText,
  PackageCheck,
  Pencil,
  Plus,
  ShieldAlert,
  Trash2,
  Users,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'

import { ActivityTimeline, type ActivityTimelineItem } from '@/components/shared/activity-timeline'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import {
  DataTable,
  type DataTableColumn,
  type DataTableSort,
} from '@/components/shared/data-table'
import {
  DateRangePicker,
  EMPTY_DATE_RANGE,
  type DateRange,
} from '@/components/shared/date-range-picker'
import { DetailDrawer } from '@/components/shared/detail-drawer'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { FileUpload } from '@/components/shared/file-upload'
import { FilterPopover } from '@/components/shared/filter-popover'
import { FormDialog } from '@/components/shared/form-dialog'
import { FormSelect } from '@/components/shared/form-select'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { PageHeader } from '@/components/shared/page-header'
import { Pagination } from '@/components/shared/pagination'
import { SearchInput } from '@/components/shared/search-input'
import { StatCard } from '@/components/shared/stat-card'
import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  CAMPAIGN_CATEGORY_LABELS,
  CAMPAIGN_STATUS_META,
  PRIORITY_META,
  type Tone,
} from '@/lib/constants/labels'
import {
  CAMPAIGN_CATEGORIES,
  CAMPAIGN_STATUSES,
  PRIORITIES,
  type CampaignCategory,
  type CampaignStatus,
  type Priority,
} from '@/lib/types'
import { formatDate } from '@/lib/utils/format'
import { cn } from '@/lib/utils'

function Section({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: React.ReactNode
}) {
  return (
    <section className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-base font-semibold text-foreground">{title}</h2>
        {description && (
          <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground text-pretty">
            {description}
          </p>
        )}
      </div>
      {children}
    </section>
  )
}

function Panel({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn('rounded-xl border border-border bg-card p-5', className)}>{children}</div>
  )
}

const SWATCHES = [
  { name: 'Primary · Emerald', token: '--primary', className: 'bg-primary text-primary-foreground' },
  { name: 'Navy · Secondary', token: '--navy', className: 'bg-navy text-navy-foreground' },
  { name: 'Canvas', token: '--background', className: 'border border-border bg-background text-foreground' },
  { name: 'Card', token: '--card', className: 'border border-border bg-card text-card-foreground' },
  { name: 'Muted', token: '--muted', className: 'bg-muted text-muted-foreground' },
  { name: 'Success', token: '--success', className: 'bg-success text-success-foreground' },
  { name: 'Warning', token: '--warning', className: 'bg-warning text-warning-foreground' },
  { name: 'Destructive', token: '--destructive', className: 'bg-destructive text-destructive-foreground' },
  { name: 'Info', token: '--info', className: 'bg-info text-info-foreground' },
]

const BADGE_TONES: Array<{ label: string; tone: Tone }> = [
  { label: 'Verified', tone: 'success' },
  { label: 'Pending verification', tone: 'warning' },
  { label: 'High risk', tone: 'danger' },
  { label: 'Under review', tone: 'info' },
  { label: 'Draft', tone: 'navy' },
  { label: 'Archived', tone: 'neutral' },
]

const TIMELINE_ITEMS: ActivityTimelineItem[] = [
  {
    id: 't1',
    title: 'Campaign activated',
    description: 'Winter Relief — Kurigram Chars moved from draft to active.',
    timestamp: '2026-12-28T09:30:00.000Z',
    actor: 'Sabina Akter',
    icon: CircleCheck,
    tone: 'success',
  },
  {
    id: 't2',
    title: 'Beneficiary household verified',
    description: 'Rahima Begum (BEN-2026-0114) passed field verification with a score of 86.',
    timestamp: '2026-12-27T13:15:00.000Z',
    actor: 'Jahangir Alam',
    icon: Users,
    tone: 'info',
  },
  {
    id: 't3',
    title: 'Fraud alert raised',
    description: 'Possible duplicate NID detected in the Satkhira district batch.',
    timestamp: '2026-12-26T17:40:00.000Z',
    actor: 'System',
    icon: ShieldAlert,
    tone: 'danger',
  },
  {
    id: 't4',
    title: 'Inventory line updated',
    description: 'Food parcel stock at Rangpur depot adjusted to 1,240 packs.',
    timestamp: '2026-12-24T08:05:00.000Z',
    actor: 'Nusrat Jahan',
    icon: Pencil,
    tone: 'warning',
  },
]

const DEMO_ROWS: Array<{
  id: string
  title: string
  code: string
  category: CampaignCategory
  status: CampaignStatus
  priority: Priority
  owner: string
  updatedAt: string
}> = [
  { id: 'c1', title: 'Winter Relief — Kurigram Chars', code: 'RD-2026-004', category: 'WINTER_RELIEF', status: 'ACTIVE', priority: 'HIGH', owner: 'Sabina Akter', updatedAt: '2026-12-28' },
  { id: 'c2', title: 'Flood Recovery — Satkhira', code: 'RD-2026-011', category: 'SHELTER', status: 'ACTIVE', priority: 'CRITICAL', owner: 'Jahangir Alam', updatedAt: '2026-12-27' },
  { id: 'c3', title: 'School Meals — Bandarban', code: 'RD-2026-018', category: 'FOOD_SECURITY', status: 'PAUSED', priority: 'MEDIUM', owner: 'Nusrat Jahan', updatedAt: '2026-12-23' },
  { id: 'c4', title: 'Clean Water — Sundarbans', code: 'RD-2026-021', category: 'WATER_SANITATION', status: 'ACTIVE', priority: 'HIGH', owner: 'Sabina Akter', updatedAt: '2026-12-21' },
  { id: 'c5', title: 'Mobile Health Camps — Sylhet', code: 'RD-2026-026', category: 'HEALTHCARE', status: 'DRAFT', priority: 'MEDIUM', owner: 'Jahangir Alam', updatedAt: '2026-12-19' },
  { id: 'c6', title: 'Winter Blankets — Rangpur', code: 'RD-2026-029', category: 'WINTER_RELIEF', status: 'COMPLETED', priority: 'LOW', owner: 'Nusrat Jahan', updatedAt: '2026-12-16' },
  { id: 'c7', title: 'Learning Kits — Cox’s Bazar', code: 'RD-2026-033', category: 'EDUCATION', status: 'DRAFT', priority: 'LOW', owner: 'Sabina Akter', updatedAt: '2026-12-12' },
  { id: 'c8', title: 'Multipurpose Cash — Khulna', code: 'RD-2026-037', category: 'MULTIPURPOSE', status: 'COMPLETED', priority: 'MEDIUM', owner: 'Jahangir Alam', updatedAt: '2026-12-08' },
]

const DEMO_COLUMNS: DataTableColumn<(typeof DEMO_ROWS)[number]>[] = [
  {
    id: 'title',
    header: 'Campaign',
    sortKey: 'title',
    className: 'min-w-[240px] whitespace-normal',
    cell: (row) => (
      <>
        <p className="text-sm font-medium text-foreground">{row.title}</p>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
          <span className="font-mono text-[11px]">{row.code}</span>
          <span aria-hidden="true">·</span>
          <span>{CAMPAIGN_CATEGORY_LABELS[row.category]}</span>
        </p>
      </>
    ),
  },
  {
    id: 'status',
    header: 'Status',
    cell: (row) => {
      const meta = CAMPAIGN_STATUS_META[row.status]
      return <StatusBadge label={meta.label} tone={meta.tone} />
    },
  },
  {
    id: 'priority',
    header: 'Priority',
    cell: (row) => {
      const meta = PRIORITY_META[row.priority]
      return <StatusBadge label={meta.label} tone={meta.tone} />
    },
  },
  {
    id: 'owner',
    header: 'Owner',
    className: 'text-sm whitespace-nowrap text-foreground',
    cell: (row) => row.owner,
  },
  {
    id: 'updated',
    header: 'Updated',
    sortKey: 'updatedAt',
    className: 'text-xs whitespace-nowrap text-muted-foreground tabular-nums',
    cell: (row) => formatDate(row.updatedAt),
  },
]

export function DesignSystemView() {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<CampaignStatus | 'ALL'>('ALL')
  const [priority, setPriority] = useState<Priority | 'ALL'>('ALL')
  const [dateRange, setDateRange] = useState<DateRange>(EMPTY_DATE_RANGE)
  const [sort, setSort] = useState<DataTableSort>({ key: 'updatedAt', direction: 'desc' })
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(5)

  const [confirmOpen, setConfirmOpen] = useState(false)
  const [formOpen, setFormOpen] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [demoCategory, setDemoCategory] = useState<CampaignCategory>('FOOD_SECURITY')
  const [files, setFiles] = useState<File[]>([])

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase()
    return DEMO_ROWS.filter((row) => {
      if (
        query &&
        ![row.title, row.code, row.owner].join(' ').toLowerCase().includes(query)
      ) {
        return false
      }
      if (status !== 'ALL' && row.status !== status) return false
      if (priority !== 'ALL' && row.priority !== priority) return false
      if (dateRange.from && row.updatedAt < dateRange.from) return false
      if (dateRange.to && row.updatedAt > dateRange.to) return false
      return true
    }).sort((a, b) => {
      const direction = sort.direction === 'asc' ? 1 : -1
      if (sort.key === 'title') return a.title.localeCompare(b.title) * direction
      return a.updatedAt.localeCompare(b.updatedAt) * direction
    })
  }, [search, status, priority, dateRange, sort])

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const pagedRows = filteredRows.slice((safePage - 1) * pageSize, safePage * pageSize)
  const activeFilterCount =
    (status !== 'ALL' ? 1 : 0) +
    (priority !== 'ALL' ? 1 : 0) +
    (dateRange.from || dateRange.to ? 1 : 0)

  function handleSort(key: string) {
    setSort((current) =>
      current.key === key
        ? { key, direction: current.direction === 'asc' ? 'desc' : 'asc' }
        : { key, direction: key === 'title' ? 'asc' : 'desc' },
    )
    setPage(1)
  }

  function clearTableFilters() {
    setStatus('ALL')
    setPriority('ALL')
    setDateRange(EMPTY_DATE_RANGE)
    setSearch('')
    setPage(1)
  }

  return (
    <div className="space-y-10">
      <PageHeader
        icon={Boxes}
        title="Design system"
        description="ReliefCare’s shared UI foundation: semantic tokens, layout primitives and reusable components every module composes from. Every control below is live."
        meta={
          <>
            <span className="rounded-full border border-primary/25 bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary">
              Phase 02
            </span>
            <span className="text-xs text-muted-foreground">
              Emerald · Navy · Soft neutral canvas · Public Sans
            </span>
          </>
        }
      />

      <Section
        title="Brand & tokens"
        description="Colour is defined once as semantic tokens in globals.css and consumed through Tailwind utilities. Light and dark themes share the same component APIs."
      >
        <Panel>
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {SWATCHES.map((swatch) => (
              <div key={swatch.token} className="overflow-hidden rounded-lg border border-border">
                <div className={cn('flex h-16 items-end p-2', swatch.className)}>
                  <span className="text-[11px] font-medium">Aa</span>
                </div>
                <div className="bg-card px-2.5 py-2">
                  <p className="text-xs font-medium text-foreground">{swatch.name}</p>
                  <p className="font-mono text-[10.5px] text-muted-foreground">{swatch.token}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 grid gap-6 border-t border-border pt-6 lg:grid-cols-2">
            <div className="space-y-2.5">
              <p className="text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                Typography
              </p>
              <p className="text-2xl font-semibold tracking-tight text-foreground">
                Public Sans — headings &amp; interface
              </p>
              <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
                Body copy stays at 14px with relaxed leading. Codepoints, campaign codes and
                amounts use Geist Mono or tabular figures for alignment.
              </p>
              <p className="font-mono text-sm text-foreground">
                RD-2026-004 · NID 1990 1234 5678 · Tk 1,25,000
              </p>
            </div>
            <div className="space-y-3">
              <p className="text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                Buttons
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Button>Primary</Button>
                <Button variant="secondary">Secondary</Button>
                <Button variant="outline">Outline</Button>
                <Button variant="ghost">Ghost</Button>
                <Button variant="destructive">Destructive</Button>
                <Button variant="link">Link</Button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm">Small</Button>
                <Button size="lg">Large</Button>
                <Button size="icon" aria-label="Add item">
                  <Plus aria-hidden="true" />
                </Button>
              </div>
            </div>
          </div>
        </Panel>
      </Section>

      <Section
        title="Stat cards"
        description="Summary metrics share one API: label, value, hint, icon, semantic tone, optional trend and deep link."
      >
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Active campaigns"
            value="6"
            hint="12 campaigns in the portfolio"
            icon={ClipboardList}
            href="/campaigns"
            linkLabel="Open campaigns"
          />
          <StatCard
            label="Verified beneficiaries"
            value="29"
            hint="60% of 48 registered households"
            icon={Users}
            tone="success"
            trend={{ direction: 'up', label: '+4 this week', tone: 'success' }}
          />
          <StatCard
            label="Aid delivered · last 30 days"
            value="Tk 42.5 L"
            hint="91 household deliveries recorded"
            icon={PackageCheck}
            tone="navy"
          />
          <StatCard
            label="Open fraud alerts"
            value="7"
            hint="2 critical · 5 awaiting triage"
            icon={ShieldAlert}
            tone="danger"
            trend={{ direction: 'down', label: '-2 vs last week', tone: 'success' }}
          />
        </div>
      </Section>

      <Section
        title="Status badges"
        description="StatusBadge maps domain statuses to semantic tones with a colour dot, never relying on colour alone."
      >
        <Panel className="flex flex-wrap items-center gap-2">
          {BADGE_TONES.map((badge) => (
            <StatusBadge key={badge.label} label={badge.label} tone={badge.tone} />
          ))}
          <StatusBadge label="Plain label" tone="info" withDot={false} />
        </Panel>
      </Section>

      <Section
        title="Data table, search, filters & pagination"
        description="SearchInput, FilterPopover, DateRangePicker, DataTable and Pagination share a consistent API. Sorting, filtering, search and paging below all run against a local demo dataset."
      >
        <section className="rounded-xl border border-border bg-card" aria-label="Data table demo">
          <div className="flex flex-col gap-3 border-b border-border p-4 lg:flex-row lg:items-center">
            <SearchInput
              value={search}
              onChange={(value) => {
                setSearch(value)
                setPage(1)
              }}
              placeholder="Search campaign, code or owner…"
              ariaLabel="Search demo campaigns"
              containerClassName="w-full lg:max-w-[280px]"
            />
            <FilterPopover
              title="Filter demo campaigns"
              activeCount={activeFilterCount}
              filters={[
                {
                  key: 'status',
                  label: 'Status',
                  value: status,
                  options: [
                    { value: 'ALL', label: 'All statuses' },
                    ...CAMPAIGN_STATUSES.map((value) => ({
                      value,
                      label: CAMPAIGN_STATUS_META[value].label,
                    })),
                  ],
                  onChange: (value) => {
                    setStatus(value as CampaignStatus | 'ALL')
                    setPage(1)
                  },
                },
                {
                  key: 'priority',
                  label: 'Priority',
                  value: priority,
                  options: [
                    { value: 'ALL', label: 'All priorities' },
                    ...PRIORITIES.map((value) => ({
                      value,
                      label: PRIORITY_META[value].label,
                    })),
                  ],
                  onChange: (value) => {
                    setPriority(value as Priority | 'ALL')
                    setPage(1)
                  },
                },
              ]}
              onClear={clearTableFilters}
            />
            <DateRangePicker
              value={dateRange}
              onChange={(range) => {
                setDateRange(range)
                setPage(1)
              }}
              ariaLabel="Filter by last updated"
              placeholder="Any update date"
            />
          </div>

          <DataTable
            columns={DEMO_COLUMNS}
            rows={pagedRows}
            getRowId={(row) => row.id}
            caption="Demo campaigns"
            sort={sort}
            onSortChange={handleSort}
            empty={
              <EmptyState
                icon={ClipboardList}
                title="No demo campaigns match these filters"
                description="Adjust the search, status, priority or date range to see more rows."
                action={
                  <Button variant="outline" size="sm" onClick={clearTableFilters}>
                    Clear filters
                  </Button>
                }
              />
            }
            footer={
              <Pagination
                page={safePage}
                pageSize={pageSize}
                total={filteredRows.length}
                totalPages={totalPages}
                itemLabel="campaigns"
                onPageChange={setPage}
                onPageSizeChange={(size) => {
                  setPageSize(size)
                  setPage(1)
                }}
              />
            }
          />
        </section>
      </Section>

      <Section
        title="Feedback & loading states"
        description="Empty, error and loading states are first-class components so every module behaves consistently."
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel className="p-0">
            <EmptyState
              icon={Boxes}
              compact
              title="No inventory lines found"
              description="Try a different warehouse or clear the filters to browse all stock."
              action={
                <Button variant="outline" size="sm" onClick={() => toast.info('Empty-state action')}>
                  Clear filters
                </Button>
              }
            />
          </Panel>
          <ErrorState
            title="We couldn’t load this data"
            description="The demo service returned a simulated error. Your data is safe — retry to reconnect."
            onRetry={() => toast.info('Retry requested')}
          />
          <Panel className="lg:col-span-2">
            <p className="mb-3 text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
              LoadingSkeleton · table
            </p>
            <LoadingSkeleton variant="table" rows={4} columns={5} />
          </Panel>
          <Panel>
            <p className="mb-3 text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
              LoadingSkeleton · form
            </p>
            <LoadingSkeleton variant="form" rows={4} />
          </Panel>
          <Panel>
            <p className="mb-3 text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
              LoadingSkeleton · list
            </p>
            <LoadingSkeleton variant="list" rows={4} />
          </Panel>
        </div>
      </Section>

      <Section
        title="Activity timeline"
        description="A single component for audit feeds, verification history and delivery milestones."
      >
        <Panel>
          <ActivityTimeline items={TIMELINE_ITEMS} />
        </Panel>
      </Section>

      <Section
        title="Dialogs & drawers"
        description="ConfirmDialog for destructive intent, FormDialog for create/edit flows and DetailDrawer for record inspection with a sticky action footer."
      >
        <Panel className="flex flex-wrap gap-2">
          <Button variant="destructive" onClick={() => setConfirmOpen(true)}>
            <Trash2 aria-hidden="true" />
            Confirm dialog
          </Button>
          <Button variant="outline" onClick={() => setFormOpen(true)}>
            <Pencil aria-hidden="true" />
            Form dialog
          </Button>
          <Button variant="outline" onClick={() => setDrawerOpen(true)}>
            <FileText aria-hidden="true" />
            Detail drawer
          </Button>
        </Panel>
      </Section>

      <Section
        title="File upload"
        description="Drag-and-drop upload field with type, size and count validation, built for verification documents and evidence attachments."
      >
        <Panel className="max-w-2xl">
          <FileUpload
            value={files}
            onChange={setFiles}
            accept=".pdf,image/*"
            maxSizeMb={5}
            maxFiles={3}
            hint="Attach verification documents (PDF or image, up to 5 MB each)."
          />
        </Panel>
      </Section>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Delete this campaign?"
        description="The campaign and its linked draft records will be permanently removed. This cannot be undone."
        confirmLabel="Delete campaign"
        destructive
        onConfirm={() => {
          setConfirmOpen(false)
          toast.success('Demo action confirmed')
        }}
      />

      <FormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        title="New relief campaign"
        description="Example FormDialog usage with shared inputs, selects and footer states."
        submitLabel="Create campaign"
        submittingLabel="Creating…"
        size="md"
        onSubmit={(event) => {
          event.preventDefault()
          setFormOpen(false)
          toast.success('Demo form submitted')
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="demo-campaign-title">Title</Label>
          <Input id="demo-campaign-title" placeholder="e.g. Winter Relief Drive — Kurigram" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="demo-campaign-category">Category</Label>
          <FormSelect
            id="demo-campaign-category"
            value={demoCategory}
            onValueChange={(value) => setDemoCategory(value as CampaignCategory)}
            options={CAMPAIGN_CATEGORIES.map((value) => ({
              value,
              label: CAMPAIGN_CATEGORY_LABELS[value],
            }))}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="demo-campaign-notes">Objective &amp; scope</Label>
          <Textarea
            id="demo-campaign-notes"
            rows={3}
            placeholder="What will be distributed, to whom, and where?"
          />
        </div>
      </FormDialog>

      <DetailDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        eyebrow="RD-2026-004"
        title="Winter Relief — Kurigram Chars"
        description="Campaign summary, coverage and status details for RD-2026-004."
        badges={
          <>
            <StatusBadge label="Active" tone="success" />
            <StatusBadge label="High priority" tone="warning" />
            <StatusBadge label="Winter Relief" tone="info" withDot={false} />
          </>
        }
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => setDrawerOpen(false)}>
              Close
            </Button>
            <Button
              onClick={() => {
                setDrawerOpen(false)
                toast.success('Demo record saved')
              }}
            >
              Edit campaign
            </Button>
          </div>
        }
      >
        <section className="space-y-1.5">
          <h3 className="text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
            Objective
          </h3>
          <p className="text-sm leading-relaxed text-foreground text-pretty">
            Deliver winter blankets and dry-food parcels to char communities across Kurigram
            district before the cold spell peaks.
          </p>
        </section>
        <section className="space-y-3">
          <h3 className="text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
            Campaign plan
          </h3>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3.5">
            {[
              ['Manager', 'Sabina Akter'],
              ['Target households', '1,200'],
              ['Budget', 'Tk 42,50,000'],
              ['Coverage', 'Kurigram · Chilmari'],
            ].map(([label, value]) => (
              <div key={label} className="space-y-0.5">
                <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                  {label}
                </dt>
                <dd className="text-sm text-foreground">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="space-y-1.5">
          <h3 className="text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
            Status history
          </h3>
          <ActivityTimeline
            items={[
              {
                id: 'd1',
                title: 'Activated',
                timestamp: '2026-12-28T09:30:00.000Z',
                actor: 'Sabina Akter',
                icon: CircleCheck,
                tone: 'success',
              },
              {
                id: 'd2',
                title: 'Draft created',
                timestamp: '2026-12-20T11:10:00.000Z',
                actor: 'Sabina Akter',
                icon: Clock,
                tone: 'neutral',
              },
            ]}
          />
        </section>
      </DetailDrawer>
    </div>
  )
}
