import { redirect } from 'next/navigation'

/** Legacy Phase 01 route — the module now lives at `/audit-logs`. */
export default function ActivityRedirectPage() {
  redirect('/audit-logs')
}
