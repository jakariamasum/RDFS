'use client'

import { useEffect, useMemo, useState } from 'react'
import { Bell, CheckCheck, Inbox } from 'lucide-react'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { PageHeader } from '@/components/shared/page-header'
import { Pagination } from '@/components/shared/pagination'
import { SearchInput } from '@/components/shared/search-input'
import { Button } from '@/components/ui/button'
import { NotificationCard } from '@/components/notifications/notification-card'
import { NotificationPreferencesPanel } from '@/components/notifications/notification-preferences-panel'
import { useDebouncedValue } from '@/hooks/use-debounce'
import { useIntakeRefresh } from '@/hooks/use-intake-refresh'
import { useServiceQuery } from '@/hooks/use-service-query'
import {
  NOTIFICATION_CATEGORY_META,
  NOTIFICATION_CATEGORY_ORDER,
  NOTIFICATION_CENTER_PAGE_SIZE,
} from '@/lib/constants/notifications'
import { getErrorMessage, notificationService } from '@/lib/services'
import type {
  NotificationCategory,
  NotificationCenterData,
  NotificationExternalChannel,
  NotificationQuery,
} from '@/lib/types'
import { cn } from '@/lib/utils'
import { formatNumber } from '@/lib/utils/format'

type ReadState = NonNullable<NotificationQuery['readState']>

const READ_STATES: Array<{ value: ReadState; label: string }> = [
  { value: 'ALL', label: 'All' },
  { value: 'UNREAD', label: 'Unread' },
  { value: 'READ', label: 'Read' },
]

export function NotificationsView() {
  const { actor } = useAuth()
  const refreshAll = useIntakeRefresh()

  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput.trim(), 300)
  const [readState, setReadState] = useState<ReadState>('ALL')
  const [category, setCategory] = useState<NotificationCategory | 'ALL'>('ALL')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(NOTIFICATION_CENTER_PAGE_SIZE)
  const [busyKey, setBusyKey] = useState<string | null>(null)

  useEffect(() => {
    setPage(1)
  }, [search, readState, category])

  const query = useMemo<NotificationQuery>(
    () => ({
      page,
      pageSize,
      category,
      readState,
      search: search || undefined,
    }),
    [page, pageSize, category, readState, search],
  )

  const { data, error, isLoading, mutate } = useServiceQuery<NotificationCenterData>(
    actor ? ['notification-center', actor.id, query] : null,
    () => notificationService.getCenter(actor!, query),
  )

  const unread = data?.unread ?? 0
  const totalAll = data?.totalAll ?? 0
  const categoryCounts = new Map((data?.categories ?? []).map((entry) => [entry.category, entry]))
  const hasActiveFilters = searchInput.trim().length > 0 || readState !== 'ALL' || category !== 'ALL'

  function clearFilters() {
    setSearchInput('')
    setReadState('ALL')
    setCategory('ALL')
  }

  async function handleMarkRead(notificationId: string) {
    if (!actor) return
    setBusyKey(`read:${notificationId}`)
    try {
      await notificationService.markRead(actor.id, notificationId, actor)
      await mutate()
      await refreshAll()
    } catch (readError) {
      toast.error('Could not update notification', { description: getErrorMessage(readError) })
    } finally {
      setBusyKey(null)
    }
  }

  async function handleMarkAllRead() {
    if (!actor) return
    setBusyKey('read-all')
    try {
      await notificationService.markAllRead(actor.id, actor)
      await mutate()
      await refreshAll()
      toast.success('All notifications marked as read')
    } catch (readError) {
      toast.error('Could not update notifications', { description: getErrorMessage(readError) })
    } finally {
      setBusyKey(null)
    }
  }

  async function handleToggleCategory(target: NotificationCategory, enabled: boolean) {
    if (!actor) return
    setBusyKey(`category:${target}`)
    try {
      await notificationService.updatePreferences(actor, { categories: { [target]: enabled } })
      await mutate()
      await refreshAll()
      toast.success(
        `${NOTIFICATION_CATEGORY_META[target].label} notifications ${enabled ? 'turned on' : 'turned off'}`,
      )
    } catch (updateError) {
      toast.error('Could not save preferences', { description: getErrorMessage(updateError) })
    } finally {
      setBusyKey(null)
    }
  }

  async function handleToggleChannel(channel: NotificationExternalChannel, enabled: boolean) {
    if (!actor) return
    setBusyKey(`channel:${channel}`)
    try {
      await notificationService.updatePreferences(actor, { channels: { [channel]: enabled } })
      await mutate()
      await refreshAll()
      toast.success(
        `Simulated ${channel === 'PUSH' ? 'push' : channel === 'SMS' ? 'SMS' : 'email'} delivery ${enabled ? 'turned on' : 'turned off'}`,
      )
    } catch (updateError) {
      toast.error('Could not save preferences', { description: getErrorMessage(updateError) })
    } finally {
      setBusyKey(null)
    }
  }

  const readStateCount: Record<ReadState, number> = {
    ALL: totalAll,
    UNREAD: unread,
    READ: Math.max(0, totalAll - unread),
  }

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Bell}
        title="Notification center"
        description="Every update generated by business operations — application and verification updates, eligibility decisions, distributions, complaints, campaign announcements, system notices and fraud investigation assignments."
        meta={
          data ? (
            <span className="text-xs text-muted-foreground tabular-nums">
              {formatNumber(unread)} unread · {formatNumber(totalAll)} in history
            </span>
          ) : undefined
        }
        actions={
          <Button
            variant="outline"
            onClick={handleMarkAllRead}
            disabled={unread === 0 || busyKey !== null}
          >
            <CheckCheck aria-hidden="true" />
            {busyKey === 'read-all' ? 'Marking…' : 'Mark all as read'}
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <section className="rounded-xl border border-border bg-card" aria-label="Notifications">
            <div className="space-y-3 border-b border-border p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <SearchInput
                  value={searchInput}
                  onChange={setSearchInput}
                  placeholder="Search by title, message, category or related record…"
                  ariaLabel="Search notifications"
                  containerClassName="w-full sm:max-w-[380px]"
                />
                <div
                  role="group"
                  aria-label="Filter by read state"
                  className="inline-flex w-fit shrink-0 rounded-lg border border-border bg-muted/40 p-0.5"
                >
                  {READ_STATES.map((state) => {
                    const active = readState === state.value
                    return (
                      <button
                        key={state.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setReadState(state.value)}
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
                          active
                            ? 'bg-card text-foreground shadow-xs'
                            : 'text-muted-foreground hover:text-foreground',
                        )}
                      >
                        {state.label}
                        <span className="text-[10px] text-muted-foreground tabular-nums">
                          {readStateCount[state.value]}
                        </span>
                      </button>
                    )
                  })}
                </div>
                {hasActiveFilters && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={clearFilters}
                    className="self-start sm:self-auto"
                  >
                    Clear filters
                  </Button>
                )}
              </div>

              <div
                role="group"
                aria-label="Filter by notification category"
                className="flex flex-wrap gap-1.5"
              >
                <button
                  type="button"
                  aria-pressed={category === 'ALL'}
                  onClick={() => setCategory('ALL')}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
                    category === 'ALL'
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-card text-muted-foreground hover:border-primary/30 hover:bg-muted hover:text-foreground',
                  )}
                >
                  All categories
                  <span className="text-[10px] tabular-nums opacity-80">{totalAll}</span>
                </button>
                {NOTIFICATION_CATEGORY_ORDER.map((entry) => {
                  const meta = NOTIFICATION_CATEGORY_META[entry]
                  const summary = categoryCounts.get(entry)
                  const active = category === entry
                  return (
                    <button
                      key={entry}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setCategory(entry)}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
                        active
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-card text-muted-foreground hover:border-primary/30 hover:bg-muted hover:text-foreground',
                      )}
                    >
                      {meta.label}
                      <span className="text-[10px] tabular-nums opacity-80">
                        {summary?.unread ? summary.unread : (summary?.total ?? 0)}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            {isLoading ? (
              <div className="space-y-3 p-4">
                {Array.from({ length: 4 }).map((_, index) => (
                  <LoadingSkeleton key={index} variant="table" rows={2} columns={2} />
                ))}
              </div>
            ) : error && !data ? (
              <div className="p-4">
                <ErrorState error={error} onRetry={() => mutate()} />
              </div>
            ) : (data?.items.length ?? 0) === 0 ? (
              <EmptyState
                icon={Inbox}
                title={
                  hasActiveFilters ? 'No notifications match these filters' : 'No notifications yet'
                }
                description={
                  hasActiveFilters
                    ? 'Try a different search term, category or read state.'
                    : 'Updates from applications, verification, eligibility, distributions, complaints and fraud investigations will appear here.'
                }
                action={
                  hasActiveFilters ? (
                    <Button variant="outline" size="sm" onClick={clearFilters}>
                      Clear filters
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <>
                <div className="space-y-3 p-4">
                  {(data?.items ?? []).map((notification) => (
                    <NotificationCard
                      key={notification.id}
                      notification={notification}
                      busy={busyKey === `read:${notification.id}`}
                      onMarkRead={(item) => handleMarkRead(item.id)}
                    />
                  ))}
                </div>
                {data && (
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
                    itemLabel="notifications"
                  />
                )}
              </>
            )}
          </section>
        </div>

        <div className="space-y-4">
          {data ? (
            <NotificationPreferencesPanel
              preferences={data.preferences}
              busyKey={busyKey}
              onToggleCategory={(target, enabled) => void handleToggleCategory(target, enabled)}
              onToggleChannel={(channel, enabled) => void handleToggleChannel(channel, enabled)}
            />
          ) : (
            <div className="rounded-xl border border-border bg-card p-5">
              <LoadingSkeleton variant="table" rows={6} columns={2} />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
