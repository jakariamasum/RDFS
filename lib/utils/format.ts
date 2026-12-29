import { format, formatDistanceToNow, isValid, parseISO } from 'date-fns'

const numberFormatter = new Intl.NumberFormat('en-IN')

function toDate(value: string | Date): Date | null {
  const date = value instanceof Date ? value : parseISO(value)
  return isValid(date) ? date : null
}

/** Formats an amount using Bangladeshi lakh/crore grouping: Tk 1,25,000 */
export function formatBdt(amount: number): string {
  return `Tk ${numberFormatter.format(Math.round(amount))}`
}

/** Compact BDT for KPI tiles: Tk 4.2 Cr / Tk 8.5 L / Tk 9,500 */
export function formatBdtCompact(amount: number): string {
  const abs = Math.abs(amount)
  if (abs >= 1_00_00_000) return `Tk ${trimZero(amount / 1_00_00_000)} Cr`
  if (abs >= 1_00_000) return `Tk ${trimZero(amount / 1_00_000)} L`
  if (abs >= 1_000) return `Tk ${trimZero(amount / 1_000)}k`
  return formatBdt(amount)
}

function trimZero(value: number): string {
  const rounded = Math.round(value * 10) / 10
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)
}

export function formatNumber(value: number): string {
  return numberFormatter.format(value)
}

export function formatDate(value: string | null | undefined, pattern = 'dd MMM yyyy'): string {
  if (!value) return '—'
  const date = toDate(value)
  return date ? format(date, pattern) : '—'
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—'
  const date = toDate(value)
  return date ? format(date, 'dd MMM yyyy, h:mm a') : '—'
}

export function formatRelativeTime(value: string | null | undefined): string {
  if (!value) return '—'
  const date = toDate(value)
  return date ? formatDistanceToNow(date, { addSuffix: true }) : '—'
}

export function toDateInputValue(value: string | null | undefined): string {
  if (!value) return ''
  const date = toDate(value)
  return date ? format(date, 'yyyy-MM-dd') : ''
}

export function toIsoDate(value: string): string {
  const date = parseIsoDateOnly(value)
  return date ? date.toISOString() : new Date(value).toISOString()
}

function parseIsoDateOnly(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const date = parseISO(`${value}T00:00:00.000Z`)
  return isValid(date) ? date : null
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

export function calculateAge(dateOfBirth: string): number {
  const dob = toDate(dateOfBirth)
  if (!dob) return 0
  const now = new Date()
  let age = now.getFullYear() - dob.getFullYear()
  const monthDelta = now.getMonth() - dob.getMonth()
  if (monthDelta < 0 || (monthDelta === 0 && now.getDate() < dob.getDate())) age -= 1
  return age
}

export function maskNid(nid: string): string {
  if (nid.length <= 4) return nid
  return `${nid.slice(0, 3)}${'•'.repeat(Math.max(4, nid.length - 7))}${nid.slice(-4)}`
}
