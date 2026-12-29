'use client'

import {
  CircleCheck,
  Clock,
  Eye,
  FilterX,
  FolderOpen,
  MoreHorizontal,
  Plus,
  Trash2,
  XCircle,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import { DocumentDrawer } from '@/components/documents/document-drawer'
import { DocumentPreview } from '@/components/documents/document-preview'
import { DocumentUploadDialog } from '@/components/documents/document-upload-dialog'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { FilterPopover } from '@/components/shared/filter-popover'
import { IntakeSubnav } from '@/components/shared/intake-subnav'
import { PageHeader } from '@/components/shared/page-header'
import { Pagination } from '@/components/shared/pagination'
import { SearchInput } from '@/components/shared/search-input'
import { StatCard } from '@/components/shared/stat-card'
import { StatusBadge } from '@/components/shared/status-badge'
import { TableSkeleton } from '@/components/shared/table-skeleton'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useDebouncedValue } from '@/hooks/use-debounce'
import { useIntakeRefresh } from '@/hooks/use-intake-refresh'
import { useServiceQuery } from '@/hooks/use-service-query'
import { DEFAULT_PAGE_SIZE } from '@/lib/constants/app'
import {
  DOCUMENT_CATEGORY_LABELS,
  DOCUMENT_STATUS_META,
} from '@/lib/constants/labels'
import { hasPermission } from '@/lib/constants/permissions'
import { documentService, getErrorMessage } from '@/lib/services'
import {
  DOCUMENT_CATEGORIES,
  DOCUMENT_STATUSES,
  type DocumentCategory,
  type DocumentListRow,
  type DocumentOverview,
  type DocumentQuery,
  type DocumentStatus,
  type PaginatedResult,
} from '@/lib/types'
import { formatDate, formatNumber } from '@/lib/utils/format'
import { formatBytes } from '@/lib/utils/intake'

export function DocumentsView() {
  const { actor, user } = useAuth()
  const refreshIntake = useIntakeRefresh()

  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput.trim(), 300)
  const [category, setCategory] = useState<DocumentCategory | 'ALL'>('ALL')
  const [status, setStatus] = useState<DocumentStatus | 'ALL'>('ALL')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)

  const [uploadOpen, setUploadOpen] = useState(false)
  const [selected, setSelected] = useState<DocumentListRow | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<DocumentListRow | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    setPage(1)
  }, [search])

  const query = useMemo<DocumentQuery>(
    () => ({
      page,
      pageSize,
      search: search || undefined,
      category,
      status,
      sortBy: 'uploadedAt',
      sortDirection: 'desc',
    }),
    [page, pageSize, search, category, status],
  )

  const { data, error, isLoading, mutate } = useServiceQuery<PaginatedResult<DocumentListRow>>(
    actor ? ['documents', actor.id, query] : null,
    () => documentService.list(query, actor!),
  )

  const {
    data: overview,
    mutate: mutateOverview,
  } = useServiceQuery<DocumentOverview>(
    actor ? ['documents-overview', actor.id] : null,
    () => documentService.getOverview(actor!),
  )

  const canManage = Boolean(user && hasPermission(user.role, 'documents.manage'))
  const hasActiveFilters = searchInput.trim().length > 0 || category !== 'ALL' || status !== 'ALL'

  function clearFilters() {
    setSearchInput('')
    setCategory('ALL')
    setStatus('ALL')
    setPage(1)
  }

  async function refreshAll() {
    await refreshIntake()
    await Promise.all([mutate(), mutateOverview()])
  }

  async function handleUpdated(updated: DocumentListRow['document']) {
    setSelected((current) => (current ? { ...current, document: updated } : current))
    await refreshAll()
  }

  async function handleRemoved(id: string) {
    if (selected?.document.id === id) setSelected(null)
    await refreshAll()
  }

  async function handleConfirmDelete() {
    if (!actor || !deleteTarget) return
    setDeleting(true)
    try {
      await documentService.remove(deleteTarget.document.id, actor)
      toast.success('Document removed', {
        description: `${deleteTarget.document.fileName} (${deleteTarget.document.code}) was removed.`,
      })
      const lastItemOnPage = data?.items.length === 1 && page > 1
      setDeleteTarget(null)
      await refreshAll()
      if (lastItemOnPage) setPage((current) => current - 1)
    } catch (deleteError) {
      toast.error('Could not remove the document', { description: getErrorMessage(deleteError) })
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-6">
      <IntakeSubnav />

      <PageHeader
        icon={FolderOpen}
        title="Document management"
        description="Supporting documents attached to households and applications, with safe demo previews, metadata and verification."
        meta={
          data ? (
            <span className="text-xs text-muted-foreground tabular-nums">
              {formatNumber(data.total)} document{data.total === 1 ? '' : 's'} match the current view
            </span>
          ) : undefined
        }
        actions={
          canManage ? (
            <Button onClick={() => setUploadOpen(true)}>
              <Plus aria-hidden="true" />
              Attach document
            </Button>
          ) : undefined
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Documents on file"
          value={formatNumber(overview?.total ?? 0)}
          icon={FolderOpen}
          hint={`${formatNumber(overview?.linkedToApplications ?? 0)} linked to an application`}
        />
        <StatCard
          label="Pending review"
          value={formatNumber(overview?.pending ?? 0)}
          icon={Clock}
          tone="warning"
          hint="Awaiting document verification"
        />
        <StatCard
          label="Verified"
          value={formatNumber(overview?.verified ?? 0)}
          icon={CircleCheck}
          tone="success"
          hint="Accepted as supporting evidence"
        />
        <StatCard
          label="Rejected"
          value={formatNumber(overview?.rejected ?? 0)}
          icon={XCircle}
          tone="danger"
          hint="Not accepted during verification"
        />
      </div>

      <section className="rounded-xl border border-border bg-card" aria-label="Document register">
        <div className="flex flex-col items-start gap-3 border-b border-border p-4 lg:flex-row lg:items-center">
          <SearchInput
            value={searchInput}
            onChange={(value) => {
              setSearchInput(value)
              setPage(1)
            }}
            placeholder="Search file name, category, beneficiary or application…"
            ariaLabel="Search documents"
            containerClassName="w-full lg:max-w-[360px]"
          />

          <FilterPopover
            title="Filter documents"
            filters={[
              {
                key: 'category',
                label: 'Category',
                value: category,
                options: [
                  { value: 'ALL', label: 'All categories' },
                  ...DOCUMENT_CATEGORIES.map((value) => ({
                    value,
                    label: DOCUMENT_CATEGORY_LABELS[value],
                  })),
                ],
                onChange: (value) => {
                  setCategory(value as DocumentCategory | 'ALL')
                  setPage(1)
                },
              },
              {
                key: 'status',
                label: 'Verification status',
                value: status,
                options: [
                  { value: 'ALL', label: 'All statuses' },
                  ...DOCUMENT_STATUSES.map((value) => ({
                    value,
                    label: DOCUMENT_STATUS_META[value].label,
                  })),
                ],
                onChange: (value) => {
                  setStatus(value as DocumentStatus | 'ALL')
                  setPage(1)
                },
              },
            ]}
            onClear={clearFilters}
          />
        </div>

        {isLoading ? (
          <TableSkeleton rows={6} columns={6} />
        ) : error && !data ? (
          <div className="p-4">
            <ErrorState error={error} onRetry={() => mutate()} />
          </div>
        ) : data && data.items.length === 0 ? (
          <EmptyState
            icon={FolderOpen}
            title={hasActiveFilters ? 'No documents match these filters' : 'No documents on file yet'}
            description={
              hasActiveFilters
                ? 'Try a different search term or clear the filters to browse every document.'
                : 'Attach an identity document, photograph or damage report to a household to start its document file.'
            }
            action={
              hasActiveFilters ? (
                <Button variant="outline" size="sm" onClick={clearFilters}>
                  <FilterX aria-hidden="true" />
                  Clear filters
                </Button>
              ) : canManage ? (
                <Button size="sm" onClick={() => setUploadOpen(true)}>
                  <Plus aria-hidden="true" />
                  Attach document
                </Button>
              ) : undefined
            }
          />
        ) : data ? (
          <>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-[260px] pl-5">Document</TableHead>
                    <TableHead className="min-w-[180px]">Beneficiary</TableHead>
                    <TableHead className="min-w-[190px]">Linked application</TableHead>
                    <TableHead className="min-w-[140px]">Uploaded</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-24 pr-5 text-right">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.map((row) => {
                    const document = row.document
                    const statusMeta = DOCUMENT_STATUS_META[document.status]
                    return (
                      <TableRow key={document.id}>
                        <TableCell className="align-top whitespace-normal pl-5">
                          <div className="flex items-start gap-3">
                            <button
                              type="button"
                              onClick={() => setSelected(row)}
                              aria-label={`Preview ${document.fileName}`}
                              className="w-14 shrink-0 overflow-hidden rounded-md border border-border focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                            >
                              <DocumentPreview
                                category={document.category}
                                attachmentKey={document.attachmentKey}
                                fileName={document.fileName}
                                mimeType={document.mimeType}
                                source={document.source}
                                photographUrl={row.beneficiaryPhotographUrl}
                                compact
                                className="aspect-[4/3] rounded-none border-0"
                              />
                            </button>
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => setSelected(row)}
                                className="text-left text-sm font-medium text-foreground transition-colors hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                              >
                                {document.fileName}
                              </button>
                              <p className="mt-0.5 text-xs text-muted-foreground">
                                {DOCUMENT_CATEGORY_LABELS[document.category]}
                              </p>
                              <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                                {document.code}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="align-top whitespace-normal">
                          <p className="text-sm font-medium text-foreground">{row.beneficiaryName}</p>
                          <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                            {row.beneficiaryCode}
                          </p>
                        </TableCell>
                        <TableCell className="align-top whitespace-normal">
                          {row.applicationCode ? (
                            <>
                              <p className="font-mono text-xs text-foreground">{row.applicationCode}</p>
                              <p className="mt-0.5 text-xs text-muted-foreground">
                                {row.campaignTitle ?? '—'}
                              </p>
                            </>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              Household register only
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="align-top whitespace-nowrap">
                          <p className="text-xs text-foreground tabular-nums">
                            {formatDate(document.uploadedAt)}
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                            {formatBytes(document.sizeBytes)} ·{' '}
                            {document.source === 'DEMO' ? 'Demo attachment' : 'Uploaded'}
                          </p>
                        </TableCell>
                        <TableCell className="align-top">
                          <StatusBadge label={statusMeta.label} tone={statusMeta.tone} />
                        </TableCell>
                        <TableCell className="align-top pr-5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Preview ${document.fileName}`}
                              onClick={() => setSelected(row)}
                            >
                              <Eye aria-hidden="true" />
                            </Button>
                            {canManage && (
                              <DropdownMenu>
                                <DropdownMenuTrigger
                                  aria-label={`Actions for ${document.fileName}`}
                                  className="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
                                >
                                  <MoreHorizontal className="size-4" aria-hidden="true" />
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-44">
                                  <DropdownMenuItem
                                    variant="destructive"
                                    onClick={() => setDeleteTarget(row)}
                                    className="gap-2"
                                  >
                                    <Trash2 aria-hidden="true" />
                                    Remove document
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>

            <Pagination
              page={data.page}
              pageSize={data.pageSize}
              total={data.total}
              totalPages={data.totalPages}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size)
                setPage(1)
              }}
              itemLabel="documents"
            />
          </>
        ) : null}
      </section>

      {canManage && (
        <DocumentUploadDialog
          open={uploadOpen}
          onOpenChange={setUploadOpen}
          onUploaded={async () => {
            await refreshAll()
          }}
        />
      )}

      <DocumentDrawer
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected(null)
        }}
        document={selected?.document ?? null}
        beneficiary={
          selected
            ? {
                id: selected.document.beneficiaryId,
                fullName: selected.beneficiaryName,
                code: selected.beneficiaryCode,
                photographUrl: selected.beneficiaryPhotographUrl,
              }
            : null
        }
        applicationCode={selected?.applicationCode ?? null}
        campaignTitle={selected?.campaignTitle ?? null}
        onUpdated={handleUpdated}
        onRemoved={handleRemoved}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        title="Remove this document?"
        description={
          deleteTarget
            ? `${deleteTarget.document.fileName} (${deleteTarget.document.code}) will be detached from ${deleteTarget.beneficiaryName}. This demo action cannot be undone.`
            : ''
        }
        confirmLabel="Remove document"
        destructive
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  )
}
