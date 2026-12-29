'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowRight,
  ClipboardList,
  Command,
  Search,
  SearchX,
  Users,
  type LucideIcon,
} from 'lucide-react'

import { useAuth } from '@/components/auth/auth-provider'
import { EmptyState } from '@/components/shared/empty-state'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { useDebouncedValue } from '@/hooks/use-debounce'
import { useServiceQuery } from '@/hooks/use-service-query'
import {
  BENEFICIARY_STATUS_META,
  CAMPAIGN_STATUS_META,
} from '@/lib/constants/labels'
import { NAV_GROUPS, getNavItemsForRole, type NavGroupId } from '@/lib/constants/navigation'
import { hasPermission } from '@/lib/constants/permissions'
import { beneficiaryService, campaignService } from '@/lib/services'
import type { Beneficiary, Campaign, PaginatedResult } from '@/lib/types'
import { maskNid } from '@/lib/utils/format'
import { cn } from '@/lib/utils'

interface SearchResultItem {
  id: string
  title: string
  subtitle?: string
  meta?: string
  href: string
  icon: LucideIcon
}

interface SearchSection {
  title: string
  items: SearchResultItem[]
}

const KBD_CLASS =
  'inline-flex min-w-5 items-center justify-center rounded border border-border bg-card px-1 py-0.5 font-mono text-[10px] text-muted-foreground'

function groupLabel(id: NavGroupId) {
  return NAV_GROUPS.find((group) => group.id === id)?.label ?? ''
}

export function GlobalSearch() {
  const router = useRouter()
  const { actor, user } = useAuth()
  const inputRef = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)

  const trimmedQuery = query.trim()
  const normalized = trimmedQuery.toLowerCase()
  const debouncedQuery = useDebouncedValue(trimmedQuery, 250)
  const searchRecords = open && debouncedQuery.length >= 2
  const recordQueryPending = open && normalized.length >= 2 && debouncedQuery !== trimmedQuery

  const canViewCampaigns = Boolean(actor && hasPermission(actor.role, 'campaigns.view'))
  const canViewBeneficiaries = Boolean(actor && hasPermission(actor.role, 'beneficiaries.view'))

  const { data: campaignResults, isLoading: campaignsLoading } =
    useServiceQuery<PaginatedResult<Campaign>>(
      searchRecords && canViewCampaigns && actor
        ? ['global-search-campaigns', actor.id, debouncedQuery]
        : null,
      () =>
        campaignService.list(
          {
            page: 1,
            pageSize: 4,
            search: debouncedQuery,
            sortBy: 'startDate',
            sortDirection: 'desc',
          },
          actor!,
        ),
    )

  const { data: beneficiaryResults, isLoading: beneficiariesLoading } =
    useServiceQuery<PaginatedResult<Beneficiary>>(
      searchRecords && canViewBeneficiaries && actor
        ? ['global-search-beneficiaries', actor.id, debouncedQuery]
        : null,
      () =>
        beneficiaryService.list(
          {
            page: 1,
            pageSize: 4,
            search: debouncedQuery,
            sortBy: 'registeredAt',
            sortDirection: 'desc',
          },
          actor!,
        ),
    )

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setOpen((current) => !current)
      }
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [])

  useEffect(() => {
    if (!open) return
    const timer = window.setTimeout(() => inputRef.current?.focus(), 30)
    return () => window.clearTimeout(timer)
  }, [open])

  useEffect(() => {
    setActiveIndex(0)
  }, [query, open])

  const pageItems = useMemo<SearchResultItem[]>(() => {
    const items = getNavItemsForRole(user?.role)
    return items
      .filter((item) => {
        if (!normalized) return true
        const haystack = [
          item.label,
          item.description,
          groupLabel(item.group),
          ...(item.keywords ?? []),
        ]
          .join(' ')
          .toLowerCase()
        return haystack.includes(normalized)
      })
      .map((item) => ({
        id: `page-${item.href}`,
        title: item.label,
        subtitle: item.description,
        meta: groupLabel(item.group),
        href: item.href,
        icon: item.icon,
      }))
  }, [normalized, user?.role])

  const campaignItems = useMemo<SearchResultItem[]>(
    () =>
      (campaignResults?.items ?? []).map((campaign) => ({
        id: `campaign-${campaign.id}`,
        title: campaign.title,
        subtitle: `${campaign.code} · ${campaign.location.upazila}, ${campaign.location.district}`,
        meta: CAMPAIGN_STATUS_META[campaign.status].label,
        href: `/campaigns/list?q=${encodeURIComponent(campaign.code)}`,
        icon: ClipboardList,
      })),
    [campaignResults],
  )

  const beneficiaryItems = useMemo<SearchResultItem[]>(
    () =>
      (beneficiaryResults?.items ?? []).map((beneficiary) => ({
        id: `beneficiary-${beneficiary.id}`,
        title: beneficiary.fullName,
        subtitle: `${beneficiary.code} · NID ${maskNid(beneficiary.nid)} · ${beneficiary.location.upazila}`,
        meta: BENEFICIARY_STATUS_META[beneficiary.status].label,
        href: `/beneficiaries?q=${encodeURIComponent(beneficiary.code)}`,
        icon: Users,
      })),
    [beneficiaryResults],
  )

  const sections = useMemo<SearchSection[]>(() => {
    const next: SearchSection[] = []
    if (pageItems.length > 0) {
      next.push({ title: normalized ? 'Pages' : 'Jump to', items: pageItems })
    }
    if (!recordQueryPending && debouncedQuery.length >= 2 && campaignItems.length > 0) {
      next.push({ title: 'Campaigns', items: campaignItems })
    }
    if (!recordQueryPending && debouncedQuery.length >= 2 && beneficiaryItems.length > 0) {
      next.push({ title: 'Beneficiaries', items: beneficiaryItems })
    }
    return next
  }, [pageItems, campaignItems, beneficiaryItems, debouncedQuery.length, recordQueryPending])

  const flatResults = useMemo(() => sections.flatMap((section) => section.items), [sections])

  const recordsLoading =
    recordQueryPending ||
    (searchRecords &&
      ((canViewCampaigns && campaignsLoading) || (canViewBeneficiaries && beneficiariesLoading)))

  useEffect(() => {
    if (activeIndex > flatResults.length - 1) {
      setActiveIndex(Math.max(0, flatResults.length - 1))
    }
  }, [flatResults.length, activeIndex])

  useEffect(() => {
    if (!open) return
    document
      .getElementById(`global-search-option-${activeIndex}`)
      ?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex, open])

  const selectResult = useCallback(
    (item: SearchResultItem) => {
      setOpen(false)
      setQuery('')
      router.push(item.href)
    },
    [router],
  )

  function handleOpenChange(next: boolean) {
    setOpen(next)
    if (!next) setQuery('')
  }

  function handleInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    // Enter confirms IME composition (e.g. Bangla/Chinese input) instead of opening a result.
    if (event.nativeEvent.isComposing || event.keyCode === 229) return

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (flatResults.length > 0) setActiveIndex((index) => (index + 1) % flatResults.length)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      if (flatResults.length > 0) {
        setActiveIndex((index) => (index - 1 + flatResults.length) % flatResults.length)
      }
    } else if (event.key === 'Home') {
      event.preventDefault()
      setActiveIndex(0)
    } else if (event.key === 'End') {
      event.preventDefault()
      setActiveIndex(Math.max(0, flatResults.length - 1))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const item = flatResults[activeIndex]
      if (item) selectResult(item)
    }
  }

  const showEmpty = sections.length === 0 && !recordsLoading
  let runningIndex = 0

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open global search"
        className="hidden h-8 w-52 items-center gap-2 rounded-lg border border-border bg-background/70 px-2.5 text-xs text-muted-foreground transition-colors outline-none hover:border-primary/30 hover:bg-muted/60 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 md:flex lg:w-64"
      >
        <Search className="size-3.5 shrink-0" aria-hidden="true" />
        <span className="flex-1 truncate text-left">Search workspace…</span>
        <span className={cn(KBD_CLASS, 'gap-0.5 border-0 bg-muted px-1')}>
          <Command className="size-2.5" aria-hidden="true" />K
        </span>
      </button>
      <Button
        variant="ghost"
        size="icon"
        className="md:hidden"
        onClick={() => setOpen(true)}
        aria-label="Open global search"
      >
        <Search aria-hidden="true" />
      </Button>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent
          showCloseButton={false}
          className="top-[10svh] w-[calc(100%-1.5rem)] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-xl"
        >
          <DialogTitle className="sr-only">Global search</DialogTitle>
          <DialogDescription className="sr-only">
            Search workspace pages, campaigns and beneficiary households.
          </DialogDescription>

          <div className="flex items-center gap-2.5 border-b border-border px-4">
            <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <input
              ref={inputRef}
              type="text"
              role="combobox"
              aria-expanded="true"
              aria-controls="global-search-results"
              aria-autocomplete="list"
              aria-activedescendant={
                flatResults.length > 0 ? `global-search-option-${activeIndex}` : undefined
              }
              aria-label="Search ReliefCare"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder="Search pages, campaigns, beneficiaries…"
              autoComplete="off"
              spellCheck={false}
              className="h-13 min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
            />
            <kbd className={cn(KBD_CLASS, 'hidden shrink-0 sm:inline-flex')}>Esc</kbd>
          </div>

          <div
            id="global-search-results"
            role="listbox"
            aria-label="Search results"
            className="max-h-[min(24rem,60svh)] overflow-y-auto p-2"
          >
            {sections.map((section) => (
              <div
                key={section.title}
                role="group"
                aria-labelledby={`global-search-group-${section.title}`}
                className="py-1"
              >
                <p
                  id={`global-search-group-${section.title}`}
                  className="px-2 pt-2 pb-1 text-[10.5px] font-semibold tracking-[0.14em] text-muted-foreground uppercase"
                >
                  {section.title}
                </p>
                <ul>
                  {section.items.map((item) => {
                    const index = runningIndex
                    runningIndex += 1
                    const active = index === activeIndex
                    const Icon = item.icon
                    return (
                      <li key={item.id} role="presentation">
                        <div
                          id={`global-search-option-${index}`}
                          role="option"
                          aria-selected={active}
                          onMouseMove={() => {
                            if (activeIndex !== index) setActiveIndex(index)
                          }}
                          onClick={() => selectResult(item)}
                          className={cn(
                            'flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 transition-colors',
                            active ? 'bg-accent text-accent-foreground' : 'text-foreground',
                          )}
                        >
                          <span
                            className={cn(
                              'flex size-8 shrink-0 items-center justify-center rounded-lg border',
                              active
                                ? 'border-primary/25 bg-primary/10 text-primary'
                                : 'border-border bg-muted/60 text-muted-foreground',
                            )}
                          >
                            <Icon className="size-4" aria-hidden="true" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium text-foreground">
                              {item.title}
                            </span>
                            {item.subtitle && (
                              <span className="block truncate text-xs text-muted-foreground">
                                {item.subtitle}
                              </span>
                            )}
                          </span>
                          {item.meta && (
                            <span className="hidden shrink-0 rounded-full border border-border bg-card px-2 py-0.5 text-[10.5px] font-medium text-muted-foreground sm:inline-block">
                              {item.meta}
                            </span>
                          )}
                          <ArrowRight
                            className={cn(
                              'size-3.5 shrink-0',
                              active ? 'text-primary' : 'text-transparent',
                            )}
                            aria-hidden="true"
                          />
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </div>
            ))}

            {recordsLoading && (
              <div className="space-y-2 px-2 py-3">
                <p className="text-[10.5px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                  Searching records…
                </p>
                <LoadingSkeleton variant="list" rows={2} label="Searching records" />
              </div>
            )}

            {showEmpty && (
              <EmptyState
                icon={SearchX}
                compact
                title={normalized ? `No matches for “${query.trim()}”` : 'Start typing to search'}
                description={
                  normalized
                    ? 'Try a campaign code, beneficiary name, NID or a page name.'
                    : 'Search across workspace pages, campaigns and beneficiary households.'
                }
              />
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-muted/40 px-4 py-2.5 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <kbd className={KBD_CLASS}>↑</kbd>
              <kbd className={KBD_CLASS}>↓</kbd>
              <span className="ml-0.5">navigate</span>
              <span aria-hidden="true" className="mx-1 text-muted-foreground/40">
                ·
              </span>
              <kbd className={KBD_CLASS}>↵</kbd>
              <span className="ml-0.5">open</span>
            </span>
            <span className="hidden items-center gap-1.5 sm:flex">
              <kbd className={cn(KBD_CLASS, 'gap-0.5')}>
                <Command className="size-2.5" aria-hidden="true" />K
              </kbd>
              <span className="ml-0.5">to search anywhere</span>
            </span>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
