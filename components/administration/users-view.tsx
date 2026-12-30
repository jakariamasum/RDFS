'use client'

import {
  Eye,
  KeyRound,
  MoreHorizontal,
  Pencil,
  ShieldCheck,
  UserCheck,
  UserCog,
  UserPlus,
  UserRound,
  UserX,
  Users,
  UsersRound,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'

import { AccountStatusBadge, RoleBadge } from '@/components/administration/admin-badges'
import { UserDetailDrawer } from '@/components/administration/user-detail-drawer'
import { UserFormDialog } from '@/components/administration/user-form-dialog'
import { useAuth } from '@/components/auth/auth-provider'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { DataTable, type DataTableColumn } from '@/components/shared/data-table'
import { DemoModePill } from '@/components/shared/demo-mode-indicator'
import { EmptyState } from '@/components/shared/empty-state'
import { FilterPopover } from '@/components/shared/filter-popover'
import { PageHeader } from '@/components/shared/page-header'
import { Pagination } from '@/components/shared/pagination'
import { SearchInput } from '@/components/shared/search-input'
import { StatCard } from '@/components/shared/stat-card'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useDebouncedValue } from '@/hooks/use-debounce'
import { useIntakeRefresh } from '@/hooks/use-intake-refresh'
import { useServiceQuery } from '@/hooks/use-service-query'
import { DEFAULT_PAGE_SIZE, DEMO_PASSWORD } from '@/lib/constants/app'
import { ROLE_LABELS } from '@/lib/constants/labels'
import { hasPermission } from '@/lib/constants/permissions'
import { administrationService, getErrorMessage } from '@/lib/services'
import {
  ROLES,
  type Role,
  type SortDirection,
  type User,
  type UserAdminListResult,
  type UserAdminQuery,
  type UserAdminRow,
} from '@/lib/types'
import { formatDate, initials } from '@/lib/utils/format'

type SortKey = NonNullable<UserAdminQuery['sortBy']>

type ConfirmAction = { type: 'activate' | 'deactivate' | 'reset'; user: User }

export function UsersView() {
  const { actor } = useAuth()
  const refresh = useIntakeRefresh()
  const canView = Boolean(actor && hasPermission(actor.role, 'users.view'))
  const canManage = Boolean(actor && hasPermission(actor.role, 'users.manage'))

  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput.trim(), 300)
  const [role, setRole] = useState<Role | 'ALL'>('ALL')
  const [status, setStatus] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL')
  const [sort, setSort] = useState<{ key: SortKey; direction: SortDirection }>({
    key: 'createdAt',
    direction: 'desc',
  })
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)

  const [detailUserId, setDetailUserId] = useState<string | null>(null)
  const [formState, setFormState] = useState<{
    open: boolean
    mode: 'create' | 'edit'
    user: User | null
  }>({ open: false, mode: 'create', user: null })
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null)
  const [confirmBusy, setConfirmBusy] = useState(false)

  useEffect(() => {
    setPage(1)
  }, [search, role, status, sort])

  const query = useMemo<UserAdminQuery>(
    () => ({
      page,
      pageSize,
      search: search || undefined,
      role,
      status,
      sortBy: sort.key,
      sortDirection: sort.direction,
    }),
    [page, pageSize, search, role, status, sort],
  )

  const { data, error, isLoading, mutate } = useServiceQuery<UserAdminListResult>(
    actor && canView ? ['users', actor.id, query] : null,
    () => administrationService.listUsers(query, actor!),
  )

  const hasActiveFilters = searchInput.trim().length > 0 || role !== 'ALL' || status !== 'ALL'
  const summary = data?.summary

  function clearFilters() {
    setSearchInput('')
    setRole('ALL')
    setStatus('ALL')
    setPage(1)
  }

  function handleSort(sortKey: string) {
    const key = sortKey as SortKey
    setSort((current) =>
      current.key === key
        ? { key, direction: current.direction === 'asc' ? 'desc' : 'asc' }
        : { key, direction: 'asc' },
    )
  }

  function openCreate() {
    setFormState({ open: true, mode: 'create', user: null })
  }

  function openEdit(user: User) {
    setFormState({ open: true, mode: 'edit', user })
  }

  async function handleConfirm() {
    if (!actor || !confirmAction) return
    const { type, user } = confirmAction
    setConfirmBusy(true)
    try {
      if (type === 'reset') {
        await administrationService.resetDemoPassword(user.id, actor)
        toast.success('Demo password reset', {
          description: `The demo password for ${user.name} was reset to the shared value ${DEMO_PASSWORD}. No credential is stored.`,
        })
      } else {
        await administrationService.setUserActive(user.id, type === 'activate', actor)
        toast.success(type === 'activate' ? 'User activated' : 'User deactivated', {
          description: `${user.name} is now ${type === 'activate' ? 'active' : 'deactivated'} in the workspace.`,
        })
      }
      setConfirmAction(null)
      await refresh()
      await mutate()
    } catch (confirmError) {
      toast.error('Could not update this account', {
        description: getErrorMessage(confirmError),
      })
    } finally {
      setConfirmBusy(false)
    }
  }

  const columns = useMemo<DataTableColumn<UserAdminRow>[]>(
    () => [
      {
        id: 'user',
        header: 'User',
        sortKey: 'name',
        className: 'min-w-[230px] whitespace-normal',
        cell: (row) => (
          <button
            type="button"
            onClick={() => setDetailUserId(row.user.id)}
            className="group flex items-start gap-2.5 rounded-md text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-navy/10 text-[11px] font-semibold text-navy dark:bg-foreground/10 dark:text-foreground">
              {initials(row.user.name)}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium text-foreground group-hover:text-primary">
                {row.user.name}
              </span>
              <span className="mt-0.5 block truncate font-mono text-[11px] text-muted-foreground">
                {row.user.email}
              </span>
            </span>
          </button>
        ),
      },
      {
        id: 'role',
        header: 'Role',
        sortKey: 'role',
        className: 'whitespace-nowrap',
        cell: (row) => (
          <div className="space-y-1">
            <RoleBadge role={row.user.role} />
            <p className="font-mono text-[10.5px] text-muted-foreground">
              {row.officerCode ?? '—'}
            </p>
          </div>
        ),
      },
      {
        id: 'contact',
        header: 'Role detail',
        className: 'min-w-[190px] whitespace-normal',
        cell: (row) => (
          <>
            <p className="text-sm text-foreground">{row.user.designation || '—'}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {row.user.organization || '—'}
            </p>
            <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">{row.user.phone}</p>
          </>
        ),
      },
      {
        id: 'coverage',
        header: 'Assigned area',
        className: 'min-w-[170px] whitespace-normal text-sm text-muted-foreground',
        cell: (row) => {
          const parts = [
            row.user.assignedDivision,
            row.user.assignedDistrict,
            row.user.assignedUpazila,
          ].filter(Boolean)
          return parts.length > 0 ? (
            <span>
              {parts[0]}
              <span className="block text-xs">{parts.slice(1).join(' / ')}</span>
            </span>
          ) : (
            '—'
          )
        },
      },
      {
        id: 'status',
        header: 'Status',
        className: 'whitespace-nowrap',
        cell: (row) => (
          <div className="space-y-1">
            <AccountStatusBadge isActive={row.user.isActive} />
            <p className="text-[11px] text-muted-foreground">
              {row.user.isActive
                ? row.workStatus === 'ON_LEAVE'
                  ? 'On leave'
                  : 'Work status active'
                : 'No workspace access'}
            </p>
          </div>
        ),
      },
      {
        id: 'activity',
        header: 'Activity',
        className: 'min-w-[120px] whitespace-nowrap text-xs text-muted-foreground',
        cell: (row) => (
          <>
            <p>
              <span className="font-medium text-foreground tabular-nums">
                {row.assignedCampaigns}
              </span>{' '}
              campaigns
            </p>
            <p>
              <span className="font-medium text-foreground tabular-nums">
                {row.verificationCompleted}
              </span>{' '}
              verifications
            </p>
            <p>
              <span className="font-medium text-foreground tabular-nums">
                {row.distributionCompleted}
              </span>{' '}
              distributions
            </p>
          </>
        ),
      },
      {
        id: 'created',
        header: 'Created',
        sortKey: 'createdAt',
        className: 'whitespace-nowrap text-xs text-muted-foreground',
        cell: (row) => formatDate(row.user.createdAt),
      },
      {
        id: 'actions',
        header: <span className="sr-only">Actions</span>,
        align: 'right',
        className: 'w-12',
        cell: (row) => {
          const isSelf = actor?.id === row.user.id
          return (
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label={`Actions for ${row.user.name}`}
                className="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <MoreHorizontal className="size-4" aria-hidden="true" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuItem
                  onClick={() => setDetailUserId(row.user.id)}
                  className="gap-2"
                >
                  <Eye aria-hidden="true" />
                  View details
                </DropdownMenuItem>
                {canManage && (
                  <DropdownMenuItem onClick={() => openEdit(row.user)} className="gap-2">
                    <Pencil aria-hidden="true" />
                    Edit user
                  </DropdownMenuItem>
                )}
                {canManage && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() => setConfirmAction({ type: 'reset', user: row.user })}
                      className="gap-2"
                    >
                      <KeyRound aria-hidden="true" />
                      Reset demo password
                    </DropdownMenuItem>
                    {row.user.isActive ? (
                      <DropdownMenuItem
                        onClick={() => setConfirmAction({ type: 'deactivate', user: row.user })}
                        disabled={isSelf}
                        variant="destructive"
                        className="gap-2"
                      >
                        <UserX aria-hidden="true" />
                        {isSelf ? 'Signed-in account' : 'Deactivate'}
                      </DropdownMenuItem>
                    ) : (
                      <DropdownMenuItem
                        onClick={() => setConfirmAction({ type: 'activate', user: row.user })}
                        className="gap-2"
                      >
                        <UserCheck aria-hidden="true" />
                        Activate
                      </DropdownMenuItem>
                    )}
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )
        },
      },
    ],
    [actor?.id, canManage],
  )

  if (!canView) return null

  return (
    <div className="space-y-6">
      <PageHeader
        icon={UsersRound}
        title="User management"
        description="Administrator, field officer and beneficiary accounts. Create accounts, assign roles, control access and reset the shared demo password — every change is audited."
        meta={
          <>
            <DemoModePill />
            {summary && (
              <span className="text-xs text-muted-foreground">
                {summary.total} accounts · {summary.active} active · {summary.inactive} deactivated
              </span>
            )}
          </>
        }
        actions={
          canManage ? (
            <Button onClick={openCreate}>
              <UserPlus aria-hidden="true" />
              Create user
            </Button>
          ) : undefined
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total accounts"
          value={summary ? summary.total : '—'}
          hint="Every workspace account in this browser demo"
          icon={Users}
          tone="navy"
        />
        <StatCard
          label="Administrators"
          value={summary ? summary.admins : '—'}
          hint="Full access to every module and system settings"
          icon={ShieldCheck}
          tone="default"
        />
        <StatCard
          label="Field officers"
          value={summary ? summary.fieldOfficers : '—'}
          hint="Assigned campaigns, verification and distribution"
          icon={UserCog}
          tone="info"
        />
        <StatCard
          label="Beneficiaries"
          value={summary ? summary.beneficiaries : '—'}
          hint="Household portal accounts"
          icon={UserRound}
          tone="success"
        />
      </div>

      <section className="rounded-xl border border-border bg-card" aria-label="User directory">
        <div className="flex flex-col gap-3 border-b border-border p-4 lg:flex-row lg:items-center lg:justify-between">
          <SearchInput
            value={searchInput}
            onChange={(value) => setSearchInput(value)}
            placeholder="Search name, email, phone or officer code…"
            ariaLabel="Search users"
            containerClassName="w-full lg:max-w-sm"
          />
          <FilterPopover
            title="Filter users"
            filters={[
              {
                key: 'role',
                label: 'Role',
                value: role,
                options: [
                  { value: 'ALL', label: 'All roles' },
                  ...ROLES.map((value) => ({ value, label: ROLE_LABELS[value] })),
                ],
                onChange: (value) => setRole(value as Role | 'ALL'),
              },
              {
                key: 'status',
                label: 'Account status',
                value: status,
                options: [
                  { value: 'ALL', label: 'All statuses' },
                  { value: 'ACTIVE', label: 'Active' },
                  { value: 'INACTIVE', label: 'Deactivated' },
                ],
                onChange: (value) => setStatus(value as 'ALL' | 'ACTIVE' | 'INACTIVE'),
              },
            ]}
            onClear={clearFilters}
          />
        </div>

        <DataTable
          columns={columns}
          rows={data?.items ?? []}
          getRowId={(row) => row.user.id}
          caption="Workspace user accounts"
          isLoading={isLoading}
          error={error}
          onRetry={() => mutate()}
          loadingRows={7}
          sort={{ key: sort.key, direction: sort.direction }}
          onSortChange={handleSort}
          empty={
            <EmptyState
              icon={UsersRound}
              title="No users match these filters"
              description="Try a different search term or clear the role and status filters to see every account."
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
                itemLabel="users"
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

      <UserDetailDrawer
        userId={detailUserId}
        open={Boolean(detailUserId)}
        onOpenChange={(open) => {
          if (!open) setDetailUserId(null)
        }}
        onEdit={openEdit}
        onToggleActive={(user) =>
          setConfirmAction({ type: user.isActive ? 'deactivate' : 'activate', user })
        }
        onResetPassword={(user) => setConfirmAction({ type: 'reset', user })}
      />

      <UserFormDialog
        open={formState.open}
        onOpenChange={(open) => setFormState((current) => ({ ...current, open }))}
        mode={formState.mode}
        initial={formState.user}
        onSaved={async () => {
          await refresh()
          await mutate()
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmAction)}
        onOpenChange={(open) => {
          if (!open) setConfirmAction(null)
        }}
        title={
          confirmAction?.type === 'deactivate'
            ? `Deactivate ${confirmAction.user.name}?`
            : confirmAction?.type === 'activate'
              ? `Activate ${confirmAction.user.name}?`
              : `Reset demo password for ${confirmAction?.user.name ?? 'user'}?`
        }
        description={
          confirmAction?.type === 'deactivate'
            ? 'The account will lose workspace access in this demonstration. Existing records stay intact and the change is recorded in the audit trail.'
            : confirmAction?.type === 'activate'
              ? 'The account regains access immediately. Existing roles and assignments are unchanged.'
              : `The account returns to the shared demo password ${DEMO_PASSWORD}. The demo stores no real password and sign-in remains limited to the three canonical demo accounts.`
        }
        confirmLabel={
          confirmAction?.type === 'deactivate'
            ? 'Deactivate user'
            : confirmAction?.type === 'activate'
              ? 'Activate user'
              : 'Reset password'
        }
        destructive={confirmAction?.type === 'deactivate'}
        loading={confirmBusy}
        onConfirm={handleConfirm}
      />
    </div>
  )
}
