import type { PaginatedResult } from '@/lib/types'

/** Small artificial latency so loading states and async flows behave like a network. */
export function simulateLatency(ms = 140): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export function paginate<T>(items: T[], page: number, pageSize: number): PaginatedResult<T> {
  const safePageSize = Math.max(1, pageSize)
  const totalPages = Math.max(1, Math.ceil(items.length / safePageSize))
  const safePage = Math.min(Math.max(1, page), totalPages)
  const start = (safePage - 1) * safePageSize
  return {
    items: items.slice(start, start + safePageSize),
    total: items.length,
    page: safePage,
    pageSize: safePageSize,
    totalPages,
  }
}

export function nextCode(existing: Array<{ code?: string; ticketNo?: string }>, prefix: string): string {
  const year = new Date().getFullYear()
  let max = 0
  for (const row of existing) {
    const value = row.code ?? row.ticketNo ?? ''
    const match = value.match(/(\d+)$/)
    if (match) max = Math.max(max, Number(match[1]))
  }
  return `${prefix}-${year}-${String(max + 1).padStart(4, '0')}`
}

export function normalize(value: string | null | undefined): string {
  return (value ?? '').toLowerCase().trim()
}

export function compareValues(a: string | number, b: string | number): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b
  return String(a).localeCompare(String(b))
}

export class NotFoundError extends Error {
  constructor(entity: string, id: string) {
    super(`${entity} not found (${id})`)
    this.name = 'NotFoundError'
  }
}
