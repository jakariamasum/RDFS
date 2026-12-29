'use client'

import { CircleCheck, Loader2, ShieldAlert, ShieldCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'

import { StatusBadge } from '@/components/shared/status-badge'
import { Textarea } from '@/components/ui/textarea'
import {
  APPLICATION_STATUS_META,
  BENEFICIARY_STATUS_META,
  DUPLICATE_OVERALL_REVIEW_META,
  DUPLICATE_REVIEW_STATUS_META,
} from '@/lib/constants/labels'
import { getErrorMessage } from '@/lib/services'
import type { DuplicateCandidate, DuplicateReviewStatus, DuplicateSummary, RiskLevel } from '@/lib/types'
import { cn } from '@/lib/utils'

function riskTone(risk: RiskLevel | 'NONE'): 'danger' | 'warning' | 'info' | 'neutral' {
  if (risk === 'HIGH') return 'danger'
  if (risk === 'MEDIUM') return 'warning'
  if (risk === 'LOW') return 'info'
  return 'neutral'
}

function riskLabel(risk: RiskLevel | 'NONE'): string {
  if (risk === 'HIGH') return 'High risk'
  if (risk === 'MEDIUM') return 'Medium risk'
  if (risk === 'LOW') return 'Low risk'
  return 'No matches'
}

interface DuplicateSummaryPanelProps {
  summary: DuplicateSummary
  canReview?: boolean
  onReview?: (
    matchKey: string,
    decision: DuplicateReviewStatus,
    notes: string,
  ) => Promise<void> | void
  className?: string
}

export function DuplicateSummaryPanel({
  summary,
  canReview = false,
  onReview,
  className,
}: DuplicateSummaryPanelProps) {
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [pending, setPending] = useState<{ key: string; decision: DuplicateReviewStatus } | null>(
    null,
  )

  useEffect(() => {
    setNotes({})
    setPending(null)
  }, [summary.matches.length])

  const reviewMeta = DUPLICATE_OVERALL_REVIEW_META[summary.reviewStatus]

  async function handleDecision(candidate: DuplicateCandidate, decision: DuplicateReviewStatus) {
    if (!onReview) return
    const note = (notes[candidate.key] ?? '').trim()
    if (decision === 'CONFIRMED_DUPLICATE' && note.length < 4) {
      toast.error('Add a short review note', {
        description: 'Explain why this potential match is confirmed before recording the decision.',
      })
      return
    }
    setPending({ key: candidate.key, decision })
    try {
      await onReview(candidate.key, decision, note)
      setNotes((current) => ({ ...current, [candidate.key]: '' }))
    } catch (error) {
      toast.error('Could not record the duplicate review', { description: getErrorMessage(error) })
    } finally {
      setPending(null)
    }
  }

  return (
    <div className={cn('space-y-4', className)}>
      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-warning/20 text-warning-foreground dark:text-warning">
              <ShieldAlert className="size-4.5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-foreground">Duplicate detection</h2>
              <p className="mt-0.5 max-w-2xl text-xs leading-relaxed text-muted-foreground text-pretty">
                Simulated checks against the household registry and other applications. Matches are
                advisory signals only.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {summary.totalMatches > 0 && (
              <StatusBadge
                label={`${riskLabel(summary.overallRisk)} · ${summary.totalMatches} match${summary.totalMatches === 1 ? '' : 'es'}`}
                tone={riskTone(summary.overallRisk)}
              />
            )}
            <StatusBadge label={reviewMeta.label} tone={reviewMeta.tone} withDot={false} />
          </div>
        </div>

        <div className="border-t border-border bg-info/5 px-4 py-3 sm:px-5">
          <p className="flex items-start gap-2 text-xs leading-relaxed text-info">
            <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>
              <span className="font-semibold">Never rejected automatically.</span> A possible match
              never changes an application&apos;s status on its own. An authorised reviewer must
              clear or confirm every match, and any ineligible or rejected decision needs a written
              reason.
            </span>
          </p>
        </div>

        {summary.totalMatches > 0 && (
          <dl className="grid grid-cols-2 gap-3 border-t border-border px-4 py-3 text-xs sm:grid-cols-5 sm:px-5">
            <div>
              <dt className="text-muted-foreground">Potential matches</dt>
              <dd className="mt-0.5 font-semibold text-foreground tabular-nums">{summary.totalMatches}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">High risk</dt>
              <dd className="mt-0.5 font-semibold text-foreground tabular-nums">{summary.highRiskCount}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Medium risk</dt>
              <dd className="mt-0.5 font-semibold text-foreground tabular-nums">{summary.mediumRiskCount}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Pending review</dt>
              <dd className="mt-0.5 font-semibold text-foreground tabular-nums">{summary.pendingReviews}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Confirmed / cleared</dt>
              <dd className="mt-0.5 font-semibold text-foreground tabular-nums">
                {summary.confirmedDuplicates} / {summary.clearedMatches}
              </dd>
            </div>
          </dl>
        )}
      </section>

      {summary.totalMatches === 0 ? (
        <section className="flex flex-col items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-10 text-center">
          <span className="flex size-11 items-center justify-center rounded-full bg-success/10 text-success">
            <ShieldCheck className="size-5" aria-hidden="true" />
          </span>
          <p className="text-sm font-medium text-foreground">No potential duplicates detected</p>
          <p className="max-w-lg text-xs leading-relaxed text-muted-foreground">
            Checked exact NID, exact birth registration number, matching mobile number, similar full
            name, similar household record and existing applications in the same campaign.
          </p>
        </section>
      ) : (
        <ul className="space-y-3">
          {summary.matches.map((candidate, index) => {
            const meta = DUPLICATE_REVIEW_STATUS_META[candidate.reviewStatus]
            const noteId = `duplicate-review-note-${index}`
            const busy = pending?.key === candidate.key
            const matchedBeneficiaryStatus = candidate.matchedBeneficiaryStatus
              ? BENEFICIARY_STATUS_META[candidate.matchedBeneficiaryStatus]
              : null
            const matchedApplicationStatus = candidate.matchedApplicationStatus
              ? APPLICATION_STATUS_META[candidate.matchedApplicationStatus]
              : null
            return (
              <li
                key={candidate.key}
                className="overflow-hidden rounded-xl border border-border bg-card"
              >
                <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-foreground">
                        {candidate.matchedBeneficiaryName ?? 'Matched application'}
                      </p>
                      {candidate.matchedBeneficiaryCode && (
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {candidate.matchedBeneficiaryCode}
                        </span>
                      )}
                      {matchedBeneficiaryStatus && (
                        <StatusBadge
                          label={matchedBeneficiaryStatus.label}
                          tone={matchedBeneficiaryStatus.tone}
                          withDot={false}
                        />
                      )}
                    </div>
                    {candidate.matchedApplicationCode && (
                      <p className="text-xs text-muted-foreground">
                        Existing application{' '}
                        <span className="font-mono text-foreground">{candidate.matchedApplicationCode}</span>
                        {matchedApplicationStatus
                          ? ` · ${matchedApplicationStatus.label}`
                          : ''}
                        {candidate.matchedCampaignTitle ? ` · ${candidate.matchedCampaignTitle}` : ''}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <StatusBadge
                        label={`${riskLabel(candidate.riskLevel)} · ${candidate.confidence}% confidence`}
                        tone={riskTone(candidate.riskLevel)}
                      />
                    </div>
                  </div>
                  <div className="shrink-0">
                    <StatusBadge label={meta.label} tone={meta.tone} />
                  </div>
                </div>

                <div className="space-y-3 p-4">
                  <div>
                    <p className="text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                      Matching reasons
                    </p>
                    <ul className="mt-2 space-y-2">
                      {candidate.reasons.map((reason) => (
                        <li
                          key={reason.type}
                          className="flex flex-col gap-1 rounded-lg border border-border bg-muted/30 px-3 py-2 sm:flex-row sm:items-start sm:justify-between"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <p className="text-xs font-medium text-foreground">{reason.label}</p>
                            <p className="text-xs leading-relaxed text-muted-foreground">{reason.detail}</p>
                          </div>
                          <span className="shrink-0">
                            <StatusBadge
                              label={`${riskLabel(reason.risk)} · ${reason.confidence}%`}
                              tone={riskTone(reason.risk)}
                              withDot={false}
                            />
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {candidate.review && (
                    <div className="rounded-lg border border-border bg-muted/40 px-3 py-2.5 text-xs leading-relaxed">
                      <p className="font-medium text-foreground">
                        Reviewed by {candidate.review.reviewerName ?? 'an authorised reviewer'}
                      </p>
                      {candidate.review.notes && (
                        <p className="mt-1 text-muted-foreground">{candidate.review.notes}</p>
                      )}
                    </div>
                  )}

                  {canReview && onReview ? (
                    <div className="space-y-2.5 border-t border-border pt-3">
                      <div className="space-y-1.5">
                        <label
                          htmlFor={noteId}
                          className="text-xs font-medium text-foreground"
                        >
                          Review note
                        </label>
                        <Textarea
                          id={noteId}
                          rows={2}
                          value={notes[candidate.key] ?? ''}
                          onChange={(event) =>
                            setNotes((current) => ({
                              ...current,
                              [candidate.key]: event.target.value,
                            }))
                          }
                          placeholder="e.g. Field officer confirmed the same household head. (Required to confirm a duplicate.)"
                          disabled={busy}
                        />
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => void handleDecision(candidate, 'CLEARED')}
                          disabled={busy}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50"
                        >
                          {pending?.key === candidate.key && pending.decision === 'CLEARED' ? (
                            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <CircleCheck className="size-3.5 text-success" aria-hidden="true" />
                          )}
                          Clear — not a duplicate
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDecision(candidate, 'CONFIRMED_DUPLICATE')}
                          disabled={busy}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-destructive/30 bg-destructive/5 px-3 text-xs font-medium text-destructive transition-colors hover:bg-destructive/10 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50"
                        >
                          {pending?.key === candidate.key &&
                          pending.decision === 'CONFIRMED_DUPLICATE' ? (
                            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <ShieldAlert className="size-3.5" aria-hidden="true" />
                          )}
                          Confirm duplicate
                        </button>
                      </div>
                    </div>
                  ) : (
                    candidate.reviewStatus === 'PENDING_REVIEW' && (
                      <p className="border-t border-border pt-3 text-xs text-muted-foreground">
                        Awaiting manual review by an authorised reviewer. The application status is not
                        changed automatically.
                      </p>
                    )
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
