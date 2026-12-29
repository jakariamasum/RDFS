import {
  BadgeCheck,
  Bell,
  FileText,
  MessageSquareWarning,
  PackageCheck,
  Scale,
  ShieldCheck,
  Truck,
} from 'lucide-react'

import { StatCard, type StatCardTone } from '@/components/shared/stat-card'
import {
  APPLICATION_STATUS_META,
  BENEFICIARY_STATUS_META,
  ELIGIBILITY_STATUS_META,
  PACKAGE_STATUS_META,
  VERIFICATION_METHOD_LABELS,
  VERIFICATION_STATUS_META,
  type Tone,
} from '@/lib/constants/labels'
import { formatLocationShort } from '@/lib/constants/locations'
import type { BeneficiaryPortalData } from '@/lib/types'
import { formatBdtCompact, formatDate, formatNumber } from '@/lib/utils/format'

const STAT_TONE: Record<Tone, StatCardTone> = {
  success: 'success',
  warning: 'warning',
  danger: 'danger',
  info: 'info',
  navy: 'navy',
  neutral: 'default',
}

export function BeneficiaryStatusCards({ data }: { data: BeneficiaryPortalData }) {
  const { beneficiary, eligibility, approvedPackage, verification, summary } = data
  const latestApplication = data.applications[0] ?? null
  const applicationMeta = latestApplication
    ? APPLICATION_STATUS_META[latestApplication.application.status]
    : null
  const verificationMeta = verification ? VERIFICATION_STATUS_META[verification.status] : null
  const eligibilityMeta = ELIGIBILITY_STATUS_META[eligibility.status]
  const packageMeta = approvedPackage ? PACKAGE_STATUS_META[approvedPackage.status] : null
  const householdMeta = BENEFICIARY_STATUS_META[beneficiary.status]
  const passedChecks = eligibility.checks.filter((check) => check.passed).length

  const complaintValue =
    summary.openComplaints > 0
      ? `${summary.openComplaints} open`
      : summary.totalComplaints > 0
        ? 'All resolved'
        : 'None filed'
  const complaintHint =
    summary.totalComplaints > 0
      ? `${summary.totalComplaints} complaint ${summary.totalComplaints === 1 ? 'ticket' : 'tickets'} submitted`
      : 'No grievances filed for your household'

  return (
    <section aria-label="Household status summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        label="Application status"
        value={applicationMeta?.label ?? 'Not submitted'}
        hint={
          latestApplication
            ? `${latestApplication.application.code} · ${latestApplication.campaignTitle}`
            : 'No relief application submitted yet'
        }
        icon={FileText}
        tone={applicationMeta ? STAT_TONE[applicationMeta.tone] : 'default'}
        href="#application-progress"
        linkLabel="View application progress"
      />
      <StatCard
        label="Verification status"
        value={verificationMeta?.label ?? 'Not scheduled'}
        hint={
          verification
            ? `${VERIFICATION_METHOD_LABELS[verification.method]} · ${
                verification.completedAt
                  ? `Completed ${formatDate(verification.completedAt)}`
                  : `Scheduled ${formatDate(verification.scheduledAt)}`
              }`
            : 'A field officer will schedule your visit'
        }
        icon={BadgeCheck}
        tone={verificationMeta ? STAT_TONE[verificationMeta.tone] : 'default'}
        href="#verification"
        linkLabel="View verification details"
      />
      <StatCard
        label="Eligibility status"
        value={eligibilityMeta.label}
        hint={`${passedChecks} of ${eligibility.checks.length} eligibility criteria met`}
        icon={Scale}
        tone={STAT_TONE[eligibilityMeta.tone]}
        href="#eligibility"
        linkLabel="View eligibility criteria"
      />
      <StatCard
        label="Approved relief package"
        value={packageMeta?.label ?? 'None yet'}
        hint={
          approvedPackage
            ? `${approvedPackage.items.length} ${approvedPackage.items.length === 1 ? 'item' : 'items'} · ${formatBdtCompact(approvedPackage.totalValueBdt)}`
            : 'No approved application yet'
        }
        icon={PackageCheck}
        tone={packageMeta ? STAT_TONE[packageMeta.tone] : 'default'}
        href="#package"
        linkLabel="View approved package"
      />
      <StatCard
        label="Distribution history"
        value={`${formatNumber(summary.deliveredPackages)} delivered`}
        hint={`${formatNumber(summary.upcomingDeliveries)} upcoming · ${formatBdtCompact(summary.receivedValueBdt)} received`}
        icon={Truck}
        tone={summary.deliveredPackages > 0 ? 'success' : 'default'}
        href="#deliveries"
        linkLabel="View distribution history"
      />
      <StatCard
        label="Unread notifications"
        value={formatNumber(summary.unreadNotifications)}
        hint={
          summary.totalNotifications === 0
            ? 'No notices yet'
            : summary.unreadNotifications > 0
              ? `Out of ${formatNumber(summary.totalNotifications)} notices`
              : `${formatNumber(summary.totalNotifications)} notices · all read`
        }
        icon={Bell}
        tone={summary.unreadNotifications > 0 ? 'warning' : 'default'}
        href="#notices"
        linkLabel="View notices"
      />
      <StatCard
        label="Complaint status"
        value={complaintValue}
        hint={complaintHint}
        icon={MessageSquareWarning}
        tone={
          summary.openComplaints > 0
            ? 'warning'
            : summary.totalComplaints > 0
              ? 'success'
              : 'default'
        }
        href="#complaints"
        linkLabel="View complaints"
      />
      <StatCard
        label="Household record"
        value={householdMeta.label}
        hint={`${formatLocationShort(beneficiary.location)} · Registered ${formatDate(beneficiary.registeredAt)}`}
        icon={ShieldCheck}
        tone={STAT_TONE[householdMeta.tone]}
        href="/profile"
        linkLabel="Open my profile"
      />
    </section>
  )
}
