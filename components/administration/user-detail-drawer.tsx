'use client'

import {
  Activity,
  BadgeCheck,
  Briefcase,
  Building2,
  CalendarDays,
  Check,
  KeyRound,
  Mail,
  MapPin,
  Pencil,
  Phone,
  ShieldCheck,
  Truck,
  UserCheck,
  UserX,
} from 'lucide-react'
import { useMemo } from 'react'

import { AccountStatusBadge, DemoAccountBadge, RoleBadge } from '@/components/administration/admin-badges'
import { useAuth } from '@/components/auth/auth-provider'
import { ActivityTimeline, type ActivityTimelineItem } from '@/components/shared/activity-timeline'
import { DetailDrawer } from '@/components/shared/detail-drawer'
import { ErrorState } from '@/components/shared/error-state'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { Button } from '@/components/ui/button'
import { useServiceQuery } from '@/hooks/use-service-query'
import { DEMO_PASSWORD } from '@/lib/constants/app'
import { AUDIT_ACTION_LABELS, CAMPAIGN_STATUS_META, ROLE_LABELS } from '@/lib/constants/labels'
import { hasPermission } from '@/lib/constants/permissions'
import { administrationService } from '@/lib/services'
import type { AuditAction, UserAdminDetail, User } from '@/lib/types'
import { formatBdt, formatDate, formatDateTime, initials } from '@/lib/utils/format'

interface UserDetailDrawerProps {
  userId: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onEdit: (user: User) => void
  onToggleActive: (user: User) => void
  onResetPassword: (user: User) => void
}

function DetailItem({
  icon: Icon,
  label,
  children,
}: {
  icon: typeof Mail
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <dt className="text-[10.5px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
          {label}
        </dt>
        <dd className="mt-0.5 text-sm break-words text-foreground">{children}</dd>
      </div>
    </div>
  )
}

export function UserDetailDrawer({
  userId,
  open,
  onOpenChange,
  onEdit,
  onToggleActive,
  onResetPassword,
}: UserDetailDrawerProps) {
  const { actor } = useAuth()

  const { data, error, isLoading, mutate } = useServiceQuery<UserAdminDetail>(
    open && actor && userId ? ['user', actor.id, userId] : null,
    () => administrationService.getUserDetail(userId!, actor!),
  )

  const canManage = Boolean(actor && hasPermission(actor.role, 'users.manage'))
  const isSelf = Boolean(data && actor && data.user.id === actor.id)

  const activityItems = useMemo<ActivityTimelineItem[]>(
    () =>
      (data?.recentActivity ?? []).map((entry) => ({
        id: entry.id,
        title: entry.summary,
        description: `${AUDIT_ACTION_LABELS[entry.action]} · ${entry.module ?? entry.entityType}`,
        timestamp: entry.createdAt,
        actor: entry.actorName,
        tone: 'info' as const,
      })),
    [data?.recentActivity],
  )

  const detail = data

  return (
    <DetailDrawer
      open={open}
      onOpenChange={onOpenChange}
      width="xl"
      eyebrow={detail ? `${detail.officerCode ?? 'USER'} · ${ROLE_LABELS[detail.user.role]}` : 'User account'}
      title={detail ? detail.user.name : 'Loading user…'}
      description={
        detail
          ? `Account details, role permissions and activity for ${detail.user.name}.`
          : 'Loading user details'
      }
      badges={
        detail ? (
          <>
            <RoleBadge role={detail.user.role} />
            <AccountStatusBadge isActive={detail.user.isActive} />
            {detail.isDemoAccount && <DemoAccountBadge />}
          </>
        ) : undefined
      }
      footer={
        detail && canManage ? (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => onEdit(detail.user)}>
              <Pencil aria-hidden="true" />
              Edit user
            </Button>
            <Button variant="outline" size="sm" onClick={() => onResetPassword(detail.user)}>
              <KeyRound aria-hidden="true" />
              Reset demo password
            </Button>
            <Button
              variant={detail.user.isActive ? 'destructive' : 'default'}
              size="sm"
              disabled={isSelf && detail.user.isActive}
              onClick={() => onToggleActive(detail.user)}
            >
              {detail.user.isActive ? (
                <UserX aria-hidden="true" />
              ) : (
                <UserCheck aria-hidden="true" />
              )}
              {detail.user.isActive ? 'Deactivate' : 'Activate'}
            </Button>
          </div>
        ) : undefined
      }
    >
      {isLoading && !detail ? (
        <LoadingSkeleton variant="detail" rows={6} label="Loading user details" />
      ) : error ? (
        <ErrorState error={error} onRetry={() => mutate()} />
      ) : detail ? (
        <>
          <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/30 p-4">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-navy text-sm font-semibold text-navy-foreground">
              {initials(detail.user.name)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-foreground">{detail.user.email}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {detail.user.designation} · {detail.user.organization}
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-border bg-card px-3.5 py-3">
              <p className="text-[10.5px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                Assigned campaigns
              </p>
              <p className="mt-1 text-xl font-semibold text-foreground tabular-nums">
                {detail.stats.assignedCampaigns}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-card px-3.5 py-3">
              <p className="text-[10.5px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                Verifications completed
              </p>
              <p className="mt-1 text-xl font-semibold text-foreground tabular-nums">
                {detail.stats.verificationCompleted}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-card px-3.5 py-3">
              <p className="text-[10.5px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                Distributions completed
              </p>
              <p className="mt-1 text-xl font-semibold text-foreground tabular-nums">
                {detail.stats.distributionCompleted}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-card px-3.5 py-3">
              <p className="text-[10.5px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                Distribution value
              </p>
              <p className="mt-1 text-xl font-semibold text-foreground tabular-nums">
                {formatBdt(detail.stats.distributionValueBdt)}
              </p>
            </div>
          </div>

          <section aria-label="Account details">
            <h3 className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">
              Account details
            </h3>
            <dl className="mt-3 grid gap-4 sm:grid-cols-2">
              <DetailItem icon={Mail} label="Email address">
                <span className="font-mono text-[13px] break-all">{detail.user.email}</span>
              </DetailItem>
              <DetailItem icon={Phone} label="Phone">
                <span className="font-mono text-[13px]">{detail.user.phone}</span>
              </DetailItem>
              <DetailItem icon={Briefcase} label="Designation">
                {detail.user.designation || '—'}
              </DetailItem>
              <DetailItem icon={Building2} label="Organisation">
                {detail.user.organization || '—'}
              </DetailItem>
              <DetailItem icon={MapPin} label="Assigned area">
                {[
                  detail.user.assignedDivision,
                  detail.user.assignedDistrict,
                  detail.user.assignedUpazila,
                ]
                  .filter(Boolean)
                  .join(' / ') || 'Not assigned'}
              </DetailItem>
              <DetailItem icon={ShieldCheck} label="Role">
                {ROLE_LABELS[detail.user.role]} · {detail.permissionLabels.length} permissions
              </DetailItem>
              <DetailItem icon={CalendarDays} label="Account created">
                {formatDate(detail.user.createdAt)}
              </DetailItem>
              <DetailItem icon={KeyRound} label="Last demo password reset">
                {detail.lastPasswordResetAt ? formatDateTime(detail.lastPasswordResetAt) : 'Never'}
              </DetailItem>
            </dl>
            <p className="mt-4 rounded-lg border border-warning/40 bg-warning/10 px-3.5 py-2.5 text-xs leading-relaxed text-foreground">
              Demo sign-in uses the shared password{' '}
              <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px]">
                {DEMO_PASSWORD}
              </code>{' '}
              and is limited to the three canonical demo accounts. No password is stored in the
              browser.
            </p>
          </section>

          <section aria-label="Role and permissions">
            <h3 className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">
              Role &amp; permissions
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground text-pretty">
              {detail.roleDescription}
            </p>
            <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
              {detail.permissionLabels.map((label) => (
                <li
                  key={label}
                  className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground"
                >
                  <Check className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
                  {label}
                </li>
              ))}
            </ul>
          </section>

          <section aria-label="Campaign assignments">
            <h3 className="flex items-center gap-2 text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">
              <BadgeCheck className="size-3.5" aria-hidden="true" />
              Campaign assignments · {detail.campaigns.length}
            </h3>
            {detail.campaigns.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">
                This account is not assigned to any campaign.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {detail.campaigns.map((campaign) => (
                  <li
                    key={campaign.id}
                    className="flex items-start justify-between gap-3 rounded-lg border border-border bg-card px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {campaign.title}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                        {campaign.code}
                        {campaign.isCoordinator ? ' · Coordinator' : ' · Officer'}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {CAMPAIGN_STATUS_META[campaign.status].label}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-label="Notification preferences">
            <h3 className="flex items-center gap-2 text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">
              <Truck className="size-3.5" aria-hidden="true" />
              Notification preference
            </h3>
            <p className="mt-2 text-sm text-muted-foreground">
              {detail.notificationPreference
                ? `External channels: ${
                    Object.entries(detail.notificationPreference.channels)
                      .filter(([, enabled]) => enabled)
                      .map(([channel]) => channel)
                      .join(', ') || 'none'
                  } · updated ${formatDate(detail.notificationPreference.updatedAt)}`
                : 'No personal notification preference saved — workspace defaults apply.'}
            </p>
          </section>

          <section aria-label="Recent user activity">
            <h3 className="flex items-center gap-2 text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">
              <Activity className="size-3.5" aria-hidden="true" />
              Recent activity
            </h3>
            <ActivityTimeline
              className="mt-3"
              items={activityItems}
              emptyLabel="No audit entries recorded for this account yet."
            />
          </section>
        </>
      ) : null}
    </DetailDrawer>
  )
}
