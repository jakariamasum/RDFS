import { DOCUMENT_ACCEPT, MAX_DOCUMENT_SIZE_MB } from '@/lib/constants/applications'
import { DOCUMENT_CATEGORY_LABELS, DOCUMENT_STATUS_META } from '@/lib/constants/labels'
import { repositories } from '@/lib/repositories'
import type {
  BeneficiaryDocument,
  DocumentCategory,
  DocumentListRow,
  DocumentOverview,
  DocumentQuery,
  DocumentSource,
  DocumentStatus,
  PaginatedResult,
  UUID,
} from '@/lib/types'
import { DOCUMENT_CATEGORIES, DOCUMENT_SOURCES } from '@/lib/types'
import { auditService, type Actor } from './audit.service'
import { dispatchNotification } from './notification.service'
import {
  getAssignedCampaignIds,
  isBeneficiaryInOfficerScope,
  requirePermission,
} from './authorization'
import { PermissionError, ServiceError } from './errors'

const ALLOWED_MIME_TYPES = new Set(DOCUMENT_ACCEPT.split(',').map((value) => value.trim()))
const ALLOWED_ATTACHMENT_KEYS = new Set([
  'nid-card',
  'birth-certificate',
  'photograph',
  'income-certificate',
  'land-record',
  'house-damage',
  'generic',
])

function validateCategory(value: string): DocumentCategory {
  if (!(DOCUMENT_CATEGORIES as readonly string[]).includes(value)) {
    throw new ServiceError('Select a valid document category.')
  }
  return value as DocumentCategory
}

function validateFileName(value: string): string {
  const fileName = value.trim()
  if (fileName.length < 3 || fileName.length > 160) {
    throw new ServiceError('File name must be between 3 and 160 characters.')
  }
  return fileName
}

function validateAttachmentKey(value: string): string {
  if (!ALLOWED_ATTACHMENT_KEYS.has(value)) {
    throw new ServiceError('Unsupported demo attachment.')
  }
  return value
}

function validateNotes(value: string | null | undefined): string | null {
  const notes = (value ?? '').trim()
  if (notes.length > 300) throw new ServiceError('Keep document notes under 300 characters.')
  return notes || null
}

function validateMimeAndSize(mimeType: string, sizeBytes: number): void {
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    throw new ServiceError('Only PNG, JPEG and PDF files can be attached.')
  }
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    throw new ServiceError('The attached file appears to be empty.')
  }
  if (sizeBytes > MAX_DOCUMENT_SIZE_MB * 1024 * 1024) {
    throw new ServiceError(`Attached files must be ${MAX_DOCUMENT_SIZE_MB} MB or smaller.`)
  }
}

function validateSource(value: string): DocumentSource {
  if (!(DOCUMENT_SOURCES as readonly string[]).includes(value)) {
    throw new ServiceError('Unsupported document source.')
  }
  return value as DocumentSource
}

async function assertDocumentAccess(actor: Actor, document: BeneficiaryDocument): Promise<void> {
  if (actor.role !== 'FIELD_OFFICER') return
  const assigned = await getAssignedCampaignIds(actor)
  const beneficiary = await repositories.beneficiaries.findById(document.beneficiaryId)
  if (beneficiary && isBeneficiaryInOfficerScope(actor, assigned, beneficiary)) return
  if (document.applicationId) {
    const application = await repositories.applications.findById(document.applicationId)
    if (application && assigned.includes(application.campaignId)) return
  }
  throw new PermissionError('manage this document')
}

async function loadScopedDocuments(actor: Actor) {
  const [documents, beneficiaries, applications, campaigns] = await Promise.all([
    repositories.documents.findAll(),
    repositories.beneficiaries.findAll(),
    repositories.applications.findAll(),
    repositories.campaigns.findAll(),
  ])

  if (actor.role !== 'FIELD_OFFICER') {
    return { documents, beneficiaries, applications, campaigns }
  }

  const assigned = new Set(await getAssignedCampaignIds(actor))
  const campaignByApplication = new Map(
    applications.map((application) => [application.id, application.campaignId]),
  )
  const allowedBeneficiaryIds = new Set(
    beneficiaries
      .filter(
        (beneficiary) =>
          beneficiary.verifiedBy === actor.id ||
          beneficiary.campaignIds.some((campaignId) => assigned.has(campaignId)),
      )
      .map((beneficiary) => beneficiary.id),
  )
  return {
    documents: documents.filter(
      (document) =>
        allowedBeneficiaryIds.has(document.beneficiaryId) ||
        (document.applicationId !== null &&
          assigned.has(campaignByApplication.get(document.applicationId) ?? '')),
    ),
    beneficiaries,
    applications,
    campaigns,
  }
}

function paginateRows<T>(rows: T[], page: number, pageSize: number): PaginatedResult<T> {
  const safePageSize = Math.max(1, pageSize)
  const totalPages = Math.max(1, Math.ceil(rows.length / safePageSize))
  const safePage = Math.min(Math.max(1, page), totalPages)
  const start = (safePage - 1) * safePageSize
  return {
    items: rows.slice(start, start + safePageSize),
    total: rows.length,
    page: safePage,
    pageSize: safePageSize,
    totalPages,
  }
}

export const documentService = {
  async list(query: DocumentQuery, actor: Actor): Promise<PaginatedResult<DocumentListRow>> {
    requirePermission(actor, 'documents.view', 'view documents')
    const { documents, beneficiaries, applications, campaigns } = await loadScopedDocuments(actor)
    const beneficiaryById = new Map(beneficiaries.map((beneficiary) => [beneficiary.id, beneficiary]))
    const applicationById = new Map(applications.map((application) => [application.id, application]))
    const campaignById = new Map(campaigns.map((campaign) => [campaign.id, campaign]))
    const search = (query.search ?? '').trim().toLowerCase()

    let rows: DocumentListRow[] = documents.map((document) => {
      const beneficiary = beneficiaryById.get(document.beneficiaryId) ?? null
      const application = document.applicationId
        ? (applicationById.get(document.applicationId) ?? null)
        : null
      return {
        document,
        beneficiaryName: beneficiary?.fullName ?? 'Unknown beneficiary',
        beneficiaryCode: beneficiary?.code ?? '—',
        beneficiaryPhotographUrl: beneficiary?.photographUrl ?? null,
        applicationCode: application?.code ?? null,
        campaignTitle: application
          ? (campaignById.get(application.campaignId)?.title ?? null)
          : null,
      }
    })

    if (search) {
      rows = rows.filter((row) =>
        [
          row.document.code,
          row.document.fileName,
          row.document.notes ?? '',
          DOCUMENT_CATEGORY_LABELS[row.document.category],
          row.beneficiaryName,
          row.beneficiaryCode,
          row.applicationCode ?? '',
          row.campaignTitle ?? '',
        ]
          .join(' ')
          .toLowerCase()
          .includes(search),
      )
    }
    if (query.category && query.category !== 'ALL') {
      rows = rows.filter((row) => row.document.category === query.category)
    }
    if (query.status && query.status !== 'ALL') {
      rows = rows.filter((row) => row.document.status === query.status)
    }
    if (query.beneficiaryId) {
      rows = rows.filter((row) => row.document.beneficiaryId === query.beneficiaryId)
    }
    if (query.applicationId) {
      rows = rows.filter((row) => row.document.applicationId === query.applicationId)
    }

    const sortBy = query.sortBy ?? 'uploadedAt'
    const direction = query.sortDirection === 'asc' ? 1 : -1
    rows.sort((a, b) => {
      const left = a.document[sortBy]
      const right = b.document[sortBy]
      return (left < right ? -1 : left > right ? 1 : 0) * direction
    })

    return paginateRows(rows, query.page, query.pageSize)
  },

  async getOverview(actor: Actor): Promise<DocumentOverview> {
    requirePermission(actor, 'documents.view', 'view documents')
    const { documents } = await loadScopedDocuments(actor)
    return {
      total: documents.length,
      pending: documents.filter((document) => document.status === 'PENDING').length,
      verified: documents.filter((document) => document.status === 'VERIFIED').length,
      rejected: documents.filter((document) => document.status === 'REJECTED').length,
      linkedToApplications: documents.filter((document) => document.applicationId !== null).length,
    }
  },

  async create(
    input: {
      beneficiaryId: UUID
      applicationId?: UUID | null
      category: DocumentCategory
      fileName: string
      mimeType: string
      sizeBytes: number
      source: DocumentSource
      attachmentKey: string
      notes?: string | null
    },
    actor: Actor,
  ): Promise<BeneficiaryDocument> {
    requirePermission(actor, 'documents.manage', 'attach documents')
    const beneficiary = await repositories.beneficiaries.findById(input.beneficiaryId)
    if (!beneficiary) throw new ServiceError('Select a valid beneficiary household.')
    if (actor.role === 'FIELD_OFFICER') {
      const assigned = await getAssignedCampaignIds(actor)
      if (!isBeneficiaryInOfficerScope(actor, assigned, beneficiary)) {
        throw new PermissionError('attach documents for this household')
      }
    }

    const category = validateCategory(input.category)
    const fileName = validateFileName(input.fileName)
    validateMimeAndSize(input.mimeType, input.sizeBytes)
    const source = validateSource(input.source)
    const attachmentKey = validateAttachmentKey(input.attachmentKey)
    const notes = validateNotes(input.notes)

    let applicationId: UUID | null = null
    if (input.applicationId) {
      const application = await repositories.applications.findById(input.applicationId)
      if (!application) throw new ServiceError('The selected application no longer exists.')
      if (application.beneficiaryId !== beneficiary.id) {
        throw new ServiceError('The selected application does not belong to this beneficiary.')
      }
      applicationId = application.id
    }

    const document = await repositories.documents.create({
      beneficiaryId: beneficiary.id,
      applicationId,
      category,
      fileName,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
      source,
      attachmentKey,
      status: 'PENDING',
      notes,
      uploadedBy: actor.id,
      uploadedByName: actor.name,
    })

    await auditService.record(actor, {
      action: 'CREATE',
      entityType: 'Document',
      entityId: document.id,
      summary: `Attached ${DOCUMENT_CATEGORY_LABELS[category]} (${document.code}) to ${beneficiary.fullName} (${beneficiary.code})`,
    })
    return document
  },

  async updateMetadata(
    id: UUID,
    input: { category?: DocumentCategory; fileName?: string; notes?: string | null },
    actor: Actor,
  ): Promise<BeneficiaryDocument> {
    requirePermission(actor, 'documents.manage', 'edit document metadata')
    const existing = await repositories.documents.findById(id)
    if (!existing) throw new ServiceError('This document no longer exists.')
    await assertDocumentAccess(actor, existing)

    const updated = await repositories.documents.update(id, {
      category: input.category ? validateCategory(input.category) : undefined,
      fileName: input.fileName !== undefined ? validateFileName(input.fileName) : undefined,
      notes: input.notes !== undefined ? validateNotes(input.notes) : undefined,
    })
    await auditService.record(actor, {
      action: 'UPDATE',
      entityType: 'Document',
      entityId: updated.id,
      summary: `Updated document metadata for ${updated.code} (${updated.fileName})`,
    })
    return updated
  },

  async review(
    id: UUID,
    status: Extract<DocumentStatus, 'VERIFIED' | 'REJECTED'>,
    notes: string | undefined,
    actor: Actor,
  ): Promise<BeneficiaryDocument> {
    requirePermission(actor, 'documents.verify', 'verify documents')
    const existing = await repositories.documents.findById(id)
    if (!existing) throw new ServiceError('This document no longer exists.')
    const cleanNotes = (notes ?? '').trim()
    if (status === 'REJECTED' && cleanNotes.length < 4) {
      throw new ServiceError('Add a short reason before rejecting a document.')
    }
    const now = new Date().toISOString()
    const updated = await repositories.documents.update(id, {
      status,
      notes: cleanNotes || existing.notes,
      reviewedAt: now,
      reviewedBy: actor.id,
      reviewedByName: actor.name,
    })
    await auditService.record(actor, {
      action: 'STATUS_CHANGE',
      entityType: 'Document',
      entityId: updated.id,
      summary: `${status === 'VERIFIED' ? 'Verified' : 'Rejected'} document ${updated.code} (${DOCUMENT_CATEGORY_LABELS[updated.category]})${cleanNotes ? ` — ${cleanNotes}` : ''}`,
    })

    const beneficiary = await repositories.beneficiaries.findById(updated.beneficiaryId)
    if (beneficiary?.userId) {
      await dispatchNotification({
        userId: beneficiary.userId,
        category: 'APPLICATION_UPDATE',
        title: `Document ${DOCUMENT_STATUS_META[status].label.toLowerCase()}`,
        message: `${DOCUMENT_CATEGORY_LABELS[updated.category]} (${updated.fileName}) was ${DOCUMENT_STATUS_META[status].label.toLowerCase()} during review.`,
        severity: status === 'VERIFIED' ? 'SUCCESS' : 'WARNING',
        href: '/portal',
        related: {
          type: 'APPLICATION',
          id: updated.applicationId ?? null,
          label: updated.code,
          href: '/portal',
        },
        source: 'document:review',
      })
    }
    return updated
  },

  async remove(id: UUID, actor: Actor): Promise<void> {
    requirePermission(actor, 'documents.manage', 'remove documents')
    const existing = await repositories.documents.findById(id)
    if (!existing) throw new ServiceError('This document no longer exists.')
    await assertDocumentAccess(actor, existing)
    await repositories.documents.delete(id)
    await auditService.record(actor, {
      action: 'DELETE',
      entityType: 'Document',
      entityId: id,
      summary: `Removed document ${existing.code} (${existing.fileName})`,
    })
  },
}
