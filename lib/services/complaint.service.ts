import { format, startOfMonth, subMonths } from 'date-fns'

import {
  COMPLAINT_ATTACHMENT_FILENAME_MAX,
  COMPLAINT_ATTACHMENT_LABEL_MAX,
  COMPLAINT_ATTACHMENT_MAX_KB,
  COMPLAINT_ATTACHMENT_TYPE_MAX,
  COMPLAINT_CATEGORY_META,
  COMPLAINT_CATEGORY_ORDER,
  COMPLAINT_CLOSED_STATUSES,
  COMPLAINT_CODE_PREFIX,
  COMPLAINT_DEFAULT_PRIORITY,
  COMPLAINT_DESCRIPTION_MAX,
  COMPLAINT_DESCRIPTION_MIN,
  COMPLAINT_MAX_ATTACHMENTS,
  COMPLAINT_NOTE_MAX,
  COMPLAINT_NOTE_MIN,
  COMPLAINT_OPEN_STATUSES,
  COMPLAINT_PRIORITY_ORDER,
  COMPLAINT_RESOLUTION_MAX,
  COMPLAINT_RESOLUTION_MIN,
  COMPLAINT_STATUS_ORDER,
  COMPLAINT_STATUS_TRANSITIONS,
  COMPLAINT_SUBJECT_MAX,
  COMPLAINT_SUBJECT_MIN,
} from '@/lib/constants/complaints'
import { COMPLAINT_STATUS_META, PRIORITY_META } from '@/lib/constants/labels'
import { repositories } from '@/lib/repositories'
import {
  COMPLAINT_CATEGORIES,
  PRIORITIES,
  type Beneficiary,
  type Campaign,
  type Complaint,
  type ComplaintAssignee,
  type ComplaintAttachment,
  type ComplaintAttachmentInput,
  type ComplaintBeneficiaryView,
  type ComplaintCategory,
  type ComplaintDashboardData,
  type ComplaintDetailData,
  type ComplaintEvent,
  type ComplaintEventKind,
  type ComplaintInternalNote,
  type ComplaintProgressStep,
  type ComplaintQuery,
  type ComplaintRow,
  type ComplaintStatus,
  type ComplaintStatusChangeInput,
  type ComplaintTrendPoint,
  type CreateComplaintInput,
  type Distribution,
  type FraudAlert,
  type PaginatedResult,
  type Priority,
  type User,
  type UUID,
} from '@/lib/types'
import { generateId } from '@/lib/utils/id'
import { auditService, type Actor } from './audit.service'
import { fraudService } from './fraud.service'
import { can, requirePermission } from './authorization'
import { ServiceError } from './errors'
import { dispatchNotification, dispatchNotificationToUsers } from './notification.service'

const COMPLAINT_PRIORITY_WEIGHT: Record<Priority, number> = {
  CRITICAL: 0,
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
}

const COMPLAINT_STATUS_RANK: Record<ComplaintStatus, number> = {
  SUBMITTED: 0,
  UNDER_REVIEW: 1,
  ASSIGNED: 2,
  INVESTIGATING: 3,
  RESOLVED: 4,
  REJECTED: 4,
  CLOSED: 5,
}

function normalize(value: string | null | undefined): string {
  return (value ?? '').toLowerCase().trim()
}

function isOpenComplaint(status: ComplaintStatus): boolean {
  return COMPLAINT_OPEN_STATUSES.includes(status)
}

function nextComplaintCode(complaints: Complaint[]): string {
  let max = 0
  for (const complaint of complaints) {
    const match = /^CMP-\d{4}-(\d+)$/.exec(complaint.code)
    if (match) max = Math.max(max, Number(match[1]))
  }
  return `${COMPLAINT_CODE_PREFIX}-${new Date().getFullYear()}-${String(max + 1).padStart(4, '0')}`
}

function validateSubject(raw: string): string {
  const value = raw.trim()
  if (value.length < COMPLAINT_SUBJECT_MIN) {
    throw new ServiceError(`Add a subject of at least ${COMPLAINT_SUBJECT_MIN} characters.`)
  }
  if (value.length > COMPLAINT_SUBJECT_MAX) {
    throw new ServiceError(`Keep the subject to ${COMPLAINT_SUBJECT_MAX} characters or fewer.`)
  }
  return value
}

function validateDescription(raw: string): string {
  const value = raw.trim()
  if (value.length < COMPLAINT_DESCRIPTION_MIN) {
    throw new ServiceError(`Describe the concern in at least ${COMPLAINT_DESCRIPTION_MIN} characters.`)
  }
  if (value.length > COMPLAINT_DESCRIPTION_MAX) {
    throw new ServiceError(`Keep the description to ${COMPLAINT_DESCRIPTION_MAX} characters or fewer.`)
  }
  return value
}

function validateResolution(raw: string): string {
  const value = raw.trim()
  if (value.length < COMPLAINT_RESOLUTION_MIN) {
    throw new ServiceError(`Record an outcome of at least ${COMPLAINT_RESOLUTION_MIN} characters.`)
  }
  if (value.length > COMPLAINT_RESOLUTION_MAX) {
    throw new ServiceError(`Keep the outcome to ${COMPLAINT_RESOLUTION_MAX} characters or fewer.`)
  }
  return value
}

function validateNote(raw: string): string {
  const value = raw.trim()
  if (value.length < COMPLAINT_NOTE_MIN) {
    throw new ServiceError('Add a note before saving.')
  }
  if (value.length > COMPLAINT_NOTE_MAX) {
    throw new ServiceError(`Keep notes to ${COMPLAINT_NOTE_MAX} characters or fewer.`)
  }
  return value
}

function validateAttachment(input: ComplaintAttachmentInput): ComplaintAttachmentInput {
  const label = (input.label ?? '').trim()
  if (label.length < 2) throw new ServiceError('Give each evidence attachment a short label.')
  if (label.length > COMPLAINT_ATTACHMENT_LABEL_MAX) {
    throw new ServiceError(`Keep attachment labels to ${COMPLAINT_ATTACHMENT_LABEL_MAX} characters or fewer.`)
  }
  const fileName = (input.fileName ?? '').trim()
  if (fileName.length === 0) throw new ServiceError('Each evidence attachment needs a file name.')
  if (fileName.length > COMPLAINT_ATTACHMENT_FILENAME_MAX) {
    throw new ServiceError(`Keep file names to ${COMPLAINT_ATTACHMENT_FILENAME_MAX} characters or fewer.`)
  }
  const fileType = (input.fileType ?? '').trim() || 'application/octet-stream'
  if (fileType.length > COMPLAINT_ATTACHMENT_TYPE_MAX) {
    throw new ServiceError('That file type could not be recorded.')
  }
  const sizeKb = Math.round(Number(input.sizeKb))
  if (!Number.isFinite(sizeKb) || sizeKb <= 0) {
    throw new ServiceError('Record a file size greater than zero for each attachment.')
  }
  if (sizeKb > COMPLAINT_ATTACHMENT_MAX_KB) {
    throw new ServiceError(
      `Evidence metadata is limited to ${Math.round(COMPLAINT_ATTACHMENT_MAX_KB / 1024)} MB per file.`,
    )
  }
  return { label, fileName, fileType, sizeKb }
}

function complaintEvent(
  kind: ComplaintEventKind,
  title: string,
  description: string | null,
  actor: Actor,
  at: string,
  internal = false,
): ComplaintEvent {
  return {
    id: generateId(),
    kind,
    title,
    description,
    actorId: actor.id,
    actorName: actor.name,
    createdAt: at,
    internal,
  }
}

interface ComplaintLookups {
  complaints: Complaint[]
  beneficiaryById: Map<UUID, Beneficiary>
  campaignById: Map<UUID, Campaign>
  userById: Map<UUID, User>
}

async function loadLookups(): Promise<ComplaintLookups> {
  const [complaints, beneficiaries, campaigns, users] = await Promise.all([
    repositories.complaints.findAll(),
    repositories.beneficiaries.findAll(),
    repositories.campaigns.findAll(),
    repositories.users.findAll(),
  ])
  return {
    complaints,
    beneficiaryById: new Map(beneficiaries.map((item) => [item.id, item])),
    campaignById: new Map(campaigns.map((item) => [item.id, item])),
    userById: new Map(users.map((item) => [item.id, item])),
  }
}

function buildRow(complaint: Complaint, lookups: ComplaintLookups): ComplaintRow {
  const beneficiary = complaint.beneficiaryId
    ? lookups.beneficiaryById.get(complaint.beneficiaryId)
    : undefined
  const campaign = complaint.campaignId ? lookups.campaignById.get(complaint.campaignId) : undefined
  return {
    complaint,
    beneficiaryName: beneficiary?.fullName ?? 'Unknown household',
    beneficiaryCode: beneficiary?.code ?? '—',
    campaignTitle: campaign?.title ?? 'No campaign linked',
    assignedToName: complaint.assignedToName,
    attachmentCount: complaint.attachments.length,
    noteCount: complaint.internalNotes.length,
  }
}

function buildAssignees(users: User[], complaints: Complaint[]): ComplaintAssignee[] {
  const activeByUser = new Map<UUID, number>()
  complaints.forEach((complaint) => {
    if (!complaint.assignedTo || !isOpenComplaint(complaint.status)) return
    activeByUser.set(complaint.assignedTo, (activeByUser.get(complaint.assignedTo) ?? 0) + 1)
  })
  return users
    .filter((user) => user.isActive && user.role === 'ADMIN')
    .map((user) => ({
      id: user.id,
      name: user.name,
      role: user.role,
      designation: user.designation,
      activeComplaints: activeByUser.get(user.id) ?? 0,
    }))
}

function buildTrend(complaints: Complaint[]): ComplaintTrendPoint[] {
  const now = new Date()
  return Array.from({ length: 6 }, (_, index) => {
    const monthDate = startOfMonth(subMonths(now, 5 - index))
    const key = format(monthDate, 'yyyy-MM')
    const inMonth = (value: string | null) =>
      value !== null && format(new Date(value), 'yyyy-MM') === key
    return {
      month: key,
      label: format(monthDate, 'MMM'),
      submitted: complaints.filter((item) => inMonth(item.submittedAt)).length,
      resolved: complaints.filter((item) => inMonth(item.resolvedAt)).length,
    }
  })
}

function compareRows(
  a: ComplaintRow,
  b: ComplaintRow,
  sortBy: NonNullable<ComplaintQuery['sortBy']>,
  direction: NonNullable<ComplaintQuery['sortDirection']>,
): number {
  const factor = direction === 'asc' ? 1 : -1
  let result = 0
  switch (sortBy) {
    case 'priority':
      result = COMPLAINT_PRIORITY_WEIGHT[a.complaint.priority] - COMPLAINT_PRIORITY_WEIGHT[b.complaint.priority]
      break
    case 'updatedAt':
      result = a.complaint.updatedAt.localeCompare(b.complaint.updatedAt)
      break
    case 'code':
      result = a.complaint.code.localeCompare(b.complaint.code)
      break
    case 'submittedAt':
    default:
      result = a.complaint.submittedAt.localeCompare(b.complaint.submittedAt)
  }
  return result * factor
}

function publicHistory(complaint: Complaint): ComplaintEvent[] {
  return complaint.history
    .filter((event) => !event.internal)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
}

function buildBeneficiarySteps(complaint: Complaint): ComplaintProgressStep[] {
  const rank = COMPLAINT_STATUS_RANK[complaint.status]
  const history = publicHistory(complaint)
  const firstStatusChange = history.find((event) => event.kind === 'STATUS_CHANGE')
  const assignedEvent = history.find((event) => event.kind === 'ASSIGNED')
  const resolvedEvent =
    history.find((event) => event.kind === 'RESOLVED' || event.kind === 'REJECTED') ?? null

  const submittedStep: ComplaintProgressStep = {
    key: 'submitted',
    title: 'Complaint submitted',
    description: `Complaint ${complaint.code} was received by the grievance desk.`,
    state: 'complete',
    timestamp: complaint.submittedAt,
  }

  const reviewStep: ComplaintProgressStep = {
    key: 'review',
    title: 'Under review',
    description:
      rank >= 2
        ? 'The grievance desk reviewed the complaint and moved it forward.'
        : rank === 1
          ? 'The grievance desk is reviewing the complaint.'
          : 'Waiting for the grievance desk to start triage.',
    state: rank >= 2 ? 'complete' : 'current',
    timestamp: rank >= 2 ? (firstStatusChange?.createdAt ?? complaint.submittedAt) : null,
  }

  const assignedStep: ComplaintProgressStep = {
    key: 'assigned',
    title: 'Investigator assigned',
    description:
      complaint.assignedToName && rank >= 2
        ? `Assigned to ${complaint.assignedToName}.`
        : 'An investigator will be assigned once the complaint is triaged.',
    state: rank >= 3 ? 'complete' : rank === 2 ? 'current' : 'upcoming',
    timestamp: rank >= 2 ? (assignedEvent?.createdAt ?? null) : null,
  }

  const investigationStep: ComplaintProgressStep = {
    key: 'investigating',
    title: 'Investigation',
    description:
      rank >= 4
        ? 'The investigation is complete and an outcome has been recorded.'
        : rank === 3
          ? 'Field records, distribution registers and stock entries are being reviewed.'
          : 'Starts once an investigator begins the review.',
    state: rank >= 4 ? 'complete' : rank === 3 ? 'current' : 'upcoming',
    timestamp: rank >= 4 ? (resolvedEvent?.createdAt ?? complaint.resolvedAt) : null,
  }

  const outcomeResolved = complaint.status === 'RESOLVED' || complaint.status === 'CLOSED'
  const outcomeStep: ComplaintProgressStep = {
    key: 'outcome',
    title: complaint.status === 'REJECTED' ? 'Complaint rejected' : 'Resolution',
    description:
      complaint.resolution ??
      (rank >= 4
        ? 'The outcome has been recorded.'
        : 'The outcome is recorded when the investigation concludes.'),
    state: rank >= 4 ? (outcomeResolved ? 'complete' : 'blocked') : 'upcoming',
    timestamp: complaint.resolvedAt,
  }

  return [submittedStep, reviewStep, assignedStep, investigationStep, outcomeStep]
}

/** Strips internal notes and internal investigation history for the beneficiary. */
export function toBeneficiaryComplaintView(
  complaint: Complaint,
  campaignTitle: string,
): ComplaintBeneficiaryView {
  return {
    complaint: {
      id: complaint.id,
      code: complaint.code,
      campaignId: complaint.campaignId,
      category: complaint.category,
      subject: complaint.subject,
      description: complaint.description,
      priority: complaint.priority,
      status: complaint.status,
      submittedAt: complaint.submittedAt,
      updatedAt: complaint.updatedAt,
      resolvedAt: complaint.resolvedAt,
      resolution: complaint.resolution,
    },
    campaignTitle,
    attachments: complaint.attachments.filter((attachment) => attachment.source === 'BENEFICIARY'),
    investigatorName: complaint.assignedToName,
    steps: buildBeneficiarySteps(complaint),
    updates: publicHistory(complaint).map((event) => ({
      id: event.id,
      title: event.title,
      description: event.description,
      at: event.createdAt,
      actorName: event.actorName,
    })),
  }
}

async function notifyBeneficiary(
  complaint: Complaint,
  input: {
    title: string
    message: string
    severity?: 'INFO' | 'SUCCESS' | 'WARNING'
  },
): Promise<void> {
  if (!complaint.beneficiaryId) return
  const beneficiary = await repositories.beneficiaries.findById(complaint.beneficiaryId)
  if (!beneficiary?.userId) return
  await dispatchNotification({
    userId: beneficiary.userId,
    category: 'COMPLAINT_UPDATE',
    title: input.title,
    message: input.message,
    severity: input.severity ?? 'INFO',
    href: '/portal',
    related: {
      type: 'COMPLAINT',
      id: complaint.id,
      label: complaint.code,
      href: '/portal',
    },
    source: 'complaint:status',
  })
}

async function notifyAdminsOfNewComplaint(
  complaint: Complaint,
  beneficiary: Beneficiary,
): Promise<void> {
  const users = await repositories.users.findAll()
  const adminIds = users.filter((user) => user.isActive && user.role === 'ADMIN').map((user) => user.id)
  await dispatchNotificationToUsers(adminIds, {
    category: 'COMPLAINT_UPDATE',
    title: `New ${PRIORITY_META[complaint.priority].label.toLowerCase()} complaint submitted`,
    message: `${complaint.code} — ${complaint.subject}. ${COMPLAINT_CATEGORY_META[complaint.category].label} · ${beneficiary.fullName} (${beneficiary.code}). Review the complaint and assign an investigator.`,
    severity: complaint.priority === 'CRITICAL' || complaint.priority === 'HIGH' ? 'WARNING' : 'INFO',
    href: `/complaints/${complaint.id}`,
    related: {
      type: 'COMPLAINT',
      id: complaint.id,
      label: complaint.code,
      href: `/complaints/${complaint.id}`,
    },
    source: 'complaint:submitted',
  })
}

export const complaintService = {
  async getDashboard(actor: Actor): Promise<ComplaintDashboardData> {
    requirePermission(actor, 'complaints.view', 'view the complaint dashboard')
    const lookups = await loadLookups()
    const users = await repositories.users.findAll()
    const { complaints } = lookups
    const now = Date.now()
    const thirtyDaysAgo = now - 30 * 86_400_000

    const statusCounts = COMPLAINT_STATUS_ORDER.map((status) => ({
      status,
      count: complaints.filter((complaint) => complaint.status === status).length,
    }))
    const countFor = (status: ComplaintStatus) =>
      statusCounts.find((entry) => entry.status === status)?.count ?? 0

    const openComplaints = complaints.filter((complaint) => isOpenComplaint(complaint.status))
    const resolvedComplaints = complaints.filter(
      (complaint) => complaint.status === 'RESOLVED' || complaint.status === 'CLOSED',
    )
    const decided = complaints.filter(
      (complaint) => COMPLAINT_CLOSED_STATUSES.includes(complaint.status) && complaint.resolvedAt,
    )
    const resolutionHours = decided.map(
      (complaint) =>
        (new Date(complaint.resolvedAt as string).getTime() - new Date(complaint.submittedAt).getTime()) /
        3_600_000,
    )
    const avgResolutionHours =
      resolutionHours.length > 0
        ? Math.round(resolutionHours.reduce((total, value) => total + value, 0) / resolutionHours.length)
        : null

    const rows = complaints.map((complaint) => buildRow(complaint, lookups))
    const recent = [...rows]
      .sort((a, b) => compareRows(a, b, 'submittedAt', 'desc'))
      .slice(0, 6)
    const unassignedQueue = rows
      .filter((row) => isOpenComplaint(row.complaint.status) && row.complaint.assignedTo === null)
      .sort((a, b) => {
        const weight =
          COMPLAINT_PRIORITY_WEIGHT[a.complaint.priority] - COMPLAINT_PRIORITY_WEIGHT[b.complaint.priority]
        return weight !== 0 ? weight : a.complaint.submittedAt.localeCompare(b.complaint.submittedAt)
      })
      .slice(0, 6)

    return {
      generatedAt: new Date().toISOString(),
      stats: {
        total: complaints.length,
        open: openComplaints.length,
        submitted: countFor('SUBMITTED'),
        underReview: countFor('UNDER_REVIEW'),
        assigned: countFor('ASSIGNED'),
        investigating: countFor('INVESTIGATING'),
        resolved: countFor('RESOLVED'),
        rejected: countFor('REJECTED'),
        closed: countFor('CLOSED'),
        unassigned: openComplaints.filter((complaint) => complaint.assignedTo === null).length,
        highPriorityOpen: openComplaints.filter(
          (complaint) => complaint.priority === 'CRITICAL' || complaint.priority === 'HIGH',
        ).length,
        newLast30Days: complaints.filter(
          (complaint) => new Date(complaint.submittedAt).getTime() >= thirtyDaysAgo,
        ).length,
        resolutionRate:
          complaints.length === 0
            ? 0
            : Math.round((resolvedComplaints.length / complaints.length) * 100),
        avgResolutionHours,
      },
      statusCounts,
      categoryCounts: COMPLAINT_CATEGORY_ORDER.map((category) => {
        const entries = complaints.filter((complaint) => complaint.category === category)
        return {
          category,
          total: entries.length,
          open: entries.filter((complaint) => isOpenComplaint(complaint.status)).length,
          resolved: entries.filter(
            (complaint) => complaint.status === 'RESOLVED' || complaint.status === 'CLOSED',
          ).length,
        }
      }),
      priorityCounts: COMPLAINT_PRIORITY_ORDER.map((priority) => {
        const entries = complaints.filter((complaint) => complaint.priority === priority)
        return {
          priority,
          count: entries.length,
          open: entries.filter((complaint) => isOpenComplaint(complaint.status)).length,
        }
      }),
      trend: buildTrend(complaints),
      recent,
      unassignedQueue,
      assignees: buildAssignees(users, complaints),
    }
  },

  async list(actor: Actor, query: ComplaintQuery): Promise<PaginatedResult<ComplaintRow>> {
    requirePermission(actor, 'complaints.view', 'view complaints')
    const lookups = await loadLookups()
    const search = normalize(query.search)
    const status = query.status ?? 'ALL'
    const category = query.category ?? 'ALL'
    const priority = query.priority ?? 'ALL'
    const assignee = query.assignee ?? 'ALL'

    let rows = lookups.complaints.map((complaint) => buildRow(complaint, lookups))

    if (status !== 'ALL') rows = rows.filter((row) => row.complaint.status === status)
    if (category !== 'ALL') rows = rows.filter((row) => row.complaint.category === category)
    if (priority !== 'ALL') rows = rows.filter((row) => row.complaint.priority === priority)
    if (assignee === 'UNASSIGNED') {
      rows = rows.filter((row) => row.complaint.assignedTo === null)
    } else if (assignee !== 'ALL') {
      rows = rows.filter((row) => row.complaint.assignedTo === assignee)
    }
    if (search.length > 0) {
      rows = rows.filter((row) =>
        [
          row.complaint.code,
          row.complaint.subject,
          row.complaint.description,
          row.beneficiaryName,
          row.beneficiaryCode,
          row.campaignTitle,
          row.assignedToName ?? '',
          COMPLAINT_CATEGORY_META[row.complaint.category].label,
        ].some((value) => normalize(value).includes(search)),
      )
    }

    const sortBy = query.sortBy ?? 'submittedAt'
    const sortDirection = query.sortDirection ?? (sortBy === 'priority' ? 'asc' : 'desc')
    rows = [...rows].sort((a, b) => compareRows(a, b, sortBy, sortDirection))

    const pageSize = Math.max(1, query.pageSize)
    const totalPages = Math.max(1, Math.ceil(rows.length / pageSize))
    const page = Math.min(Math.max(1, query.page), totalPages)
    const start = (page - 1) * pageSize

    return {
      items: rows.slice(start, start + pageSize),
      total: rows.length,
      page,
      pageSize,
      totalPages,
    }
  },

  async getDetail(actor: Actor, id: UUID): Promise<ComplaintDetailData> {
    requirePermission(actor, 'complaints.view', 'view complaint details')
    const complaint = await repositories.complaints.findById(id)
    if (!complaint) throw new ServiceError('This complaint could not be found.')

    const lookups = await loadLookups()
    const users = [...lookups.userById.values()]
    const [distributions, fraudAlerts] = await Promise.all([
      complaint.beneficiaryId
        ? repositories.distributions.findByBeneficiaryId(complaint.beneficiaryId)
        : Promise.resolve([] as Distribution[]),
      complaint.beneficiaryId
        ? repositories.fraudAlerts.findByBeneficiaryId(complaint.beneficiaryId)
        : Promise.resolve([] as FraudAlert[]),
    ])

    const beneficiary = complaint.beneficiaryId
      ? (lookups.beneficiaryById.get(complaint.beneficiaryId) ?? null)
      : null
    const campaign = complaint.campaignId
      ? (lookups.campaignById.get(complaint.campaignId) ?? null)
      : null
    const assignees = buildAssignees(users, lookups.complaints)
    const assignee = complaint.assignedTo
      ? (lookups.userById.get(complaint.assignedTo) ?? null)
      : null

    const relatedDistributions = [...distributions]
      .filter((distribution) =>
        complaint.campaignId ? distribution.campaignId === complaint.campaignId : true,
      )
      .sort((a, b) => b.distributionDate.localeCompare(a.distributionDate))
      .slice(0, 5)
      .map((distribution) => ({
        id: distribution.id,
        code: distribution.code,
        packageName: distribution.packageName,
        status: distribution.status,
        distributionDate: distribution.distributionDate,
        completedAt: distribution.completedAt,
      }))

    const relatedAlerts = [...fraudAlerts]
      .sort((a, b) => b.detectedAt.localeCompare(a.detectedAt))
      .slice(0, 5)
      .map((alert) => ({
        id: alert.id,
        code: alert.code,
        category: alert.category,
        severity: alert.severity,
        status: alert.status,
        summary: alert.summary,
        detectedAt: alert.detectedAt,
      }))

    return {
      complaint,
      beneficiary,
      campaign,
      assignee,
      assignees,
      relatedDistributions,
      relatedAlerts,
    }
  },

  async submitComplaint(actor: Actor, input: CreateComplaintInput): Promise<Complaint> {
    requirePermission(actor, 'portal.view', 'submit a complaint')
    const beneficiary = await repositories.beneficiaries.findByUserId(actor.id)
    if (!beneficiary) {
      throw new ServiceError(
        'No beneficiary profile is linked to this account. Contact your union digital centre.',
      )
    }
    if (!COMPLAINT_CATEGORIES.includes(input.category)) {
      throw new ServiceError('Choose a complaint category.')
    }
    const subject = validateSubject(input.subject ?? '')
    const description = validateDescription(input.description ?? '')
    const priority = input.priority ?? COMPLAINT_DEFAULT_PRIORITY[input.category]
    if (!PRIORITIES.includes(priority)) {
      throw new ServiceError('Choose a valid priority for this complaint.')
    }

    let campaignId: UUID | null = null
    if (input.campaignId) {
      if (!beneficiary.campaignIds.includes(input.campaignId)) {
        throw new ServiceError('Complaints can only be linked to campaigns your household is enrolled in.')
      }
      campaignId = input.campaignId
    }

    const rawAttachments = input.attachments ?? []
    if (rawAttachments.length > COMPLAINT_MAX_ATTACHMENTS) {
      throw new ServiceError(`Attach up to ${COMPLAINT_MAX_ATTACHMENTS} evidence files.`)
    }

    const existing = await repositories.complaints.findAll()
    const now = new Date().toISOString()
    const attachments: ComplaintAttachment[] = rawAttachments.map((raw) => {
      const clean = validateAttachment(raw)
      return {
        id: generateId(),
        ...clean,
        source: 'BENEFICIARY',
        uploadedAt: now,
        uploadedByName: actor.name,
      }
    })

    const complaint: Complaint = {
      id: generateId(),
      code: nextComplaintCode(existing),
      beneficiaryId: beneficiary.id,
      campaignId,
      category: input.category,
      subject,
      description,
      attachments,
      submittedAt: now,
      updatedAt: now,
      priority,
      assignedTo: null,
      assignedToName: null,
      status: 'SUBMITTED',
      resolution: null,
      resolvedAt: null,
      internalNotes: [],
      history: [
        complaintEvent(
          'SUBMITTED',
          'Complaint submitted',
          `${beneficiary.fullName} filed the complaint through the beneficiary portal.`,
          actor,
          now,
        ),
      ],
    }

    const created = await repositories.complaints.create(complaint)
    await auditService.record(actor, {
      action: 'CREATE',
      entityType: 'Complaint',
      entityId: created.id,
      summary: `Filed complaint ${created.code} — ${created.subject} (${COMPLAINT_CATEGORY_META[created.category].label})`,
    })

    await notifyBeneficiary(created, {
      title: `Complaint ${created.code} received`,
      message: `Your complaint about "${COMPLAINT_CATEGORY_META[created.category].label.toLowerCase()}" was received. The grievance desk will review it and you can follow progress in your complaints list.`,
      severity: 'INFO',
    })
    await notifyAdminsOfNewComplaint(created, beneficiary)
    await fraudService.evaluateBusinessEvent()

    return created
  },

  async assign(actor: Actor, complaintId: UUID, assigneeId: UUID): Promise<Complaint> {
    requirePermission(actor, 'complaints.manage', 'assign complaints')
    const complaint = await repositories.complaints.findById(complaintId)
    if (!complaint) throw new ServiceError('This complaint could not be found.')
    if (!isOpenComplaint(complaint.status)) {
      throw new ServiceError('Reopen the complaint before assigning a new investigator.')
    }
    const assignee = await repositories.users.findById(assigneeId)
    if (!assignee || !assignee.isActive || assignee.role !== 'ADMIN') {
      throw new ServiceError('Select an active administrator to investigate this complaint.')
    }
    if (complaint.assignedTo === assignee.id) {
      throw new ServiceError(`${assignee.name} is already assigned to this complaint.`)
    }

    const now = new Date().toISOString()
    const nextStatus: ComplaintStatus =
      complaint.status === 'SUBMITTED' || complaint.status === 'UNDER_REVIEW' ? 'ASSIGNED' : complaint.status
    const updated = await repositories.complaints.update(complaint.id, {
      assignedTo: assignee.id,
      assignedToName: assignee.name,
      status: nextStatus,
      updatedAt: now,
      history: [
        ...complaint.history,
        complaintEvent(
          'ASSIGNED',
          `Assigned to ${assignee.name}`,
          `${assignee.designation} · ${assignee.organization}`,
          actor,
          now,
        ),
      ],
    })

    await auditService.record(actor, {
      action: 'UPDATE',
      entityType: 'Complaint',
      entityId: updated.id,
      summary: `Assigned complaint ${updated.code} to ${assignee.name}`,
    })

    await dispatchNotification({
      userId: assignee.id,
      category: 'COMPLAINT_UPDATE',
      title: `Complaint ${updated.code} assigned to you`,
      message: `${updated.subject}. ${PRIORITY_META[updated.priority].label} priority ${COMPLAINT_CATEGORY_META[updated.category].label.toLowerCase()} complaint. Review the evidence and start the investigation.`,
      severity: updated.priority === 'CRITICAL' || updated.priority === 'HIGH' ? 'WARNING' : 'INFO',
      href: `/complaints/${updated.id}`,
      related: {
        type: 'COMPLAINT',
        id: updated.id,
        label: updated.code,
        href: `/complaints/${updated.id}`,
      },
      source: 'complaint:assigned',
    })
    await notifyBeneficiary(updated, {
      title: `Complaint ${updated.code} assigned`,
      message: `Your complaint was assigned to an investigator and is now marked ${COMPLAINT_STATUS_META[nextStatus].label.toLowerCase()}.`,
      severity: 'INFO',
    })

    return updated
  },

  async changeStatus(
    actor: Actor,
    complaintId: UUID,
    input: ComplaintStatusChangeInput,
  ): Promise<Complaint> {
    requirePermission(actor, 'complaints.manage', 'update complaint status')
    const complaint = await repositories.complaints.findById(complaintId)
    if (!complaint) throw new ServiceError('This complaint could not be found.')
    const target = input.status
    if (!COMPLAINT_STATUS_ORDER.includes(target)) {
      throw new ServiceError('Choose a valid complaint status.')
    }
    if (target === complaint.status) {
      throw new ServiceError(
        `This complaint is already marked ${COMPLAINT_STATUS_META[target].label.toLowerCase()}.`,
      )
    }
    if (!COMPLAINT_STATUS_TRANSITIONS[complaint.status].includes(target)) {
      throw new ServiceError(
        `A complaint that is ${COMPLAINT_STATUS_META[complaint.status].label.toLowerCase()} cannot be moved to ${COMPLAINT_STATUS_META[target].label.toLowerCase()}.`,
      )
    }

    const note = (input.note ?? '').trim()
    if (note.length > COMPLAINT_NOTE_MAX) {
      throw new ServiceError(`Keep status notes to ${COMPLAINT_NOTE_MAX} characters or fewer.`)
    }

    if (target === 'INVESTIGATING' && !complaint.assignedTo) {
      throw new ServiceError('Assign an investigator before starting the investigation.')
    }

    let resolution = complaint.resolution
    const rawResolution = (input.resolution ?? (target === 'REJECTED' ? note : '')).trim()
    if (target === 'RESOLVED') {
      resolution = validateResolution(rawResolution)
    } else if (target === 'REJECTED') {
      resolution = validateResolution(rawResolution)
    }

    const now = new Date().toISOString()
    const resolvedAt =
      target === 'RESOLVED' || target === 'REJECTED'
        ? now
        : target === 'CLOSED'
          ? (complaint.resolvedAt ?? now)
          : complaint.resolvedAt

    const kind: ComplaintEventKind =
      target === 'RESOLVED'
        ? 'RESOLVED'
        : target === 'REJECTED'
          ? 'REJECTED'
          : target === 'CLOSED'
            ? 'CLOSED'
            : 'STATUS_CHANGE'

    const title =
      target === 'RESOLVED'
        ? 'Complaint resolved'
        : target === 'REJECTED'
          ? 'Complaint rejected'
          : target === 'CLOSED'
            ? 'Complaint closed'
            : `Marked ${COMPLAINT_STATUS_META[target].label.toLowerCase()}`

    const description =
      target === 'RESOLVED' || target === 'REJECTED'
        ? resolution
        : note || (target === 'CLOSED' ? 'No further action is required.' : null)

    const updated = await repositories.complaints.update(complaint.id, {
      status: target,
      resolution: resolution ?? null,
      resolvedAt,
      updatedAt: now,
      history: [...complaint.history, complaintEvent(kind, title, description, actor, now)],
    })

    await auditService.record(actor, {
      action: 'STATUS_CHANGE',
      entityType: 'Complaint',
      entityId: updated.id,
      summary: `Complaint ${updated.code}: ${COMPLAINT_STATUS_META[complaint.status].label} → ${COMPLAINT_STATUS_META[target].label}${resolution && (target === 'RESOLVED' || target === 'REJECTED') ? ` — ${resolution}` : note ? ` — ${note}` : ''}`,
    })

    const beneficiaryTitle =
      target === 'RESOLVED'
        ? `Complaint ${updated.code} resolved`
        : target === 'REJECTED'
          ? `Complaint ${updated.code} rejected`
          : target === 'CLOSED'
            ? `Complaint ${updated.code} closed`
            : `Complaint ${updated.code} is now ${COMPLAINT_STATUS_META[target].label.toLowerCase()}`
    const beneficiaryMessage =
      target === 'RESOLVED' || target === 'REJECTED'
        ? `${resolution}`
        : note ||
          `Your complaint moved to ${COMPLAINT_STATUS_META[target].label.toLowerCase()}. Open your complaints list to see the latest progress.`

    await notifyBeneficiary(updated, {
      title: beneficiaryTitle,
      message: beneficiaryMessage,
      severity: target === 'RESOLVED' ? 'SUCCESS' : target === 'REJECTED' ? 'WARNING' : 'INFO',
    })

    return updated
  },

  async updatePriority(actor: Actor, complaintId: UUID, priority: Priority): Promise<Complaint> {
    requirePermission(actor, 'complaints.manage', 'manage complaint priority')
    const complaint = await repositories.complaints.findById(complaintId)
    if (!complaint) throw new ServiceError('This complaint could not be found.')
    if (!PRIORITIES.includes(priority)) throw new ServiceError('Choose a valid priority.')
    if (complaint.status === 'CLOSED') {
      throw new ServiceError('Closed complaints cannot change priority.')
    }
    if (complaint.priority === priority) {
      throw new ServiceError(
        `This complaint is already marked ${PRIORITY_META[priority].label.toLowerCase()} priority.`,
      )
    }
    const now = new Date().toISOString()
    const updated = await repositories.complaints.update(complaint.id, {
      priority,
      updatedAt: now,
      history: [
        ...complaint.history,
        complaintEvent(
          'PRIORITY_CHANGE',
          `Priority set to ${PRIORITY_META[priority].label}`,
          `Changed from ${PRIORITY_META[complaint.priority].label.toLowerCase()} to ${PRIORITY_META[priority].label.toLowerCase()}.`,
          actor,
          now,
        ),
      ],
    })
    await auditService.record(actor, {
      action: 'UPDATE',
      entityType: 'Complaint',
      entityId: updated.id,
      summary: `Complaint ${updated.code} priority: ${PRIORITY_META[complaint.priority].label} → ${PRIORITY_META[priority].label}`,
    })
    return updated
  },

  async addInternalNote(actor: Actor, complaintId: UUID, rawBody: string): Promise<Complaint> {
    requirePermission(actor, 'complaints.manage', 'add complaint notes')
    const complaint = await repositories.complaints.findById(complaintId)
    if (!complaint) throw new ServiceError('This complaint could not be found.')
    if (complaint.status === 'CLOSED') {
      throw new ServiceError('Closed complaints cannot receive new internal notes.')
    }
    const body = validateNote(rawBody)
    const now = new Date().toISOString()
    const note: ComplaintInternalNote = {
      id: generateId(),
      body,
      authorId: actor.id,
      authorName: actor.name,
      createdAt: now,
    }
    const updated = await repositories.complaints.update(complaint.id, {
      internalNotes: [...complaint.internalNotes, note],
      updatedAt: now,
      history: [...complaint.history, complaintEvent('NOTE', 'Internal note added', null, actor, now, true)],
    })
    await auditService.record(actor, {
      action: 'UPDATE',
      entityType: 'Complaint',
      entityId: updated.id,
      summary: `Added an internal note to complaint ${updated.code}`,
    })
    return updated
  },

  async addEvidence(
    actor: Actor,
    complaintId: UUID,
    input: ComplaintAttachmentInput,
  ): Promise<Complaint> {
    requirePermission(actor, 'complaints.manage', 'attach complaint evidence')
    const complaint = await repositories.complaints.findById(complaintId)
    if (!complaint) throw new ServiceError('This complaint could not be found.')
    if (complaint.status === 'CLOSED') {
      throw new ServiceError('Closed complaints cannot receive new evidence.')
    }
    const adminAttachments = complaint.attachments.filter(
      (attachment) => attachment.source === 'ADMIN',
    ).length
    if (adminAttachments >= COMPLAINT_MAX_ATTACHMENTS) {
      throw new ServiceError(
        `This complaint already has ${COMPLAINT_MAX_ATTACHMENTS} investigation attachments.`,
      )
    }
    const clean = validateAttachment(input)
    const now = new Date().toISOString()
    const attachment: ComplaintAttachment = {
      id: generateId(),
      ...clean,
      source: 'ADMIN',
      uploadedAt: now,
      uploadedByName: actor.name,
    }
    const updated = await repositories.complaints.update(complaint.id, {
      attachments: [...complaint.attachments, attachment],
      updatedAt: now,
      history: [
        ...complaint.history,
        complaintEvent(
          'EVIDENCE',
          'Evidence attached',
          `${clean.label} (${clean.fileName}, ${clean.sizeKb} KB) — metadata only`,
          actor,
          now,
          true,
        ),
      ],
    })
    await auditService.record(actor, {
      action: 'UPDATE',
      entityType: 'Complaint',
      entityId: updated.id,
      summary: `Attached evidence "${clean.label}" to complaint ${updated.code}`,
    })
    return updated
  },

  async getBeneficiaryDetail(actor: Actor, complaintId: UUID): Promise<ComplaintBeneficiaryView> {
    requirePermission(actor, 'portal.view', 'view your complaints')
    const beneficiary = await repositories.beneficiaries.findByUserId(actor.id)
    if (!beneficiary) {
      throw new ServiceError(
        'No beneficiary profile is linked to this account. Contact your union digital centre.',
      )
    }
    const complaint = await repositories.complaints.findById(complaintId)
    if (!complaint || complaint.beneficiaryId !== beneficiary.id) {
      throw new ServiceError('That complaint could not be found.')
    }
    const campaign = complaint.campaignId
      ? await repositories.campaigns.findById(complaint.campaignId)
      : null
    return toBeneficiaryComplaintView(complaint, campaign?.title ?? 'General grievance')
  },

  canManage(actor: Actor | null | undefined): boolean {
    return can(actor, 'complaints.manage')
  },
}
