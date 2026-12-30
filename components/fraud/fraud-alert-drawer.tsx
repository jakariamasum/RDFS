'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import {
  CheckCircle2,
  ExternalLink,
  History,
  Info,
  Loader2,
  Play,
  RotateCcw,
  ShieldAlert,
  Upload,
  UserCheck,
  XCircle,
  type LucideIcon,
} from 'lucide-react'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import { DetailDrawer } from '@/components/shared/detail-drawer'
import { ErrorState } from '@/components/shared/error-state'
import { FormSelect } from '@/components/shared/form-select'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import {
  FraudCategoryBadge,
  FraudStatusBadge,
  SeverityBadge,
} from '@/components/fraud/fraud-badges'
import { useServiceQuery } from '@/hooks/use-service-query'
import {
  FRAUD_EVIDENCE_TYPES,
  FRAUD_INTERPRETATION_NOTICE,
  FRAUD_METADATA_NOTICE,
} from '@/lib/constants/fraud'
import { FRAUD_STATUS_META, SEVERITY_META } from '@/lib/constants/labels'
import { hasPermission } from '@/lib/constants/permissions'
import { fraudService, getErrorMessage } from '@/lib/services'
import type {
  FraudAlertDetailData,
  FraudEvidence,
  FraudInvestigationEventKind,
} from '@/lib/types'
import { cn } from '@/lib/utils'
import { formatDateTime } from '@/lib/utils/format'

const EVENT_ICONS: Record<FraudInvestigationEventKind, LucideIcon> = {
  DETECTED: ShieldAlert,
  ASSIGNED: UserCheck,
  INVESTIGATION_STARTED: Play,
  NOTE: History,
  EVIDENCE: Upload,
  STATUS_CHANGE: RotateCcw,
  RESOLVED: CheckCircle2,
  DISMISSED: XCircle,
}

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 space-y-0.5">
      <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
        {label}
      </dt>
      <dd className="text-sm break-words text-foreground">{children}</dd>
    </div>
  )
}

function LinkedRecord({
  label,
  href,
  title,
  subtitle,
}: {
  label: string
  href: string | null
  title: string | null
  subtitle?: string | null
}) {
  return (
    <div className="min-w-0 rounded-lg border border-border bg-muted/20 px-3 py-2.5">
      <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
        {label}
      </dt>
      <dd className="mt-1 min-w-0">
        {title ? (
          href ? (
            <Link
              href={href}
              className="inline-flex items-center gap-1 rounded-sm text-sm font-medium text-foreground hover:text-primary hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              {title}
              <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
            </Link>
          ) : (
            <span className="text-sm font-medium text-foreground">{title}</span>
          )
        ) : (
          <span className="text-xs text-muted-foreground">Not linked</span>
        )}
        {subtitle && title && (
          <p className="mt-0.5 text-[11px] text-muted-foreground">{subtitle}</p>
        )}
      </dd>
    </div>
  )
}

function EvidenceItem({ evidence }: { evidence: FraudEvidence }) {
  return (
    <li className="rounded-lg border border-border bg-card px-3.5 py-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-foreground">{evidence.label}</p>
          <p className="mt-1 text-xs leading-relaxed break-words text-muted-foreground">
            {evidence.value}
          </p>
        </div>
        {evidence.kind === 'UPLOAD' && (
          <Badge variant="outline" className="shrink-0 text-[10px] font-medium text-muted-foreground">
            Metadata only
          </Badge>
        )}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
        <span>{evidence.source}</span>
        <span>{formatDateTime(evidence.recordedAt)}</span>
        <span>{evidence.recordedByName}</span>
        {evidence.href && (
          <Link
            href={evidence.href}
            className="inline-flex items-center gap-1 rounded-sm font-medium text-primary hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            Open record
            <ExternalLink className="size-3" aria-hidden="true" />
          </Link>
        )}
      </div>
    </li>
  )
}

export interface FraudAlertDrawerProps {
  alertId: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onChanged?: () => void | Promise<void>
  onSelectAlert?: (id: string) => void
}

export function FraudAlertDrawer({
  alertId,
  open,
  onOpenChange,
  onChanged,
  onSelectAlert,
}: FraudAlertDrawerProps) {
  const { actor, user } = useAuth()
  const canManage = Boolean(user && hasPermission(user.role, 'fraud.manage'))

  const [pending, setPending] = useState<string | null>(null)
  const [investigatorId, setInvestigatorId] = useState('')
  const [note, setNote] = useState('')
  const [resolutionNote, setResolutionNote] = useState('')
  const [showEvidenceForm, setShowEvidenceForm] = useState(false)
  const [evidenceLabel, setEvidenceLabel] = useState('')
  const [evidenceType, setEvidenceType] = useState<string>(FRAUD_EVIDENCE_TYPES[0])
  const [evidenceReference, setEvidenceReference] = useState('')
  const [evidenceNotes, setEvidenceNotes] = useState('')
  const [evidenceSizeKb, setEvidenceSizeKb] = useState('')

  const { data, error, isLoading, mutate } = useServiceQuery<FraudAlertDetailData>(
    actor && open && alertId ? ['fraud-alert', actor.id, alertId] : null,
    () => fraudService.getAlertDetail(actor!, alertId!),
  )

  useEffect(() => {
    setNote('')
    setResolutionNote('')
    setPending(null)
    setShowEvidenceForm(false)
    setEvidenceLabel('')
    setEvidenceType(FRAUD_EVIDENCE_TYPES[0])
    setEvidenceReference('')
    setEvidenceNotes('')
    setEvidenceSizeKb('')
  }, [alertId])

  useEffect(() => {
    setInvestigatorId(data?.alert.assignedTo ?? '')
  }, [data?.alert.id, data?.alert.assignedTo])

  const alert = data?.alert
  const isActive = alert ? alert.status === 'OPEN' || alert.status === 'UNDER_INVESTIGATION' : false
  const busy = pending !== null

  async function refresh() {
    await mutate()
    await onChanged?.()
  }

  async function runAction(key: string, work: () => Promise<unknown>, successMessage: string) {
    if (!actor || !alert) return
    setPending(key)
    try {
      await work()
      toast.success(successMessage)
      await refresh()
    } catch (actionError) {
      toast.error(getErrorMessage(actionError))
    } finally {
      setPending(null)
    }
  }

  async function handleAssign() {
    if (!actor || !alert || !investigatorId) return
    await runAction(
      'assign',
      () => fraudService.assignInvestigator(actor, alert.id, investigatorId),
      'Investigator assigned. The change is recorded in the audit log.',
    )
  }

  async function handleStart() {
    if (!actor || !alert) return
    await runAction(
      'start',
      () => fraudService.startInvestigation(actor, alert.id),
      'Investigation started.',
    )
  }

  async function handleReopen() {
    if (!actor || !alert) return
    await runAction(
      'reopen',
      () => fraudService.changeAlertStatus(actor, alert.id, 'OPEN'),
      'Alert returned to the open queue.',
    )
  }

  async function handleAddNote() {
    if (!actor || !alert) return
    setPending('note')
    try {
      await fraudService.addInvestigationNote(actor, alert.id, note)
      toast.success('Investigation note added.')
      setNote('')
      await refresh()
    } catch (noteError) {
      toast.error(getErrorMessage(noteError))
    } finally {
      setPending(null)
    }
  }

  async function handleAddEvidence() {
    if (!actor || !alert) return
    if (evidenceLabel.trim().length < 2) {
      toast.error('Enter a short label for the evidence metadata.')
      return
    }
    const parsedSize = evidenceSizeKb.trim() === '' ? undefined : Number(evidenceSizeKb)
    if (parsedSize !== undefined && (!Number.isFinite(parsedSize) || parsedSize <= 0)) {
      toast.error('Evidence size must be a positive number of kilobytes.')
      return
    }
    setPending('evidence')
    try {
      await fraudService.uploadEvidenceMetadata(actor, alert.id, {
        label: evidenceLabel,
        evidenceType,
        reference: evidenceReference || undefined,
        notes: evidenceNotes || undefined,
        sizeKb: parsedSize,
      })
      toast.success('Evidence metadata added. No file was uploaded in this demonstration.')
      setEvidenceLabel('')
      setEvidenceReference('')
      setEvidenceNotes('')
      setEvidenceSizeKb('')
      setShowEvidenceForm(false)
      await refresh()
    } catch (evidenceError) {
      toast.error(getErrorMessage(evidenceError))
    } finally {
      setPending(null)
    }
  }

  async function handleResolve() {
    if (!actor || !alert) return
    await runAction(
      'resolve',
      () => fraudService.resolveAlert(actor, alert.id, resolutionNote),
      'Alert resolved with a recorded explanation.',
    )
  }

  async function handleDismiss() {
    if (!actor || !alert) return
    await runAction(
      'dismiss',
      () => fraudService.dismissAlert(actor, alert.id, resolutionNote),
      'Alert dismissed as a false positive with a recorded explanation.',
    )
  }

  return (
    <DetailDrawer
      open={open}
      onOpenChange={onOpenChange}
      width="xl"
      eyebrow={alert ? `${alert.code} · ${alert.ruleCode}` : 'Fraud alert'}
      title={alert?.summary ?? 'Alert details'}
      description={
        alert
          ? `Investigation details for fraud alert ${alert.code}, raised by rule ${alert.ruleCode}.`
          : 'Fraud alert investigation details.'
      }
      badges={
        alert ? (
          <>
            <SeverityBadge severity={alert.severity} />
            <FraudStatusBadge status={alert.status} />
            <FraudCategoryBadge category={alert.category} compact />
          </>
        ) : undefined
      }
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            Every investigation action is recorded in the audit log.
          </p>
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </div>
      }
    >
      {isLoading && !data ? (
        <LoadingSkeleton variant="detail" />
      ) : error && !data ? (
        <ErrorState error={error} onRetry={() => mutate()} />
      ) : data && alert ? (
        <>
          <div className="flex items-start gap-2.5 rounded-lg border border-info/30 bg-info/5 px-3.5 py-3">
            <Info className="mt-0.5 size-4 shrink-0 text-info" aria-hidden="true" />
            <p className="text-xs leading-relaxed text-muted-foreground">{FRAUD_INTERPRETATION_NOTICE}</p>
          </div>

          <section aria-labelledby="fraud-detection-heading" className="space-y-3">
            <h3
              id="fraud-detection-heading"
              className="text-sm font-semibold tracking-tight text-foreground"
            >
              Detection
            </h3>
            <div className="space-y-3 rounded-lg border border-border bg-card p-4">
              <div>
                <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                  Triggered rule
                </p>
                <p className="mt-1 text-sm font-medium text-foreground">
                  {alert.ruleCode} · {data.rule?.name ?? alert.ruleName}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                  Detection reason
                </p>
                <p className="mt-1 text-sm leading-relaxed text-foreground">{alert.detectionReason}</p>
              </div>
              <dl className="grid grid-cols-2 gap-3 pt-1">
                <DetailRow label="Alert ID">
                  <span className="font-mono text-xs">{alert.code}</span>
                </DetailRow>
                <DetailRow label="Detected">{formatDateTime(alert.detectedAt)}</DetailRow>
                <DetailRow label="Severity">{SEVERITY_META[alert.severity].label}</DetailRow>
                <DetailRow label="Investigator">
                  {alert.assignedToName ?? 'Not assigned'}
                </DetailRow>
              </dl>
            </div>
          </section>

          <section aria-labelledby="fraud-records-heading" className="space-y-3">
            <h3
              id="fraud-records-heading"
              className="text-sm font-semibold tracking-tight text-foreground"
            >
              Related records
            </h3>
            <dl className="grid gap-2.5 sm:grid-cols-2">
              <LinkedRecord
                label="Beneficiary"
                href={data.beneficiary ? `/beneficiaries/${data.beneficiary.id}` : null}
                title={data.beneficiary?.fullName ?? null}
                subtitle={
                  data.beneficiary
                    ? `${data.beneficiary.code} · ${data.beneficiary.location.upazila}, ${data.beneficiary.location.district}`
                    : null
                }
              />
              <LinkedRecord
                label="Campaign"
                href={data.campaign ? `/campaigns/${data.campaign.id}` : null}
                title={data.campaign?.title ?? null}
                subtitle={
                  data.campaign
                    ? `${data.campaign.code} · ${data.campaign.location.upazila}, ${data.campaign.location.district}`
                    : null
                }
              />
              <LinkedRecord
                label="Application"
                href={data.application ? `/applications/${data.application.id}` : null}
                title={data.application?.code ?? null}
                subtitle={
                  data.application ? data.application.status.replaceAll('_', ' ') : null
                }
              />
              <LinkedRecord
                label="Distribution"
                href={data.distribution ? `/distribution/${data.distribution.id}` : null}
                title={data.distribution?.code ?? null}
                subtitle={
                  data.distribution
                    ? `${data.distribution.packageName} · ${data.distribution.status.replaceAll('_', ' ')}`
                    : null
                }
              />
              <LinkedRecord
                label="Officer"
                href={null}
                title={data.officer?.name ?? null}
                subtitle={
                  data.officer
                    ? `${data.officer.designation} · ${data.officer.organization}`
                    : null
                }
              />
              <LinkedRecord
                label="Inventory transaction"
                href={data.inventoryTransaction ? '/inventory/transactions' : null}
                title={data.inventoryTransaction?.code ?? null}
                subtitle={
                  data.inventoryTransaction
                    ? `${data.inventoryTransaction.itemName} · ${data.inventoryTransaction.type.replaceAll('_', ' ')}`
                    : null
                }
              />
            </dl>
          </section>

          <section aria-labelledby="fraud-evidence-heading" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3
                id="fraud-evidence-heading"
                className="text-sm font-semibold tracking-tight text-foreground"
              >
                Supporting evidence
              </h3>
              <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums">
                {alert.evidence.length}
              </span>
            </div>
            <ul className="space-y-2.5">
              {alert.evidence.map((item) => (
                <EvidenceItem key={item.id} evidence={item} />
              ))}
            </ul>
          </section>

          <section aria-labelledby="fraud-workflow-heading" className="space-y-3">
            <h3
              id="fraud-workflow-heading"
              className="text-sm font-semibold tracking-tight text-foreground"
            >
              Investigation workflow
            </h3>

            {!canManage && (
              <p className="rounded-lg border border-border bg-muted/30 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground">
                Your role can review alerts and their evidence. Assigning investigators, recording
                notes and changing status require the fraud management permission.
              </p>
            )}

            {canManage && isActive && (
              <div className="space-y-4 rounded-lg border border-border bg-card p-4">
                <div className="space-y-2">
                  <Label htmlFor="fraud-investigator">Assign investigator</Label>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <FormSelect
                      id="fraud-investigator"
                      value={investigatorId}
                      onValueChange={setInvestigatorId}
                      options={data.investigators.map((investigator) => ({
                        value: investigator.id,
                        label: `${investigator.name} — ${investigator.designation}`,
                      }))}
                      placeholder="Select an investigator"
                      disabled={busy}
                      ariaLabel="Assign investigator"
                      className="sm:flex-1"
                    />
                    <Button
                      variant="outline"
                      onClick={handleAssign}
                      disabled={busy || !investigatorId || investigatorId === alert.assignedTo}
                    >
                      {pending === 'assign' && <Loader2 className="animate-spin" aria-hidden="true" />}
                      Assign
                    </Button>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Currently assigned to {alert.assignedToName ?? 'nobody'}.
                  </p>
                </div>

                <Separator />

                <div className="flex flex-wrap items-center gap-2">
                  {alert.status === 'OPEN' ? (
                    <Button onClick={handleStart} disabled={busy}>
                      {pending === 'start' ? (
                        <Loader2 className="animate-spin" aria-hidden="true" />
                      ) : (
                        <Play aria-hidden="true" />
                      )}
                      Start investigation
                    </Button>
                  ) : (
                    <Button variant="outline" onClick={handleReopen} disabled={busy}>
                      {pending === 'reopen' ? (
                        <Loader2 className="animate-spin" aria-hidden="true" />
                      ) : (
                        <RotateCcw aria-hidden="true" />
                      )}
                      Return to open queue
                    </Button>
                  )}
                  <span className="text-[11px] text-muted-foreground">
                    Current status: {FRAUD_STATUS_META[alert.status].label}
                  </span>
                </div>
              </div>
            )}

            {canManage && isActive && (
              <div className="space-y-2 rounded-lg border border-border bg-card p-4">
                <Label htmlFor="fraud-note">Add investigation note</Label>
                <Textarea
                  id="fraud-note"
                  rows={3}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="Record what was checked, who was contacted or what still needs confirming…"
                  disabled={busy}
                />
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] text-muted-foreground">
                    Notes are appended to the investigation history and audit trail.
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleAddNote}
                    disabled={busy || note.trim().length < 3}
                  >
                    {pending === 'note' && <Loader2 className="animate-spin" aria-hidden="true" />}
                    Add note
                  </Button>
                </div>
              </div>
            )}

            {canManage && isActive && (
              <div className="space-y-3 rounded-lg border border-border bg-card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-foreground">Upload evidence metadata</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
                      {FRAUD_METADATA_NOTICE}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowEvidenceForm((value) => !value)}
                    disabled={busy}
                    aria-expanded={showEvidenceForm}
                  >
                    <Upload aria-hidden="true" />
                    {showEvidenceForm ? 'Hide form' : 'Add metadata'}
                  </Button>
                </div>
                {showEvidenceForm && (
                  <div className="grid gap-3 rounded-lg border border-dashed border-border p-3 sm:grid-cols-2">
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor="fraud-evidence-label">Evidence file label</Label>
                      <Input
                        id="fraud-evidence-label"
                        value={evidenceLabel}
                        onChange={(event) => setEvidenceLabel(event.target.value)}
                        placeholder="e.g. field-visit-photo-2026-04-18.jpg"
                        maxLength={120}
                        disabled={busy}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="fraud-evidence-type">Evidence type</Label>
                      <FormSelect
                        id="fraud-evidence-type"
                        value={evidenceType}
                        onValueChange={setEvidenceType}
                        options={FRAUD_EVIDENCE_TYPES.map((type) => ({ value: type, label: type }))}
                        disabled={busy}
                        ariaLabel="Evidence type"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="fraud-evidence-size">Size (KB, optional)</Label>
                      <Input
                        id="fraud-evidence-size"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        value={evidenceSizeKb}
                        onChange={(event) => setEvidenceSizeKb(event.target.value)}
                        placeholder="e.g. 248"
                        disabled={busy}
                      />
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor="fraud-evidence-reference">Reference (optional)</Label>
                      <Input
                        id="fraud-evidence-reference"
                        value={evidenceReference}
                        onChange={(event) => setEvidenceReference(event.target.value)}
                        placeholder="e.g. FV-2026-0418 or file registry number"
                        maxLength={80}
                        disabled={busy}
                      />
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor="fraud-evidence-notes">Notes (optional)</Label>
                      <Textarea
                        id="fraud-evidence-notes"
                        rows={2}
                        value={evidenceNotes}
                        onChange={(event) => setEvidenceNotes(event.target.value)}
                        placeholder="Describe what the evidence shows and where it is stored."
                        maxLength={500}
                        disabled={busy}
                      />
                    </div>
                    <div className="flex justify-end sm:col-span-2">
                      <Button size="sm" onClick={handleAddEvidence} disabled={busy}>
                        {pending === 'evidence' && (
                          <Loader2 className="animate-spin" aria-hidden="true" />
                        )}
                        Add evidence metadata
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {canManage && isActive && alert.status === 'UNDER_INVESTIGATION' && (
              <div className="space-y-2 rounded-lg border border-border bg-card p-4">
                <Label htmlFor="fraud-resolution">Resolution explanation</Label>
                <Textarea
                  id="fraud-resolution"
                  rows={3}
                  value={resolutionNote}
                  onChange={(event) => setResolutionNote(event.target.value)}
                  placeholder="Explain what was confirmed, or why this alert is a false positive…"
                  maxLength={2000}
                  disabled={busy}
                />
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  Required (at least 10 characters). Resolving or dismissing an alert closes it and
                  records the explanation in the history and audit log.
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button onClick={handleResolve} disabled={busy}>
                    {pending === 'resolve' && <Loader2 className="animate-spin" aria-hidden="true" />}
                    <CheckCircle2 aria-hidden="true" />
                    Resolve alert
                  </Button>
                  <Button variant="outline" onClick={handleDismiss} disabled={busy}>
                    {pending === 'dismiss' && <Loader2 className="animate-spin" aria-hidden="true" />}
                    <XCircle aria-hidden="true" />
                    Dismiss as false positive
                  </Button>
                </div>
              </div>
            )}

            {canManage && isActive && alert.status === 'OPEN' && (
              <p className="rounded-lg border border-border bg-muted/30 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground">
                Start the investigation to record a resolution explanation or dismiss this alert as
                a false positive. An alert is never proof of fraud on its own.
              </p>
            )}

            {!isActive && (
              <div
                className={cn(
                  'rounded-lg border px-3.5 py-3.5',
                  alert.status === 'RESOLVED'
                    ? 'border-success/30 bg-success/5'
                    : 'border-border bg-muted/30',
                )}
              >
                <div className="flex items-center gap-2">
                  {alert.status === 'RESOLVED' ? (
                    <CheckCircle2 className="size-4 text-success" aria-hidden="true" />
                  ) : (
                    <XCircle className="size-4 text-muted-foreground" aria-hidden="true" />
                  )}
                  <p className="text-sm font-medium text-foreground">
                    {alert.status === 'RESOLVED'
                      ? 'Resolved'
                      : 'Dismissed as a false positive'}
                  </p>
                  <span className="ml-auto text-[11px] text-muted-foreground tabular-nums">
                    {formatDateTime(alert.resolvedAt)}
                  </span>
                </div>
                {alert.resolution && (
                  <p className="mt-2 text-xs leading-relaxed text-foreground">{alert.resolution}</p>
                )}
                <p className="mt-2 text-[11px] text-muted-foreground">
                  Closed alerts are read-only. The full record remains available in the history and
                  audit log.
                </p>
              </div>
            )}
          </section>

          <section aria-labelledby="fraud-history-heading" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3
                id="fraud-history-heading"
                className="text-sm font-semibold tracking-tight text-foreground"
              >
                Investigation history
              </h3>
              <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums">
                {alert.history.length} event{alert.history.length === 1 ? '' : 's'}
              </span>
            </div>
            <ol className="relative ml-2 space-y-4 border-l border-border pl-5">
              {alert.history.map((event) => {
                const Icon = EVENT_ICONS[event.kind]
                return (
                  <li key={event.id} className="relative">
                    <span
                      className="absolute top-0.5 -left-[29px] flex size-4 items-center justify-center rounded-full border border-border bg-card text-muted-foreground"
                      aria-hidden="true"
                    >
                      <Icon className="size-2.5" />
                    </span>
                    <div className="flex flex-wrap items-start justify-between gap-1.5">
                      <p className="text-sm font-medium text-foreground">{event.title}</p>
                      <span className="text-[11px] whitespace-nowrap text-muted-foreground tabular-nums">
                        {formatDateTime(event.at)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {event.byName} · {FRAUD_STATUS_META[event.status].label}
                    </p>
                    {event.note && (
                      <p className="mt-1.5 rounded-md bg-muted/50 px-2.5 py-2 text-xs leading-relaxed break-words text-foreground">
                        {event.note}
                      </p>
                    )}
                  </li>
                )
              })}
            </ol>
          </section>

          {data.relatedAlerts.length > 0 && (
            <section aria-labelledby="fraud-related-heading" className="space-y-2.5">
              <h3
                id="fraud-related-heading"
                className="text-sm font-semibold tracking-tight text-foreground"
              >
                Related alerts
              </h3>
              <ul className="space-y-2">
                {data.relatedAlerts.map((related) => (
                  <li key={related.id}>
                    <button
                      type="button"
                      onClick={() => onSelectAlert?.(related.id)}
                      disabled={!onSelectAlert}
                      className="w-full rounded-lg border border-border bg-card px-3.5 py-2.5 text-left transition-colors hover:border-primary/30 hover:bg-muted/40 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:cursor-default disabled:hover:border-border disabled:hover:bg-card"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {related.code}
                        </span>
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {related.ruleCode}
                        </span>
                        <SeverityBadge severity={related.severity} />
                        <FraudStatusBadge status={related.status} />
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-foreground">{related.summary}</p>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      ) : null}
    </DetailDrawer>
  )
}
