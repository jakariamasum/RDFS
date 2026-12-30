'use client'

import { Eye, History, Lock } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import { useAuth } from '@/components/auth/auth-provider'
import { DataTable, type DataTableColumn } from '@/components/shared/data-table'
import { DetailDrawer } from '@/components/shared/detail-drawer'
import { EmptyState } from '@/components/shared/empty-state'
import { FilterPopover } from '@/components/shared/filter-popover'
import { PageHeader } from '@/components/shared/page-header'
import { Pagination } from '@/components/shared/pagination'
import { SearchInput } from '@/components/shared/search-input'
import { StatusBadge, type StatusBadgeProps } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import { useDebouncedValue } from '@/hooks/use-debounce'
import { useServiceQuery } from '@/hooks/use-service-query'
import { DEFAULT_PAGE_SIZE } from '@/lib/constants/app'
import { AUDIT_ENTITY_TYPES, AUDIT_MODULES } from '@/lib/constants/audit'
import { AUDIT_ACTION_LABELS, ROLE_LABELS } from '@/lib/constants/labels'
import { hasPermission } from '@/lib/constants/permissions'
import { auditService } from '@/lib/services'
import {
  AUDIT_ACTIONS,
  type AuditAction,
  type AuditLog,
  type AuditQuery,
  type PaginatedResult,
} from '@/lib/types'
import { formatDateTime, formatRelativeTime, initials } from '@/lib/utils/format'

const ACTION_TONES: Record<AuditAction, StatusBadgeProps['tone']> = {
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

function actorRoleLabel(entry: AuditLog): string {
  return entry.actorRole === 'SYSTEM' ? 'System' : ROLE_LABELS[entry.actorRole]
}

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 border-b border-border/60 py-2.5 last:border-b-0 sm:grid-cols-[150px_minmax(0,1fr)] sm:gap-4">
      <dt className="text-[10.5px] font-semibold tracking-[0.12em] text-muted-foreground uppercase sm:pt-0.5">
        {label}
      </dt>
      <dd className="text-sm leading-relaxed break-words text-foreground">{children}</dd>
    </div>
  )
}

export function ActivityView() {
  const { actor } = useAuth()
  const canView = Boolean(actor && hasPermission(actor.role, 'activity.view'))

  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput.trim(), 300)
  const [action, setAction] = useState<AuditAction | 'ALL'>('ALL')
  const [entityType, setEntityType] = useState('ALL')
  const [moduleFilter, setModuleFilter] = useState('ALL')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)
  const [selectedEntry, setSelectedEntry] = useState<AuditLog | null>(null)

  useEffect(() => {
    setPage(1)
  }, [search, action, entityType, moduleFilter])

  const query = useMemo<AuditQuery>(
    () => ({
      page,
      pageSize,
      search: search || undefined,
      action,
      entityType,
      module: moduleFilter,
    }),
    [page, pageSize, search, action, entityType, moduleFilter],
  )

  const { data, error, isLoading, mutate } = useServiceQuery<PaginatedResult<AuditLog>>(
    actor && canView ? ['activity', actor.id, query] : null,
    () => auditService.list(query, actor!),
  )

  const hasActiveFilters =
    searchInput.trim().length > 0 ||
    action !== 'ALL' ||
    entityType !== 'ALL' ||
    moduleFilter !== 'ALL'

  function clearFilters() {
    setSearchInput('')
    setAction('ALL')
    setEntityType('ALL')
    setModuleFilter('ALL')
    setPage(1)
  }

  const columns: DataTableColumn<AuditLog>[] = [
    {
      id: 'when',
      header: 'When',
      className: 'min-w-[130px] whitespace-nowrap',
      cell: (entry) => (
        <>
          <p className="text-sm text-foreground tabular-nums">{formatDateTime(entry.createdAt)}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {formatRelativeTime(entry.createdAt)}
          </p>
        </>
      ),
    },
    {
      id: 'actor',
      header: 'User',
      className: 'min-w-[150px] whitespace-normal',
      cell: (entry) => (
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md bg-navy/10 text-[10px] font-semibold text-navy dark:bg-foreground/10 dark:text-foreground">
            {initials(entry.actorName)}
          </span>
          <div className="min-w-0">
            <p className="text-sm leading-snug text-foreground">{entry.actorName}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{actorRoleLabel(entry)}</p>
          </div>
        </div>
      ),
    },
    {
      id: 'module',
      header: 'Module',
      className: 'min-w-[112px] whitespace-normal text-sm text-foreground',
      cell: (entry) => entry.module ?? 'System',
    },
    {
      id: 'action',
      header: 'Action',
      className: 'whitespace-nowrap',
      cell: (entry) => (
        <StatusBadge
          label={AUDIT_ACTION_LABELS[entry.action]}
          tone={ACTION_TONES[entry.action]}
          withDot={false}
        />
      ),
    },
    {
      id: 'record',
      header: 'Record',
      className: 'min-w-[112px] whitespace-normal text-sm text-muted-foreground',
      cell: (entry) => (
        <>
          <p className="text-foreground">{entry.entityType}</p>
          {entry.entityId && (
            <p className="mt-0.5 font-mono text-[10.5px] break-all">{entry.entityId}</p>
          )}
        </>
      ),
    },
    {
      id: 'summary',
      header: 'Description',
      className: 'min-w-[240px] text-sm leading-relaxed whitespace-normal text-foreground text-pretty',
      cell: (entry) => (
        <>
          <p>{entry.summary}</p>
          {entry.changes && entry.changes.length > 0 && (
            <p className="mt-1 text-xs text-muted-foreground">
              {entry.changes.length} field change{entry.changes.length === 1 ? '' : 's'} recorded
            </p>
          )}
        </>
      ),
    },
    {
      id: 'details',
      header: <span className="sr-only">Details</span>,
      align: 'right',
      className: 'w-12',
      cell: (entry) => (
        <Button
          variant="ghost"
          size="icon"
          aria-label={`View full audit record for ${entry.summary}`}
          onClick={() => setSelectedEntry(entry)}
        >
          <Eye aria-hidden="true" />
        </Button>
      ),
    },
  ]

  if (!canView) return null

  return (
    <div className="space-y-6">
      <PageHeader
        icon={History}
        title="Audit logs"
        description="Append-only trail of workspace operations — user and role changes, campaigns, beneficiary updates, verification decisions, eligibility overrides, inventory transactions, distribution actions, fraud investigations, complaint resolutions and settings changes."
        meta={
          <>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted/40 px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
              <Lock className="size-3" aria-hidden="true" />
              Append-only — no edit or delete
            </span>
            {data && (
              <span className="text-xs text-muted-foreground">
                {data.total} record{data.total === 1 ? '' : 's'}
              </span>
            )}
          </>
        }
      />

      <section className="rounded-xl border border-border bg-card" aria-label="Audit trail">
        <div className="flex flex-col gap-3 border-b border-border p-4 lg:flex-row lg:items-center lg:justify-between">
          <SearchInput
            value={searchInput}
            onChange={(value) => setSearchInput(value)}
            placeholder="Search summary, user, module, record or ID…"
            ariaLabel="Search audit logs"
            containerClassName="w-full lg:max-w-sm"
          />
          <FilterPopover
            title="Filter audit logs"
            filters={[
              {
                key: 'module',
                label: 'Module',
                value: moduleFilter,
                options: [
                  { value: 'ALL', label: 'All modules' },
                  ...AUDIT_MODULES.map((value) => ({ value, label: value })),
                ],
                onChange: (value) => setModuleFilter(value || 'ALL'),
              },
              {
                key: 'action',
                label: 'Action',
                value: action,
                options: [
                  { value: 'ALL', label: 'All actions' },
                  ...AUDIT_ACTIONS.map((value) => ({ value, label: AUDIT_ACTION_LABELS[value] })),
                ],
                onChange: (value) => setAction(value as AuditAction | 'ALL'),
              },
              {
                key: 'entityType',
                label: 'Record type',
                value: entityType,
                options: [
                  { value: 'ALL', label: 'All record types' },
                  ...AUDIT_ENTITY_TYPES.map((value) => ({ value, label: value })),
                ],
                onChange: (value) => setEntityType(value || 'ALL'),
              },
            ]}
            onClear={clearFilters}
          />
        </div>

        <DataTable
          columns={columns}
          rows={data?.items ?? []}
          getRowId={(entry) => entry.id}
          caption="Audit trail entries"
          isLoading={isLoading}
          error={error}
          onRetry={() => mutate()}
          loadingRows={8}
          empty={
            <EmptyState
              icon={History}
              title="No activity matches these filters"
              description="Every workspace change is recorded here. Clear the filters to see the full audit trail."
              action={
                hasActiveFilters ? (
                  <Button variant="outline" size="sm" onClick={clearFilters}>
                    Clear filters
                  </Button>
                ) : undefined
              }
            />
          }
          footer={
            data ? (
              <Pagination
                page={data.page}
                pageSize={data.pageSize}
                total={data.total}
                totalPages={data.totalPages}
                itemLabel="entries"
                onPageChange={setPage}
                onPageSizeChange={(size) => {
                  setPageSize(size)
                  setPage(1)
                }}
              />
            ) : undefined
          }
        />
      </section>

      <DetailDrawer
        open={Boolean(selectedEntry)}
        onOpenChange={(open) => {
          if (!open) setSelectedEntry(null)
        }}
        width="xl"
        eyebrow={selectedEntry ? `Audit record · ${selectedEntry.id}` : 'Audit record'}
        title={selectedEntry?.summary ?? 'Audit record'}
        description={
          selectedEntry
            ? `Full audit record for ${selectedEntry.summary}`
            : 'Full audit record details'
        }
        badges={
          selectedEntry ? (
            <>
              <StatusBadge
                label={AUDIT_ACTION_LABELS[selectedEntry.action]}
                tone={ACTION_TONES[selectedEntry.action]}
                withDot={false}
              />
              <StatusBadge label={selectedEntry.module ?? 'System'} tone="navy" withDot={false} />
            </>
          ) : undefined
        }
      >
        {selectedEntry ? (
          <>
            <section aria-label="Audit record details">
              <h3 className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                Record fields
              </h3>
              <dl className="mt-2">
                <DetailRow label="ID">
                  <span className="font-mono text-[12px] break-all">{selectedEntry.id}</span>
                </DetailRow>
                <DetailRow label="User">
                  {selectedEntry.actorName}
                  {selectedEntry.actorId && (
                    <span className="mt-0.5 block font-mono text-[11px] text-muted-foreground">
                      {selectedEntry.actorId}
                    </span>
                  )}
                </DetailRow>
                <DetailRow label="Role">{actorRoleLabel(selectedEntry)}</DetailRow>
                <DetailRow label="Action">{AUDIT_ACTION_LABELS[selectedEntry.action]}</DetailRow>
                <DetailRow label="Module">{selectedEntry.module ?? 'System'}</DetailRow>
                <DetailRow label="Entity type">{selectedEntry.entityType}</DetailRow>
                <DetailRow label="Entity ID">
                  {selectedEntry.entityId ? (
                    <span className="font-mono text-[12px] break-all">{selectedEntry.entityId}</span>
                  ) : (
                    '—'
                  )}
                </DetailRow>
                <DetailRow label="Description">
                  <span className="text-pretty">{selectedEntry.summary}</span>
                </DetailRow>
                <DetailRow label="Timestamp">
                  {formatDateTime(selectedEntry.createdAt)}
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {formatRelativeTime(selectedEntry.createdAt)}
                  </span>
                </DetailRow>
                <DetailRow label="IP address">
                  <span className="font-mono text-[12px]">
                    {selectedEntry.ipAddress ?? 'Not recorded'}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    Placeholder only — browser-local demo records have no real source address.
                  </span>
                </DetailRow>
              </dl>
            </section>

            <section aria-label="Before and after values">
              <h3 className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                Before and after values
              </h3>
              {selectedEntry.changes && selectedEntry.changes.length > 0 ? (
                <div className="mt-2 overflow-x-auto rounded-lg border border-border">
                  <table className="w-full text-sm">
                    <caption className="sr-only">Field changes recorded for this operation</caption>
                    <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
                      <tr>
                        <th scope="col" className="px-3 py-2 font-medium">
                          Field
                        </th>
                        <th scope="col" className="px-3 py-2 font-medium">
                          Before
                        </th>
                        <th scope="col" className="px-3 py-2 font-medium">
                          After
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedEntry.changes.map((change, index) => (
                        <tr
                          key={`${change.field}-${index}`}
                          className="border-t border-border align-top"
                        >
                          <th
                            scope="row"
                            className="px-3 py-2 text-left text-xs font-medium whitespace-normal text-muted-foreground"
                          >
                            {change.field}
                          </th>
                          <td className="px-3 py-2 text-xs break-words text-muted-foreground">
                            {change.before ?? '—'}
                          </td>
                          <td className="px-3 py-2 text-xs break-words text-foreground">
                            {change.after ?? '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="mt-2 rounded-lg border border-border bg-muted/30 px-3.5 py-3 text-sm text-muted-foreground">
                  No field-level before/after values were captured for this operation.
                </p>
              )}
            </section>

            <p className="flex items-start gap-2 rounded-lg border border-border bg-muted/30 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground">
              <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              Audit records are append-only. The repository exposes no update or delete operation,
              and the service layer only appends new entries — ordinary users cannot modify audit
              history.
            </p>
          </>
        ) : null}
      </DetailDrawer>
    </div>
  )
}
