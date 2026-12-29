'use client'

import { FileText } from 'lucide-react'

import { EmptyState } from '@/components/shared/empty-state'
import { SectionPanel } from '@/components/shared/section-panel'
import { StatusBadge } from '@/components/shared/status-badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { APPLICATION_STATUS_META } from '@/lib/constants/labels'
import { APPLICATION_STATUSES, type ApplicationStatus, type CampaignDetailData } from '@/lib/types'
import { formatDate } from '@/lib/utils/format'

export function CampaignApplicationsTab({ data }: { data: CampaignDetailData }) {
  const rows = data.applications
  const counts = APPLICATION_STATUSES.map((status) => ({
    status,
    count: rows.filter((row) => row.status === status).length,
  })).filter((entry) => entry.count > 0 || entry.status === 'ELIGIBLE')

  return (
    <SectionPanel
      title="Applications"
      description="Relief applications submitted for households in this campaign."
      bodyClassName="px-0 pb-0 pt-4"
    >
      <div className="flex flex-wrap items-center gap-2 px-5 pb-4">
        {counts.map(({ status, count }) => {
          const meta = APPLICATION_STATUS_META[status as ApplicationStatus]
          return (
            <StatusBadge
              key={status}
              label={`${meta.label}: ${count}`}
              tone={meta.tone}
              withDot={false}
            />
          )
        })}
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No applications yet"
          description="Applications submitted by households linked to this campaign will appear here for review."
          compact
        />
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-[130px] pl-5">Application</TableHead>
                <TableHead className="min-w-[180px]">Household</TableHead>
                <TableHead>Household size</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="min-w-[170px]">Decision</TableHead>
                <TableHead className="min-w-[220px] pr-5">Decision notes</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const meta = APPLICATION_STATUS_META[row.status]
                return (
                  <TableRow key={row.id}>
                    <TableCell className="align-top whitespace-nowrap pl-5">
                      <p className="font-mono text-xs text-foreground">{row.code}</p>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        Submitted {formatDate(row.submittedAt)}
                      </p>
                    </TableCell>
                    <TableCell className="align-top whitespace-normal">
                      <p className="text-sm font-medium text-foreground">{row.beneficiaryName}</p>
                      <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                        {row.beneficiaryCode}
                      </p>
                    </TableCell>
                    <TableCell className="align-top text-sm text-foreground tabular-nums">
                      {row.householdSize}
                    </TableCell>
                    <TableCell className="align-top">
                      <StatusBadge label={meta.label} tone={meta.tone} />
                    </TableCell>
                    <TableCell className="align-top whitespace-normal">
                      {row.reviewedAt ? (
                        <>
                          <p className="text-sm text-foreground">{formatDate(row.reviewedAt)}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {row.reviewedByName ?? 'Reviewer not recorded'}
                          </p>
                        </>
                      ) : (
                        <span className="text-xs text-muted-foreground">Awaiting review</span>
                      )}
                    </TableCell>
                    <TableCell className="align-top pr-5 text-xs leading-relaxed whitespace-normal text-muted-foreground">
                      {row.decisionNotes ?? '—'}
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
