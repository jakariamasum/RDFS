import type {
  Application,
  ApplicationAddressInfo,
  ApplicationDisasterInfo,
  ApplicationHouseholdInfo,
  ApplicationPersonalInfo,
  Beneficiary,
  BeneficiaryDocument,
} from '@/lib/types'
import { toDateInputValue } from '@/lib/utils/format'
import type { ApplicationFormValues } from '@/lib/validations/application'
import type { BeneficiaryFormValues } from '@/lib/validations/beneficiary'

export function personalFromBeneficiary(beneficiary: Beneficiary): ApplicationPersonalInfo {
  return {
    fullName: beneficiary.fullName,
    fatherName: beneficiary.fatherName,
    motherName: beneficiary.motherName,
    dateOfBirth: beneficiary.dateOfBirth,
    gender: beneficiary.gender,
    phone: beneficiary.phone,
    nid: beneficiary.nid,
    birthRegistrationNumber: beneficiary.birthRegistrationNumber,
    photographUrl: beneficiary.photographUrl,
  }
}

export function householdFromBeneficiary(beneficiary: Beneficiary): ApplicationHouseholdInfo {
  return {
    householdSize: beneficiary.householdSize,
    childrenCount: beneficiary.childrenCount,
    elderlyCount: beneficiary.elderlyCount,
    disabilityCount: beneficiary.disabilityCount,
    occupation: beneficiary.occupation,
    monthlyIncomeBdt: beneficiary.monthlyIncomeBdt,
    housingCondition: beneficiary.housingCondition,
  }
}

export function addressFromBeneficiary(beneficiary: Beneficiary): ApplicationAddressInfo {
  return { ...beneficiary.location, detailedAddress: beneficiary.detailedAddress }
}

export function disasterFromBeneficiary(beneficiary: Beneficiary): ApplicationDisasterInfo {
  return {
    disasterType: beneficiary.disasterType,
    damageCategory: beneficiary.damageCategory,
    houseDamage: beneficiary.houseDamage,
    livelihoodDamage: beneficiary.livelihoodDamage,
    displacementStatus: beneficiary.displacementStatus,
    description: beneficiary.disasterDescription,
  }
}

export function beneficiaryToFormValues(beneficiary: Beneficiary): BeneficiaryFormValues {
  return {
    fullName: beneficiary.fullName,
    fatherName: beneficiary.fatherName,
    motherName: beneficiary.motherName,
    nid: beneficiary.nid,
    birthRegistrationNumber: beneficiary.birthRegistrationNumber,
    phone: beneficiary.phone,
    gender: beneficiary.gender,
    dateOfBirth: toDateInputValue(beneficiary.dateOfBirth),
    photographUrl: beneficiary.photographUrl,
    householdSize: beneficiary.householdSize,
    childrenCount: beneficiary.childrenCount,
    elderlyCount: beneficiary.elderlyCount,
    disabilityCount: beneficiary.disabilityCount,
    monthlyIncomeBdt: beneficiary.monthlyIncomeBdt,
    occupation: beneficiary.occupation,
    housingCondition: beneficiary.housingCondition,
    location: { ...beneficiary.location },
    detailedAddress: beneficiary.detailedAddress,
    disasterType: beneficiary.disasterType,
    damageCategory: beneficiary.damageCategory,
    houseDamage: beneficiary.houseDamage,
    livelihoodDamage: beneficiary.livelihoodDamage,
    displacementStatus: beneficiary.displacementStatus,
    disasterDescription: beneficiary.disasterDescription,
    notes: beneficiary.notes,
  }
}

export function applicationToFormValues(
  application: Application,
  documents: BeneficiaryDocument[],
): ApplicationFormValues {
  return {
    beneficiaryMode: 'existing',
    beneficiaryId: application.beneficiaryId,
    personal: {
      fullName: application.personal.fullName,
      fatherName: application.personal.fatherName,
      motherName: application.personal.motherName,
      dateOfBirth: toDateInputValue(application.personal.dateOfBirth),
      gender: application.personal.gender,
      phone: application.personal.phone,
      nid: application.personal.nid,
      birthRegistrationNumber: application.personal.birthRegistrationNumber,
      photographUrl: application.personal.photographUrl,
    },
    household: { ...application.household },
    address: { ...application.address },
    disaster: {
      campaignId: application.campaignId,
      disasterType: application.disaster.disasterType,
      damageCategory: application.disaster.damageCategory,
      houseDamage: application.disaster.houseDamage,
      livelihoodDamage: application.disaster.livelihoodDamage,
      displacementStatus: application.disaster.displacementStatus,
      description: application.disaster.description,
    },
    documents: documents.map((document) => ({
      tempId: `existing:${document.id}`,
      category: document.category,
      fileName: document.fileName,
      mimeType: document.mimeType,
      sizeBytes: document.sizeBytes,
      source: document.source,
      attachmentKey: document.attachmentKey,
      notes: document.notes ?? '',
    })),
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

const DOCUMENT_PREVIEW_PATHS: Record<string, string> = {
  'nid-card': '/demo/documents/nid-card.png',
  'birth-certificate': '/demo/documents/birth-certificate.png',
  'income-certificate': '/demo/documents/income-certificate.png',
  'house-damage': '/demo/documents/house-damage.png',
  'land-record': '/demo/documents/land-record.png',
}

export function documentPreviewPath(attachmentKey: string): string | null {
  return DOCUMENT_PREVIEW_PATHS[attachmentKey] ?? null
}
