'use client'

import { History } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import { useAuth } from '@/components/auth/auth-provider'
import { DataTable, type DataTableColumn } from '@/components/shared/data-table'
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
import { AUDIT_ACTION_LABELS, ROLE_LABELS } from '@/lib/constants/labels'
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
}

const ENTITY_TYPES = ['Campaign', 'Beneficiary', 'Session', 'System']

const COLUMNS: DataTableColumn<AuditLog>[] = [
  {
    id: 'when',
    header: 'When',
    className: 'min-w-[150px] whitespace-nowrap',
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
    header: 'Actor',
    className: 'min-w-[170px] whitespace-normal',
    cell: (entry) => (
      <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md bg-navy/10 text-[10px] font-semibold text-navy dark:bg-foreground/10 dark:text-foreground">
          {initials(entry.actorName)}
        </span>
        <div className="min-w-0">
          <p className="text-sm leading-snug text-foreground">{entry.actorName}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {entry.actorRole === 'SYSTEM' ? 'System' : ROLE_LABELS[entry.actorRole]}
          </p>
        </div>
      </div>
    ),
  },
  {
    id: 'action',
    header: 'Action',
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
    className: 'text-sm whitespace-nowrap text-muted-foreground',
    cell: (entry) => entry.entityType,
  },
  {
    id: 'summary',
    header: 'Summary',
    className: 'min-w-[320px] text-sm leading-relaxed whitespace-normal text-foreground text-pretty',
    cell: (entry) => entry.summary,
  },
]

export function ActivityView() {
  const { actor } = useAuth()

  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput.trim(), 300)
  const [action, setAction] = useState<AuditAction | 'ALL'>('ALL')
  const [entityType, setEntityType] = useState('ALL')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)

  useEffect(() => {
    setPage(1)
  }, [search])

  const query = useMemo<AuditQuery>(
    () => ({
      page,
      pageSize,
      search: search || undefined,
      action,
      entityType,
    }),
    [page, pageSize, search, action, entityType],
  )

  const { data, error, isLoading, mutate } = useServiceQuery<PaginatedResult<AuditLog>>(
    actor && actor.role === 'ADMIN' ? ['activity', actor.id, query] : null,
    () => auditService.list(query, actor!),
  )

  const hasActiveFilters = searchInput.trim().length > 0 || action !== 'ALL' || entityType !== 'ALL'

  function clearFilters() {
    setSearchInput('')
    setAction('ALL')
    setEntityType('ALL')
    setPage(1)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        icon={History}
        title="Audit logs"
        description="Immutable trail of every campaign, beneficiary and workspace change recorded by each actor."
      />

      <section className="rounded-xl border border-border bg-card" aria-label="Audit trail">
        <div className="flex flex-col gap-3 border-b border-border p-4 lg:flex-row lg:items-center">
          <SearchInput
            value={searchInput}
            onChange={(value) => {
              setSearchInput(value)
              setPage(1)
            }}
            placeholder="Search summary, actor or entity…"
            ariaLabel="Search audit logs"
            containerClassName="w-full lg:max-w-xs"
          />
          <FilterPopover
            title="Filter audit logs"
            filters={[
              {
                key: 'action',
                label: 'Action',
                value: action,
                options: [
                  { value: 'ALL', label: 'All actions' },
                  ...AUDIT_ACTIONS.map((value) => ({ value, label: AUDIT_ACTION_LABELS[value] })),
                ],
                onChange: (value) => {
                  setAction(value as AuditAction | 'ALL')
                  setPage(1)
                },
              },
              {
                key: 'entityType',
                label: 'Record type',
                value: entityType,
                options: [
                  { value: 'ALL', label: 'All record types' },
                  ...ENTITY_TYPES.map((value) => ({ value, label: value })),
                ],
                onChange: (value) => {
                  setEntityType(value || 'ALL')
                  setPage(1)
                },
              },
            ]}
            onClear={clearFilters}
          />
        </div>

        <DataTable
          columns={COLUMNS}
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
              description="Every campaign, beneficiary and status change is recorded here. Clear the filters to see the full audit trail."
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
    </div>
  )
}
