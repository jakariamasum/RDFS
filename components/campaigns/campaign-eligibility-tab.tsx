'use client'

import Link from 'next/link'
import { Pencil, Scale } from 'lucide-react'
import { useState } from 'react'

import { useAuth } from '@/components/auth/auth-provider'
import { CampaignEligibilityDialog } from '@/components/campaigns/campaign-eligibility-dialog'
import { EmptyState } from '@/components/shared/empty-state'
import { SectionPanel } from '@/components/shared/section-panel'
import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { isCampaignClosed } from '@/lib/constants/campaigns'
import { APPLICATION_STATUS_META, ELIGIBILITY_STATUS_META } from '@/lib/constants/labels'
import { hasPermission } from '@/lib/constants/permissions'
import type { CampaignDetailData } from '@/lib/types'
import { formatBdt } from '@/lib/utils/format'

export function CampaignEligibilityTab({ data }: { data: CampaignDetailData }) {
  const { user } = useAuth()
  const [dialogOpen, setDialogOpen] = useState(false)
  const closed = isCampaignClosed(data.campaign.status)
  const canManage = Boolean(user && hasPermission(user.role, 'campaigns.manage')) && !closed
  const rules = data.campaign.eligibilityRules
  const summary = data.eligibilitySummary

  return (
    <>
      <div className="space-y-4">
        <SectionPanel
          title="Eligibility rules"
          description="Criteria evaluated against every household linked to this campaign."
          action={
            canManage ? (
              <Button variant="outline" size="sm" onClick={() => setDialogOpen(true)}>
                <Pencil aria-hidden="true" />
                Edit rules
              </Button>
            ) : closed ? (
              <span className="text-xs text-muted-foreground">Locked for closed campaign</span>
            ) : undefined
          }
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-lg border border-border bg-muted/30 px-3.5 py-3">
              <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                Monthly income ceiling
              </p>
              <p className="mt-1 text-sm font-semibold text-foreground tabular-nums">
                {formatBdt(rules.maxMonthlyIncomeBdt)} / month
              </p>
            </div>
            <div className="rounded-lg border border-border bg-muted/30 px-3.5 py-3">
              <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                Household size range
              </p>
              <p className="mt-1 text-sm font-semibold text-foreground tabular-nums">
                {rules.minHouseholdSize}–{rules.maxHouseholdSize} members
              </p>
            </div>
            <div className="rounded-lg border border-border bg-muted/30 px-3.5 py-3">
              <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                Household verification
              </p>
              <div className="mt-1.5">
                <StatusBadge
                  label={rules.requireVerifiedHousehold ? 'Required' : 'Not required'}
                  tone={rules.requireVerifiedHousehold ? 'success' : 'neutral'}
                />
              </div>
            </div>
            <div className="rounded-lg border border-border bg-muted/30 px-3.5 py-3">
              <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                Approved application
              </p>
              <div className="mt-1.5">
                <StatusBadge
                  label={rules.requireApprovedApplication ? 'Required' : 'Not required'}
                  tone={rules.requireApprovedApplication ? 'success' : 'neutral'}
                />
              </div>
            </div>
            <div className="rounded-lg border border-border bg-muted/30 px-3.5 py-3">
              <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                High-severity fraud alerts
              </p>
              <div className="mt-1.5">
                <StatusBadge
                  label={rules.excludeOpenFraudAlerts ? 'Excluded' : 'Do not block'}
                  tone={rules.excludeOpenFraudAlerts ? 'danger' : 'neutral'}
                  withDot={false}
                />
              </div>
            </div>
            <div className="rounded-lg border border-border bg-muted/30 px-3.5 py-3">
              <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                Affected-area residence
              </p>
              <div className="mt-1.5">
                <StatusBadge
                  label={rules.requireAffectedArea ? 'Required' : 'Not required'}
                  tone={rules.requireAffectedArea ? 'success' : 'neutral'}
                />
              </div>
            </div>
            <div className="rounded-lg border border-border bg-muted/30 px-3.5 py-3">
              <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                Verified application
              </p>
              <div className="mt-1.5">
                <StatusBadge
                  label={rules.requireVerifiedApplication ? 'Required' : 'Not required'}
                  tone={rules.requireVerifiedApplication ? 'success' : 'neutral'}
                />
              </div>
            </div>
            <div className="rounded-lg border border-border bg-muted/30 px-3.5 py-3">
              <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                Required documents
              </p>
              <div className="mt-1.5">
                <StatusBadge
                  label={rules.requireRequiredDocuments ? 'ID & photo required' : 'Not enforced'}
                  tone={rules.requireRequiredDocuments ? 'success' : 'neutral'}
                  withDot={false}
                />
              </div>
            </div>
            <div className="rounded-lg border border-border bg-muted/30 px-3.5 py-3">
              <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                Distribution restriction
              </p>
              <div className="mt-1.5">
                <StatusBadge
                  label={rules.requireNoConfirmedDuplicate ? 'No confirmed duplicates' : 'Not enforced'}
                  tone={rules.requireNoConfirmedDuplicate ? 'warning' : 'neutral'}
                  withDot={false}
                />
              </div>
            </div>
          </div>
        </SectionPanel>

        <SectionPanel
          title="Eligibility evaluation"
          description="Current evaluation of households linked to this campaign using the rules above."
          bodyClassName="px-0 pb-0 pt-4"
        >
          <div className="flex flex-wrap items-center gap-2 px-5 pb-4">
            <StatusBadge
              label={`Total: ${summary.total}`}
              tone="neutral"
              withDot={false}
            />
            <StatusBadge
              label={`Eligible: ${summary.eligible}`}
              tone={ELIGIBILITY_STATUS_META.ELIGIBLE.tone}
              withDot={false}
            />
            <StatusBadge
              label={`Pending: ${summary.pending}`}
              tone={ELIGIBILITY_STATUS_META.PENDING.tone}
              withDot={false}
            />
            <StatusBadge
              label={`Not eligible: ${summary.notEligible}`}
              tone={ELIGIBILITY_STATUS_META.NOT_ELIGIBLE.tone}
              withDot={false}
            />
          </div>

          {data.beneficiaries.length === 0 ? (
            <EmptyState
              icon={Scale}
              title="No households to evaluate"
              description="Once households are linked to this campaign, their eligibility against these rules will appear here."
              compact
            />
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-[190px] pl-5">Household</TableHead>
                    <TableHead>Monthly income</TableHead>
                    <TableHead>Household size</TableHead>
                    <TableHead>Application</TableHead>
                    <TableHead className="min-w-[220px] pr-5">Eligibility</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.beneficiaries.map((row) => {
                    const beneficiary = row.beneficiary
                    const meta = ELIGIBILITY_STATUS_META[row.eligibilityStatus]
                    const applicationMeta = row.applicationStatus
                      ? APPLICATION_STATUS_META[row.applicationStatus]
                      : null
                    const incomeExceeds = beneficiary.monthlyIncomeBdt > rules.maxMonthlyIncomeBdt
                    const sizeOutside =
                      beneficiary.householdSize < rules.minHouseholdSize ||
                      beneficiary.householdSize > rules.maxHouseholdSize
                    return (
                      <TableRow key={beneficiary.id}>
                        <TableCell className="align-top whitespace-normal pl-5">
                          <Link
                            href={`/beneficiaries?q=${encodeURIComponent(beneficiary.code)}`}
                            className="text-sm font-medium text-foreground transition-colors hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                          >
                            {beneficiary.fullName}
                          </Link>
                          <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                            {beneficiary.code}
                          </p>
                        </TableCell>
                        <TableCell className="align-top text-sm whitespace-nowrap tabular-nums">
                          <span className={incomeExceeds ? 'font-medium text-destructive' : 'text-foreground'}>
                            {formatBdt(beneficiary.monthlyIncomeBdt)}
                          </span>
                        </TableCell>
                        <TableCell className="align-top text-sm whitespace-nowrap tabular-nums">
                          <span className={sizeOutside ? 'font-medium text-destructive' : 'text-foreground'}>
                            {beneficiary.householdSize} members
                          </span>
                        </TableCell>
                        <TableCell className="align-top whitespace-normal">
                          {applicationMeta ? (
                            <StatusBadge label={applicationMeta.label} tone={applicationMeta.tone} />
                          ) : (
                            <span className="text-xs text-muted-foreground">No application</span>
                          )}
                        </TableCell>
                        <TableCell className="align-top whitespace-normal pr-5">
                          <StatusBadge label={meta.label} tone={meta.tone} />
                          <p className="mt-1 max-w-[280px] text-[11px] leading-relaxed text-muted-foreground">
                            {row.eligibilitySummary}
                          </p>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </SectionPanel>
      </div>

      {canManage && (
        <CampaignEligibilityDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          campaign={data.campaign}
        />
      )}
    </>
  )
}
