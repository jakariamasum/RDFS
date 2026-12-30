'use client'

import { Check, FilterX, Minus, ShieldCheck } from 'lucide-react'
import { Fragment, useMemo, useState } from 'react'

import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { FilterPopover } from '@/components/shared/filter-popover'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { SearchInput } from '@/components/shared/search-input'
import { StatusBadge, type StatusBadgeProps } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ROLE_LABELS } from '@/lib/constants/labels'
import { ROLE_DESCRIPTIONS, PERMISSION_ACTION_LABELS } from '@/lib/constants/permissions'
import {
  PERMISSION_ACTIONS,
  ROLES,
  type PermissionAction,
  type PermissionMatrixModule,
  type Role,
} from '@/lib/types'

interface PermissionMatrixProps {
  modules: PermissionMatrixModule[]
  isLoading?: boolean
  error?: unknown
  onRetry?: () => void
}

const ACTION_TONES: Record<PermissionAction, StatusBadgeProps['tone']> = {
  view: 'info',
  create: 'success',
  edit: 'warning',
  delete: 'danger',
  approve: 'navy',
  manage: 'neutral',
}

export function PermissionMatrix({ modules, isLoading, error, onRetry }: PermissionMatrixProps) {
  const [searchInput, setSearchInput] = useState('')
  const [moduleFilter, setModuleFilter] = useState('ALL')
  const [actionFilter, setActionFilter] = useState<PermissionAction | 'ALL'>('ALL')
  const [roleFilter, setRoleFilter] = useState<Role | 'ALL'>('ALL')

  const search = searchInput.trim().toLowerCase()
  const hasActiveFilters =
    search.length > 0 || moduleFilter !== 'ALL' || actionFilter !== 'ALL' || roleFilter !== 'ALL'

  const totalPermissions = modules.reduce((total, module) => total + module.entries.length, 0)
  const roleCounts = useMemo(() => {
    const counts: Record<Role, number> = { ADMIN: 0, FIELD_OFFICER: 0, BENEFICIARY: 0 }
    modules.forEach((module) =>
      module.entries.forEach((entry) =>
        ROLES.forEach((role) => {
          if (entry.allowed[role]) counts[role] += 1
        }),
      ),
    )
    return counts
  }, [modules])

  const filteredModules = useMemo(() => {
    return modules
      .filter((module) => moduleFilter === 'ALL' || module.id === moduleFilter)
      .map((module) => {
        const moduleMatches =
          search.length === 0 ||
          module.label.toLowerCase().includes(search) ||
          module.description.toLowerCase().includes(search) ||
          module.entries.some(
            (entry) =>
              entry.label.toLowerCase().includes(search) ||
              entry.permission.toLowerCase().includes(search),
          )
        if (!moduleMatches) return null
        const entries = module.entries.filter((entry) => {
          if (actionFilter !== 'ALL' && entry.action !== actionFilter) return false
          if (roleFilter !== 'ALL' && !entry.allowed[roleFilter]) return false
          if (search.length === 0) return true
          return (
            module.label.toLowerCase().includes(search) ||
            module.description.toLowerCase().includes(search) ||
            entry.label.toLowerCase().includes(search) ||
            entry.permission.toLowerCase().includes(search)
          )
        })
        if (entries.length === 0) return null
        return { ...module, entries }
      })
      .filter((module): module is PermissionMatrixModule => module !== null)
  }, [modules, moduleFilter, actionFilter, roleFilter, search])

  function clearFilters() {
    setSearchInput('')
    setModuleFilter('ALL')
    setActionFilter('ALL')
    setRoleFilter('ALL')
  }

  const visibleEntries = filteredModules.reduce((total, module) => total + module.entries.length, 0)

  return (
    <section className="rounded-xl border border-border bg-card" aria-label="Role and permission matrix">
      <div className="flex items-start gap-3 border-b border-border px-5 py-4">
        <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <ShieldCheck className="size-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-foreground">Role &amp; permission matrix</h2>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            Modules, actions and roles allowed by the central permission policy. The same policy
            filters navigation, guards routes and is enforced inside every service.
          </p>
        </div>
      </div>

      <div className="space-y-4 px-5 py-5">
        <div className="grid gap-3 sm:grid-cols-3">
          {ROLES.map((role) => (
            <div key={role} className="rounded-lg border border-border bg-muted/20 px-4 py-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-foreground">{ROLE_LABELS[role]}</p>
                <span className="rounded-md border border-border bg-background px-1.5 py-0.5 text-[11px] font-medium text-foreground tabular-nums">
                  {roleCounts[role]} / {totalPermissions}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {ROLE_DESCRIPTIONS[role]}
              </p>
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <SearchInput
            value={searchInput}
            onChange={setSearchInput}
            placeholder="Search module, permission or action…"
            ariaLabel="Search the permission matrix"
            containerClassName="w-full lg:max-w-sm"
          />
          <FilterPopover
            title="Filter permission matrix"
            filters={[
              {
                key: 'module',
                label: 'Module',
                value: moduleFilter,
                options: [
                  { value: 'ALL', label: 'All modules' },
                  ...modules.map((module) => ({ value: module.id, label: module.label })),
                ],
                onChange: (value) => setModuleFilter(value || 'ALL'),
              },
              {
                key: 'action',
                label: 'Action',
                value: actionFilter,
                options: [
                  { value: 'ALL', label: 'All actions' },
                  ...PERMISSION_ACTIONS.map((action) => ({
                    value: action,
                    label: PERMISSION_ACTION_LABELS[action],
                  })),
                ],
                onChange: (value) => setActionFilter(value as PermissionAction | 'ALL'),
              },
              {
                key: 'role',
                label: 'Role',
                value: roleFilter,
                options: [
                  { value: 'ALL', label: 'All roles' },
                  ...ROLES.map((role) => ({ value: role, label: ROLE_LABELS[role] })),
                ],
                onChange: (value) => setRoleFilter(value as Role | 'ALL'),
              },
            ]}
            onClear={clearFilters}
          />
        </div>

        {isLoading ? (
          <LoadingSkeleton variant="table" rows={8} columns={6} label="Loading permission matrix" />
        ) : error ? (
          <ErrorState error={error} onRetry={onRetry} />
        ) : filteredModules.length === 0 ? (
          <EmptyState
            icon={FilterX}
            title="No permissions match these filters"
            description="Try another module, action or role selection, or clear the filters to show the full matrix."
            action={
              hasActiveFilters ? (
                <Button variant="outline" size="sm" onClick={clearFilters}>
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <Table>
              <caption className="sr-only">
                Permission matrix of modules, actions and roles ({visibleEntries} permissions shown)
              </caption>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-[230px]">Permission</TableHead>
                  <TableHead className="min-w-[110px]">Action</TableHead>
                  {ROLES.map((role) => (
                    <TableHead key={role} className="min-w-[120px] text-center">
                      {ROLE_LABELS[role]}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredModules.map((module) => (
                  <Fragment key={module.id}>
                    <TableRow className="bg-muted/40 hover:bg-muted/40">
                      <TableCell colSpan={5} className="py-2.5">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <span className="text-xs font-semibold text-foreground">
                            {module.label}
                          </span>
                          <span className="text-[11px] text-muted-foreground">
                            {module.description}
                          </span>
                        </div>
                      </TableCell>
                    </TableRow>
                    {module.entries.map((entry) => (
                      <TableRow key={entry.permission}>
                        <TableCell className="whitespace-normal">
                          <p className="text-sm text-foreground">{entry.label}</p>
                          <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                            {entry.permission}
                          </p>
                        </TableCell>
                        <TableCell>
                          <StatusBadge
                            label={PERMISSION_ACTION_LABELS[entry.action]}
                            tone={ACTION_TONES[entry.action]}
                            withDot={false}
                          />
                        </TableCell>
                        {ROLES.map((role) => (
                          <TableCell key={role} className="text-center">
                            {entry.allowed[role] ? (
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-success">
                                <Check className="size-3.5" aria-hidden="true" />
                                Allowed
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                                <Minus className="size-3.5" aria-hidden="true" />
                                <span aria-hidden="true">—</span>
                                <span className="sr-only">Not allowed</span>
                              </span>
                            )}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </Fragment>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        <p className="text-xs leading-relaxed text-muted-foreground">
          Showing {visibleEntries} of {totalPermissions} permissions across {modules.length} modules.
          This matrix is generated from the central <code className="font-mono">ROLE_PERMISSIONS</code>{' '}
          policy and cannot be edited at runtime in this demonstration.
        </p>
      </div>
    </section>
  )
}
