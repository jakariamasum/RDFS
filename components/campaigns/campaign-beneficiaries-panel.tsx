'use client'

import Link from 'next/link'
import { Users } from 'lucide-react'

import { EmptyState } from '@/components/shared/empty-state'
import { SectionPanel, SectionPanelLink } from '@/components/shared/section-panel'
import { StatusBadge } from '@/components/shared/status-badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  APPLICATION_STATUS_META,
  BENEFICIARY_STATUS_META,
  ELIGIBILITY_STATUS_META,
} from '@/lib/constants/labels'
import { formatLocationShort } from '@/lib/constants/locations'
import type { CampaignDetailData } from '@/lib/types'
import { formatBdt, formatNumber } from '@/lib/utils/format'

interface CampaignBeneficiariesPanelProps {
  data: CampaignDetailData
  showPageLink?: boolean
}

export function CampaignBeneficiariesPanel({
  data,
  showPageLink = false,
}: CampaignBeneficiariesPanelProps) {
  const rows = data.beneficiaries

  return (
    <SectionPanel
      title="Campaign beneficiaries"
      description={`${rows.length} household${rows.length === 1 ? '' : 's'} linked to ${data.campaign.code} — ${data.eligibilitySummary.eligible} eligible, ${data.eligibilitySummary.pending} pending, ${data.eligibilitySummary.notEligible} not eligible.`}
      action={
        showPageLink ? (
          <SectionPanelLink href={`/campaigns/${data.campaign.id}/beneficiaries`}>
            Open beneficiaries page
          </SectionPanelLink>
        ) : undefined
      }
      bodyClassName="px-0 pb-0 pt-2"
    >
      {rows.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No households linked yet"
          description="Households registered for this campaign will appear here with their verification, application and eligibility status."
          compact
        />
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-[200px] pl-5">Household</TableHead>
                <TableHead className="min-w-[170px]">Location</TableHead>
                <TableHead className="min-w-[130px]">Household</TableHead>
                <TableHead>Verification</TableHead>
                <TableHead className="min-w-[140px]">Application</TableHead>
                <TableHead className="min-w-[200px]">Eligibility</TableHead>
                <TableHead className="pr-5 text-right">Packages</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const beneficiary = row.beneficiary
                const verificationMeta = BENEFICIARY_STATUS_META[beneficiary.status]
                const eligibilityMeta = ELIGIBILITY_STATUS_META[row.eligibilityStatus]
                const applicationMeta = row.applicationStatus
                  ? APPLICATION_STATUS_META[row.applicationStatus]
                  : null
                return (
                  <TableRow key={beneficiary.id}>
                    <TableCell className="align-top whitespace-normal">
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
                    <TableCell className="align-top whitespace-normal">
                      <p className="text-sm text-foreground">
                        {formatLocationShort(beneficiary.location)}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {beneficiary.location.union} · Ward {beneficiary.location.ward}
                      </p>
                    </TableCell>
                    <TableCell className="align-top whitespace-normal">
                      <p className="text-sm text-foreground tabular-nums">
                        {beneficiary.householdSize} members
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                        {formatBdt(beneficiary.monthlyIncomeBdt)} / month
                      </p>
                    </TableCell>
                    <TableCell className="align-top">
                      <StatusBadge label={verificationMeta.label} tone={verificationMeta.tone} />
                    </TableCell>
                    <TableCell className="align-top whitespace-normal">
                      {row.applicationCode && applicationMeta ? (
                        <>
                          <p className="font-mono text-[11px] text-muted-foreground">
                            {row.applicationCode}
                          </p>
                          <div className="mt-1">
                            <StatusBadge
                              label={applicationMeta.label}
                              tone={applicationMeta.tone}
                            />
                          </div>
                        </>
                      ) : (
                        <span className="text-xs text-muted-foreground">No application</span>
                      )}
                    </TableCell>
                    <TableCell className="align-top whitespace-normal">
                      <StatusBadge label={eligibilityMeta.label} tone={eligibilityMeta.tone} />
                      <p className="mt-1 max-w-[240px] text-[11px] leading-relaxed text-muted-foreground">
                        {row.eligibilitySummary}
                      </p>
                    </TableCell>
                    <TableCell className="align-top pr-5 text-right text-sm text-foreground tabular-nums">
                      {formatNumber(row.deliveredPackages)}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </SectionPanel>
  )
}
