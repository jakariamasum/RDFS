'use client'

import Link from 'next/link'
import { useState } from 'react'
import {
  Archive,
  ArrowLeft,
  CheckCircle2,
  FileText,
  Flag,
  MessageSquareWarning,
  Paperclip,
  Plus,
  RefreshCw,
  ShieldAlert,
  StickyNote,
  UserPlus,
  XCircle,
  type LucideIcon,
} from 'lucide-react'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import { ActivityTimeline } from '@/components/shared/activity-timeline'
import { ErrorState } from '@/components/shared/error-state'
import { FormDialog } from '@/components/shared/form-dialog'
import { FormSelect } from '@/components/shared/form-select'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { PageHeader } from '@/components/shared/page-header'
import { SectionPanel } from '@/components/shared/section-panel'
import { StatusBadge } from '@/components/shared/status-badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  ComplaintCategoryBadge,
  ComplaintPriorityBadge,
  ComplaintStatusBadge,
} from '@/components/complaints/complaint-badges'
import { ComplaintsSubnav } from '@/components/complaints/complaints-subnav'
import { SeverityBadge } from '@/components/fraud/fraud-badges'
import { useIntakeRefresh } from '@/hooks/use-intake-refresh'
import { useServiceQuery } from '@/hooks/use-service-query'
import {
  COMPLAINT_CATEGORY_META,
  COMPLAINT_INTERNAL_NOTICE,
  COMPLAINT_NOTE_MAX,
  COMPLAINT_OPEN_STATUSES,
  COMPLAINT_PRIORITY_HINTS,
  COMPLAINT_PRIORITY_ORDER,
  COMPLAINT_RESOLUTION_MAX,
  COMPLAINT_STATUS_TRANSITIONS,
} from '@/lib/constants/complaints'
import {
  COMPLAINT_STATUS_META,
  DISTRIBUTION_STATUS_META,
  PRIORITY_META,
} from '@/lib/constants/labels'
import { hasPermission } from '@/lib/constants/permissions'
import { complaintService, getErrorMessage } from '@/lib/services'
import type {
  ComplaintDetailData,
  ComplaintEventKind,
  ComplaintStatus,
  Priority,
} from '@/lib/types'
import { cn } from '@/lib/utils'
import { formatDate, formatDateTime, formatRelativeTime, maskNid } from '@/lib/utils/format'

const EVENT_ICONS: Record<ComplaintEventKind, LucideIcon> = {
  SUBMITTED: FileText,
  STATUS_CHANGE: RefreshCw,
  ASSIGNED: UserPlus,
  PRIORITY_CHANGE: Flag,
  NOTE: StickyNote,
  EVIDENCE: Paperclip,
  RESOLVED: CheckCircle2,
  REJECTED: XCircle,
  CLOSED: Archive,
}

const EVENT_TONES: Record<ComplaintEventKind, 'info' | 'warning' | 'navy' | 'neutral' | 'success' | 'danger'> = {
  SUBMITTED: 'info',
  STATUS_CHANGE: 'warning',
  ASSIGNED: 'navy',
  PRIORITY_CHANGE: 'warning',
  NOTE: 'neutral',
  EVIDENCE: 'info',
  RESOLVED: 'success',
  REJECTED: 'danger',
  CLOSED: 'neutral',
}

const EVIDENCE_TYPES = [
  { value: 'image/jpeg', label: 'Photo (JPEG)' },
  { value: 'image/png', label: 'Photo (PNG)' },
  { value: 'application/pdf', label: 'Document (PDF)' },
  { value: 'text/plain', label: 'Text file' },
]

function DetailField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-xs leading-relaxed font-medium break-words text-foreground">
        {children}
      </dd>
    </div>
  )
}

export function ComplaintDetailView({ complaintId }: { complaintId: string }) {
  const { actor, user } = useAuth()
  const refreshAll = useIntakeRefresh()
  const canManage = Boolean(user && hasPermission(user.role, 'complaints.manage'))

  const { data, error, isLoading, mutate } = useServiceQuery<ComplaintDetailData>(
    actor ? ['complaint', actor.id, complaintId] : null,
    () => complaintService.getDetail(actor!, complaintId),
  )

  const [busy, setBusy] = useState<string | null>(null)
  const [statusOpen, setStatusOpen] = useState(false)
  const [targetStatus, setTargetStatus] = useState<string>('')
  const [statusNote, setStatusNote] = useState('')
  const [statusResolution, setStatusResolution] = useState('')
  const [assigneeChoice, setAssigneeChoice] = useState('')
  const [priorityChoice, setPriorityChoice] = useState('')
  const [noteBody, setNoteBody] = useState('')
  const [evidenceLabel, setEvidenceLabel] = useState('')
  const [evidenceFileName, setEvidenceFileName] = useState('')
  const [evidenceType, setEvidenceType] = useState('image/jpeg')
  const [evidenceSize, setEvidenceSize] = useState('')

  const complaint = data?.complaint

  async function run(
    actionKey: string,
    operation: () => Promise<unknown>,
    successMessage: string,
  ): Promise<boolean> {
    if (!actor) return false
    setBusy(actionKey)
    try {
      await operation()
      await mutate()
      await refreshAll()
      toast.success(successMessage)
      return true
    } catch (actionError) {
      toast.error('Could not update complaint', { description: getErrorMessage(actionError) })
      return false
    } finally {
      setBusy(null)
    }
  }

  async function handleAssign() {
    if (!actor || !complaint) return
    if (!assigneeChoice) {
      toast.error('Select an investigator to assign.')
      return
    }
    const ok = await run(
      'assign',
      () => complaintService.assign(actor, complaint.id, assigneeChoice),
      'Investigator assigned',
    )
    if (ok) setAssigneeChoice('')
  }

  async function handlePriority() {
    if (!actor || !complaint) return
    if (!priorityChoice) {
      toast.error('Select a priority to apply.')
      return
    }
    const ok = await run(
      'priority',
      () => complaintService.updatePriority(actor, complaint.id, priorityChoice as Priority),
      `Priority set to ${PRIORITY_META[priorityChoice as Priority].label}`,
    )
    if (ok) setPriorityChoice('')
  }

  async function handleStatusSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!actor || !complaint) return
    if (!targetStatus) {
      toast.error('Select the next status.')
      return
    }
    const next = targetStatus as ComplaintStatus
    if ((next === 'RESOLVED' || next === 'REJECTED') && statusResolution.trim().length < 10) {
      toast.error(
        next === 'RESOLVED'
          ? 'Record the resolution before marking the complaint resolved.'
          : 'Record the reason before rejecting the complaint.',
      )
      return
    }
    if (next === 'INVESTIGATING' && !complaint.assignedTo) {
      toast.error('Assign an investigator before starting the investigation.')
      return
    }
    const ok = await run(
      'status',
      () =>
        complaintService.changeStatus(actor, complaint.id, {
          status: next,
          note: statusNote,
          resolution:
            next === 'RESOLVED' || next === 'REJECTED'
              ? statusResolution
              : undefined,
        }),
      `Complaint marked ${COMPLAINT_STATUS_META[next].label.toLowerCase()}`,
    )
    if (ok) {
      setStatusOpen(false)
      setTargetStatus('')
      setStatusNote('')
      setStatusResolution('')
    }
  }

  async function handleAddNote(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!actor || !complaint) return
    if (noteBody.trim().length < 2) {
      toast.error('Add a note before saving.')
      return
    }
    const ok = await run(
      'note',
      () => complaintService.addInternalNote(actor, complaint.id, noteBody),
      'Internal note added',
    )
    if (ok) setNoteBody('')
  }

  async function handleAddEvidence(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!actor || !complaint) return
    if (evidenceLabel.trim().length < 2 || evidenceFileName.trim().length === 0) {
      toast.error('Add an attachment label and file name.')
      return
    }
    const sizeKb = Number(evidenceSize)
    if (!Number.isFinite(sizeKb) || sizeKb <= 0) {
      toast.error('Enter the file size in KB.')
      return
    }
    const ok = await run(
      'evidence',
      () =>
        complaintService.addEvidence(actor, complaint.id, {
          label: evidenceLabel,
          fileName: evidenceFileName,
          fileType: evidenceType,
          sizeKb,
        }),
      'Evidence metadata attached',
    )
    if (ok) {
      setEvidenceLabel('')
      setEvidenceFileName('')
      setEvidenceSize('')
    }
  }

  const allowedTransitions = complaint ? COMPLAINT_STATUS_TRANSITIONS[complaint.status] : []
  const isOpen = complaint ? COMPLAINT_OPEN_STATUSES.includes(complaint.status) : false
  const statusOptions = allowedTransitions.map((status) => ({
    value: status,
    label: COMPLAINT_STATUS_META[status].label,
  }))
  const assigneeOptions = (data?.assignees ?? []).map((entry) => ({
    value: entry.id,
    label: `${entry.name} · ${entry.activeComplaints} active`,
  }))
  const priorityOptions = COMPLAINT_PRIORITY_ORDER.map((priority) => ({
    value: priority,
    label: PRIORITY_META[priority].label,
  }))
  const selectedStatus = targetStatus as ComplaintStatus | ''
  const history = complaint ? [...complaint.history].sort((a, b) => a.createdAt.localeCompare(b.createdAt)) : []
  const internalNotes = complaint
    ? [...complaint.internalNotes].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    : []
  const attachments = complaint ? [...complaint.attachments].sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt)) : []

  return (
    <div className="space-y-6">
      <ComplaintsSubnav />

      <Link
        href="/complaints/list"
        className="inline-flex items-center gap-1.5 rounded-sm text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <ArrowLeft className="size-3.5" aria-hidden="true" />
        All complaints
      </Link>

      {isLoading ? (
        <LoadingSkeleton variant="page" />
      ) : error && !data ? (
        <ErrorState error={error} onRetry={() => mutate()} />
      ) : data && complaint ? (
        <>
          <PageHeader
            icon={MessageSquareWarning}
            title={complaint.subject}
            description={`${complaint.code} · ${COMPLAINT_CATEGORY_META[complaint.category].label} · Submitted ${formatDate(complaint.submittedAt)}`}
            meta={
              <>
                <ComplaintStatusBadge status={complaint.status} />
                <ComplaintPriorityBadge priority={complaint.priority} />
                <ComplaintCategoryBadge category={complaint.category} />
                <span className="text-xs text-muted-foreground">
                  Updated {formatRelativeTime(complaint.updatedAt)}
                </span>
              </>
            }
            actions={
              <>
                {canManage && allowedTransitions.length > 0 && (
                  <Button onClick={() => setStatusOpen(true)}>
                    <RefreshCw aria-hidden="true" />
                    Update status
                  </Button>
                )}
                <Link
                  href={`/complaints/list`}
                  className={cn(buttonVariants({ variant: 'outline' }))}
                >
                  Complaint list
                </Link>
              </>
            }
          />

          <div className="grid gap-4 lg:grid-cols-3">
            <div className="space-y-4 lg:col-span-2">
              <SectionPanel
                title="Complaint details"
                description={`Filed by ${data.beneficiary?.fullName ?? 'a beneficiary'}${data.campaign ? ` for ${data.campaign.title}` : ''}.`}
                bodyClassName="space-y-4"
              >
                <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
                  <DetailField label="Complaint ID">
                    <span className="font-mono">{complaint.code}</span>
                  </DetailField>
                  <DetailField label="Status">
                    {COMPLAINT_STATUS_META[complaint.status].label}
                  </DetailField>
                  <DetailField label="Priority">{PRIORITY_META[complaint.priority].label}</DetailField>
                  <DetailField label="Investigator">{complaint.assignedToName ?? 'Unassigned'}</DetailField>
                  <DetailField label="Submitted">
                    {formatDateTime(complaint.submittedAt)}
                  </DetailField>
                  <DetailField label="Last updated">
                    {formatDateTime(complaint.updatedAt)}
                  </DetailField>
                  <DetailField label="Resolution date">
                    {complaint.resolvedAt ? formatDateTime(complaint.resolvedAt) : 'Not decided yet'}
                  </DetailField>
                  <DetailField label="Attachments">
                    {attachments.length} file{attachments.length === 1 ? '' : 's'}
                  </DetailField>
                </dl>

                <div className="rounded-lg border border-border bg-muted/30 px-3.5 py-3">
                  <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                    Description
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed whitespace-pre-line text-foreground text-pretty">
                    {complaint.description}
                  </p>
                </div>

                {complaint.resolution && (
                  <div
                    className={cn(
                      'rounded-lg border px-3.5 py-3',
                      complaint.status === 'REJECTED'
                        ? 'border-destructive/25 bg-destructive/5'
                        : 'border-success/25 bg-success/10',
                    )}
                  >
                    <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                      {complaint.status === 'REJECTED' ? 'Reason for rejection' : 'Resolution'}
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-foreground text-pretty">
                      {complaint.resolution}
                    </p>
                  </div>
                )}
              </SectionPanel>

              <SectionPanel
                title="Investigation history"
                description="Every public and internal event on this complaint, in order."
                bodyClassName="space-y-1"
              >
                {history.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No history recorded yet.</p>
                ) : (
                  <ActivityTimeline
                    items={history.map((event) => ({
                      id: event.id,
                      title: event.title,
                      description: event.description ?? undefined,
                      timestamp: event.createdAt,
                      actor: `${event.actorName}${event.internal ? ' · Internal' : ''}`,
                      icon: EVENT_ICONS[event.kind],
                      tone: EVENT_TONES[event.kind],
                    }))}
                  />
                )}
              </SectionPanel>

              <SectionPanel
                title="Internal notes"
                description={COMPLAINT_INTERNAL_NOTICE}
                action={
                  <StatusBadge
                    label={`${internalNotes.length} note${internalNotes.length === 1 ? '' : 's'}`}
                    tone="neutral"
                    withDot={false}
                  />
                }
                bodyClassName="space-y-4"
              >
                {internalNotes.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No internal notes recorded. Notes added here stay hidden from the beneficiary.
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {internalNotes.map((note) => (
                      <li key={note.id} className="rounded-lg border border-border bg-muted/30 px-3.5 py-2.5">
                        <p className="text-sm leading-relaxed whitespace-pre-line text-foreground text-pretty">
                          {note.body}
                        </p>
                        <p className="mt-1.5 text-[11px] text-muted-foreground">
                          {note.authorName} · {formatDateTime(note.createdAt)} ·{' '}
                          {formatRelativeTime(note.createdAt)}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}

                {canManage && complaint.status !== 'CLOSED' ? (
                  <form onSubmit={handleAddNote} className="space-y-2">
                    <Label htmlFor="complaint-note" className="text-xs">
                      Add an internal note
                    </Label>
                    <Textarea
                      id="complaint-note"
                      value={noteBody}
                      onChange={(event) => setNoteBody(event.target.value)}
                      maxLength={COMPLAINT_NOTE_MAX}
                      rows={3}
                      placeholder="Record findings, calls made or next steps. Beneficiaries never see internal notes."
                      disabled={busy !== null}
                    />
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-muted-foreground tabular-nums">
                        {noteBody.trim().length}/{COMPLAINT_NOTE_MAX}
                      </span>
                      <Button type="submit" size="sm" disabled={busy !== null}>
                        <StickyNote aria-hidden="true" />
                        {busy === 'note' ? 'Saving…' : 'Save internal note'}
                      </Button>
                    </div>
                  </form>
                ) : (
                  complaint.status === 'CLOSED' && (
                    <p className="text-xs text-muted-foreground">
                      Closed complaints cannot receive new internal notes.
                    </p>
                  )
                )}
              </SectionPanel>

              <SectionPanel
                title="Evidence attachments"
                description="Household evidence is shared with the beneficiary; investigation evidence stays internal. Files record metadata only during this demonstration."
                bodyClassName="space-y-4"
              >
                {attachments.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No evidence attachments recorded.</p>
                ) : (
                  <ul className="divide-y divide-border">
                    {attachments.map((attachment) => (
                      <li key={attachment.id} className="flex flex-wrap items-start justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                        <div className="flex min-w-0 items-start gap-2.5">
                          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                            <Paperclip className="size-3.5" aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm leading-snug font-medium text-foreground">
                              {attachment.label}
                            </p>
                            <p className="mt-0.5 text-[11px] break-all text-muted-foreground">
                              {attachment.fileName} · {attachment.fileType} · {attachment.sizeKb} KB
                            </p>
                            <p className="mt-0.5 text-[11px] text-muted-foreground">
                              {attachment.uploadedByName} · {formatDateTime(attachment.uploadedAt)}
                            </p>
                          </div>
                        </div>
                        <StatusBadge
                          label={attachment.source === 'ADMIN' ? 'Investigation · internal' : 'Household evidence'}
                          tone={attachment.source === 'ADMIN' ? 'neutral' : 'info'}
                          withDot={false}
                          className="shrink-0"
                        />
                      </li>
                    ))}
                  </ul>
                )}

                {canManage && complaint.status !== 'CLOSED' && (
                  <form onSubmit={handleAddEvidence} className="space-y-3 rounded-lg border border-dashed border-border p-3.5">
                    <p className="text-xs font-medium text-foreground">Attach evidence metadata</p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="evidence-label" className="text-xs">
                          Label
                        </Label>
                        <Input
                          id="evidence-label"
                          value={evidenceLabel}
                          onChange={(event) => setEvidenceLabel(event.target.value)}
                          maxLength={80}
                          placeholder="e.g. Distribution register extract"
                          disabled={busy !== null}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="evidence-file" className="text-xs">
                          File name
                        </Label>
                        <Input
                          id="evidence-file"
                          value={evidenceFileName}
                          onChange={(event) => setEvidenceFileName(event.target.value)}
                          maxLength={140}
                          placeholder="e.g. register-extract.pdf"
                          disabled={busy !== null}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="evidence-type" className="text-xs">
                          File type
                        </Label>
                        <FormSelect
                          id="evidence-type"
                          value={evidenceType}
                          onValueChange={setEvidenceType}
                          options={EVIDENCE_TYPES}
                          disabled={busy !== null}
                          ariaLabel="Evidence file type"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="evidence-size" className="text-xs">
                          Size (KB)
                        </Label>
                        <Input
                          id="evidence-size"
                          type="number"
                          min={1}
                          value={evidenceSize}
                          onChange={(event) => setEvidenceSize(event.target.value)}
                          placeholder="e.g. 256"
                          disabled={busy !== null}
                        />
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <Button type="submit" size="sm" variant="outline" disabled={busy !== null}>
                        <Plus aria-hidden="true" />
                        {busy === 'evidence' ? 'Attaching…' : 'Attach evidence'}
                      </Button>
                    </div>
                  </form>
                )}
              </SectionPanel>
            </div>

            <div className="space-y-4">
              <SectionPanel
                title="Investigator"
                description="The administrator responsible for reviewing this complaint."
                bodyClassName="space-y-3"
              >
                {data.assignee ? (
                  <div className="rounded-lg bg-muted/40 px-3.5 py-3">
                    <p className="text-sm font-medium text-foreground">{data.assignee.name}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {data.assignee.designation} · {data.assignee.organization}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {data.assignee.email} · {data.assignee.phone}
                    </p>
                  </div>
                ) : (
                  <div className="rounded-lg border border-dashed border-border px-3.5 py-3 text-xs text-muted-foreground">
                    No investigator is assigned yet.
                  </div>
                )}

                {canManage && isOpen ? (
                  <div className="space-y-2">
                    <Label htmlFor="assignee-select" className="text-xs">
                      {complaint.assignedTo ? 'Reassign investigator' : 'Assign investigator'}
                    </Label>
                    <FormSelect
                      id="assignee-select"
                      value={assigneeChoice}
                      onValueChange={setAssigneeChoice}
                      options={assigneeOptions}
                      placeholder="Select an administrator…"
                      disabled={busy !== null}
                      ariaLabel="Select investigator"
                    />
                    <Button
                      type="button"
                      size="sm"
                      className="w-full"
                      onClick={handleAssign}
                      disabled={busy !== null || !assigneeChoice || assigneeChoice === complaint.assignedTo}
                    >
                      <UserPlus aria-hidden="true" />
                      {busy === 'assign' ? 'Assigning…' : complaint.assignedTo ? 'Reassign' : 'Assign investigator'}
                    </Button>
                  </div>
                ) : !isOpen && canManage ? (
                  <p className="text-xs text-muted-foreground">
                    Reopen the complaint before assigning a new investigator.
                  </p>
                ) : null}
              </SectionPanel>

              <SectionPanel
                title="Priority"
                description="Priority drives how quickly the grievance desk should respond."
                bodyClassName="space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <ComplaintPriorityBadge priority={complaint.priority} />
                  <span className="text-[11px] text-muted-foreground">
                    {complaint.status === 'CLOSED' ? 'Closed' : 'Open'}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {COMPLAINT_PRIORITY_HINTS[complaint.priority]}
                </p>
                {canManage && complaint.status !== 'CLOSED' && (
                  <div className="space-y-2">
                    <FormSelect
                      value={priorityChoice}
                      onValueChange={setPriorityChoice}
                      options={priorityOptions.filter((option) => option.value !== complaint.priority)}
                      placeholder="Select a new priority…"
                      disabled={busy !== null}
                      ariaLabel="Select complaint priority"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="w-full"
                      onClick={handlePriority}
                      disabled={busy !== null || !priorityChoice}
                    >
                      <Flag aria-hidden="true" />
                      {busy === 'priority' ? 'Updating…' : 'Update priority'}
                    </Button>
                  </div>
                )}
              </SectionPanel>

              <SectionPanel
                title="Household & campaign"
                description="The household that filed the complaint and the linked relief campaign."
                bodyClassName="space-y-3"
              >
                {data.beneficiary ? (
                  <div>
                    <p className="text-[11px] text-muted-foreground">Household</p>
                    <Link
                      href={`/beneficiaries/${data.beneficiary.id}`}
                      className="mt-0.5 inline-flex text-sm font-medium text-foreground hover:text-primary hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                    >
                      {data.beneficiary.fullName}
                    </Link>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      <span className="font-mono">{data.beneficiary.code}</span> · NID{' '}
                      {maskNid(data.beneficiary.nid)} · {data.beneficiary.phone}
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">No household linked.</p>
                )}
                {data.campaign ? (
                  <div>
                    <p className="text-[11px] text-muted-foreground">Campaign</p>
                    <Link
                      href={`/campaigns/${data.campaign.id}`}
                      className="mt-0.5 inline-flex text-sm font-medium text-foreground hover:text-primary hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                    >
                      {data.campaign.title}
                    </Link>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      <span className="font-mono">{data.campaign.code}</span>
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">No campaign linked to this complaint.</p>
                )}
              </SectionPanel>

              <SectionPanel
                title="Related records"
                description="Distribution records and fraud alerts linked to this household."
                bodyClassName="space-y-3"
              >
                <div>
                  <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                    Distributions
                  </p>
                  {data.relatedDistributions.length === 0 ? (
                    <p className="mt-1 text-xs text-muted-foreground">No distribution records linked.</p>
                  ) : (
                    <ul className="mt-1.5 space-y-1.5">
                      {data.relatedDistributions.map((distribution) => (
                        <li key={distribution.id}>
                          <Link
                            href={`/distribution/${distribution.id}`}
                            className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 transition-colors hover:border-primary/30 hover:bg-muted/30 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                          >
                            <span className="min-w-0">
                              <span className="block font-mono text-[11px] text-foreground">
                                {distribution.code}
                              </span>
                              <span className="block truncate text-[11px] text-muted-foreground">
                                {distribution.packageName} · {formatDate(distribution.distributionDate)}
                              </span>
                            </span>
                            <StatusBadge
                              label={DISTRIBUTION_STATUS_META[distribution.status].label}
                              tone={DISTRIBUTION_STATUS_META[distribution.status].tone}
                              withDot={false}
                              className="shrink-0"
                            />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div>
                  <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                    Fraud alerts
                  </p>
                  {data.relatedAlerts.length === 0 ? (
                    <p className="mt-1 text-xs text-muted-foreground">No fraud alerts linked to this household.</p>
                  ) : (
                    <ul className="mt-1.5 space-y-1.5">
                      {data.relatedAlerts.map((alert) => (
                        <li key={alert.id}>
                          <Link
                            href="/fraud-monitoring/alerts"
                            className="block rounded-lg border border-border px-3 py-2 transition-colors hover:border-primary/30 hover:bg-muted/30 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                          >
                            <span className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[11px] text-foreground">{alert.code}</span>
                              <SeverityBadge severity={alert.severity} />
                            </span>
                            <span className="mt-1 line-clamp-2 block text-[11px] leading-snug text-muted-foreground">
                              {alert.summary}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </SectionPanel>

              <aside className="flex items-start gap-2.5 rounded-xl border border-border bg-muted/30 p-3.5 text-[11px] leading-relaxed text-muted-foreground">
                <ShieldAlert className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <p>
                  Status changes, assignment, priority and resolutions generate a simulated notification for the
                  beneficiary. Internal notes never appear in the portal.
                </p>
              </aside>
            </div>
          </div>

          <FormDialog
            open={statusOpen}
            onOpenChange={(open) => {
              setStatusOpen(open)
              if (!open) {
                setTargetStatus('')
                setStatusNote('')
                setStatusResolution('')
              }
            }}
            title={`Update status — ${complaint.code}`}
            description={`Current status: ${COMPLAINT_STATUS_META[complaint.status].label}. Choose the next step and record a short note for the beneficiary.`}
            onSubmit={handleStatusSubmit}
            submitLabel="Save status update"
            submittingLabel="Updating…"
            submitting={busy === 'status'}
            submitDisabled={!targetStatus || (selectedStatus === 'INVESTIGATING' && !complaint.assignedTo)}
            size="md"
          >
            <div className="space-y-2">
              <Label htmlFor="status-target" className="text-xs">
                Next status
              </Label>
              <FormSelect
                id="status-target"
                value={targetStatus}
                onValueChange={(value) => {
                  setTargetStatus(value)
                  if (value !== 'RESOLVED' && value !== 'REJECTED') setStatusResolution('')
                }}
                options={statusOptions}
                placeholder="Select the next status…"
                ariaLabel="Select next status"
              />
              {selectedStatus === 'INVESTIGATING' && !complaint.assignedTo && (
                <p className="text-[11px] text-destructive">
                  Assign an investigator before starting the investigation.
                </p>
              )}
            </div>

            {(selectedStatus === 'RESOLVED' || selectedStatus === 'REJECTED') && (
              <div className="space-y-2">
                <Label htmlFor="status-resolution" className="text-xs">
                  {selectedStatus === 'RESOLVED' ? 'Resolution' : 'Reason for rejection'}
                </Label>
                <Textarea
                  id="status-resolution"
                  value={statusResolution}
                  onChange={(event) => setStatusResolution(event.target.value)}
                  maxLength={COMPLAINT_RESOLUTION_MAX}
                  rows={4}
                  placeholder={
                    selectedStatus === 'RESOLVED'
                      ? 'Explain what was found and how the grievance was resolved. The beneficiary sees this text.'
                      : 'Explain why the complaint is being rejected. The beneficiary sees this text.'
                  }
                />
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  {statusResolution.trim().length}/{COMPLAINT_RESOLUTION_MAX} · minimum 10 characters
                </p>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="status-note" className="text-xs">
                Public progress note (optional)
              </Label>
              <Textarea
                id="status-note"
                value={statusNote}
                onChange={(event) => setStatusNote(event.target.value)}
                maxLength={COMPLAINT_NOTE_MAX}
                rows={3}
                placeholder="Shared with the beneficiary in the complaint progress timeline."
              />
              <p className="text-[11px] text-muted-foreground">
                Internal findings belong in internal notes, which stay hidden from the beneficiary.
              </p>
            </div>
          </FormDialog>
        </>
      ) : null}
    </div>
  )
}
