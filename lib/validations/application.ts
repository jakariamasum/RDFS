import { z } from 'zod'

import {
  DAMAGE_CATEGORIES,
  DAMAGE_LEVELS,
  DISASTER_TYPES,
  DISPLACEMENT_STATUSES,
  DOCUMENT_CATEGORIES,
  DOCUMENT_SOURCES,
  GENDERS,
  HOUSING_CONDITIONS,
} from '@/lib/types'
import { bdPhoneSchema, dateInputSchema, locationFormSchema } from './common'

const dateOfBirthSchema = dateInputSchema.refine((value) => {
  const dob = new Date(`${value}T00:00:00.000Z`)
  const age = (Date.now() - dob.getTime()) / (365.25 * 24 * 60 * 60 * 1000)
  return age >= 18 && age <= 110
}, 'Applicant must be between 18 and 110 years old')

export const applicationDocumentDraftSchema = z.object({
  tempId: z.string().min(1),
  category: z.enum(DOCUMENT_CATEGORIES),
  fileName: z.string().trim().min(1, 'File name is required').max(160),
  mimeType: z.string().trim().min(1).max(100),
  sizeBytes: z.number().int().nonnegative().max(20 * 1024 * 1024),
  source: z.enum(DOCUMENT_SOURCES),
  attachmentKey: z.string().min(1).max(80),
  notes: z.string().trim().max(300).optional().or(z.literal('')),
})

export type ApplicationDocumentDraft = z.infer<typeof applicationDocumentDraftSchema>

export const applicationFormSchema = z
  .object({
    beneficiaryMode: z.enum(['new', 'existing']),
    beneficiaryId: z.string().optional().or(z.literal('')),
    personal: z.object({
      fullName: z.string().trim().min(3, 'Enter the full name').max(100),
      fatherName: z.string().trim().min(3, "Enter the father's name").max(100),
      motherName: z.string().trim().min(3, "Enter the mother's name").max(100),
      dateOfBirth: dateOfBirthSchema,
      gender: z.enum(GENDERS),
      phone: bdPhoneSchema,
      nid: z
        .string()
        .trim()
        .refine((value) => !value || /^(\d{10}|\d{13}|\d{17})$/.test(value), 'NID must be 10, 13 or 17 digits'),
      birthRegistrationNumber: z
        .string()
        .trim()
        .refine((value) => !value || /^\d{10,20}$/.test(value), 'Birth registration number must be 10–20 digits'),
      photographUrl: z.string().max(900_000).nullable().optional(),
    }),
    household: z.object({
      householdSize: z
        .number('Enter household size')
        .int('Enter a whole number')
        .min(1, 'Household size must be at least 1')
        .max(30, 'Household size cannot exceed 30'),
      childrenCount: z
        .number('Enter the number of children')
        .int('Enter a whole number')
        .min(0, 'Cannot be negative')
        .max(30),
      elderlyCount: z
        .number('Enter the number of elderly members')
        .int('Enter a whole number')
        .min(0, 'Cannot be negative')
        .max(20),
      disabilityCount: z
        .number('Enter the number of persons with disabilities')
        .int('Enter a whole number')
        .min(0, 'Cannot be negative')
        .max(20),
      occupation: z.string().trim().min(2, 'Enter an occupation').max(80),
      monthlyIncomeBdt: z
        .number('Enter monthly income')
        .min(0, 'Income cannot be negative')
        .max(1_000_000, 'Income looks unrealistic'),
      housingCondition: z.enum(HOUSING_CONDITIONS, { message: 'Select the housing condition' }),
    }),
    address: locationFormSchema.extend({
      detailedAddress: z
        .string()
        .trim()
        .min(6, 'Enter the house, road or landmark')
        .max(250, 'Keep the address under 250 characters'),
    }),
    disaster: z.object({
      campaignId: z.string().min(1, 'Select the relief campaign'),
      disasterType: z.enum(DISASTER_TYPES, { message: 'Select the disaster type' }),
      damageCategory: z.enum(DAMAGE_CATEGORIES, { message: 'Select the damage category' }),
      houseDamage: z.enum(DAMAGE_LEVELS, { message: 'Select the house damage level' }),
      livelihoodDamage: z.enum(DAMAGE_LEVELS, { message: 'Select the livelihood damage level' }),
      displacementStatus: z.enum(DISPLACEMENT_STATUSES, { message: 'Select the displacement status' }),
      description: z
        .string()
        .trim()
        .min(10, 'Describe how the disaster affected the household')
        .max(600, 'Keep the description under 600 characters'),
    }),
    documents: z
      .array(applicationDocumentDraftSchema)
      .max(12, 'Attach up to 12 documents'),
  })
  .superRefine((value, ctx) => {
    if (!value.personal.nid && !value.personal.birthRegistrationNumber) {
      ctx.addIssue({
        code: 'custom',
        path: ['personal', 'nid'],
        message: 'Enter an NID or birth registration number',
      })
    }
    if (value.beneficiaryMode === 'existing' && !value.beneficiaryId) {
      ctx.addIssue({
        code: 'custom',
        path: ['beneficiaryId'],
        message: 'Select the existing beneficiary record',
      })
    }
    const household = value.household
    if (household.childrenCount > household.householdSize) {
      ctx.addIssue({
        code: 'custom',
        path: ['household', 'childrenCount'],
        message: 'Children cannot exceed total household size',
      })
    }
    if (household.elderlyCount > household.householdSize) {
      ctx.addIssue({
        code: 'custom',
        path: ['household', 'elderlyCount'],
        message: 'Elderly members cannot exceed total household size',
      })
    }
    if (household.childrenCount + household.elderlyCount > household.householdSize - 1) {
      ctx.addIssue({
        code: 'custom',
        path: ['household', 'childrenCount'],
        message: 'Children plus elderly members cannot exceed the household besides the head',
      })
    }
    if (household.disabilityCount > household.householdSize) {
      ctx.addIssue({
        code: 'custom',
        path: ['household', 'disabilityCount'],
        message: 'Persons with disabilities cannot exceed total household size',
      })
    }
  })

export type ApplicationFormValues = z.infer<typeof applicationFormSchema>

export const APPLICATION_STEPS = [
  { key: 'personal', title: 'Personal details', short: 'Personal' },
  { key: 'household', title: 'Household details', short: 'Household' },
  { key: 'address', title: 'Address', short: 'Address' },
  { key: 'disaster', title: 'Disaster impact', short: 'Disaster' },
  { key: 'documents', title: 'Supporting documents', short: 'Documents' },
  { key: 'review', title: 'Review & submit', short: 'Review' },
] as const

export type ApplicationStepKey = (typeof APPLICATION_STEPS)[number]['key']

/** Root-based field names so react-hook-form can validate one step at a time. */
export const APPLICATION_STEP_FIELDS: Record<ApplicationStepKey, readonly string[]> = {
  personal: [
    'beneficiaryMode',
    'beneficiaryId',
    'personal.fullName',
    'personal.fatherName',
    'personal.motherName',
    'personal.dateOfBirth',
    'personal.gender',
    'personal.phone',
    'personal.nid',
    'personal.birthRegistrationNumber',
    'personal.photographUrl',
  ],
  household: [
    'household.householdSize',
    'household.childrenCount',
    'household.elderlyCount',
    'household.disabilityCount',
    'household.occupation',
    'household.monthlyIncomeBdt',
    'household.housingCondition',
  ],
  address: [
    'address.division',
    'address.district',
    'address.upazila',
    'address.union',
    'address.ward',
    'address.village',
    'address.detailedAddress',
  ],
  disaster: [
    'disaster.campaignId',
    'disaster.disasterType',
    'disaster.damageCategory',
    'disaster.houseDamage',
    'disaster.livelihoodDamage',
    'disaster.displacementStatus',
    'disaster.description',
  ],
  documents: ['documents'],
  review: [
    'beneficiaryMode',
    'beneficiaryId',
    'personal',
    'household',
    'address',
    'disaster',
    'documents',
  ],
}

export function emptyApplicationFormValues(): ApplicationFormValues {
  return {
    beneficiaryMode: 'new',
    beneficiaryId: '',
    personal: {
      fullName: '',
      fatherName: '',
      motherName: '',
      dateOfBirth: '1985-01-01',
      gender: 'FEMALE',
      phone: '',
      nid: '',
      birthRegistrationNumber: '',
      photographUrl: null,
    },
    household: {
      householdSize: 4,
      childrenCount: 2,
      elderlyCount: 0,
      disabilityCount: 0,
      occupation: '',
      monthlyIncomeBdt: 5000,
      housingCondition: 'OWNED_KATCHA',
    },
    address: {
      division: 'Dhaka',
      district: 'Dhaka',
      upazila: 'Savar',
      union: 'Savar',
      ward: '01',
      village: '',
      detailedAddress: '',
    },
    disaster: {
      campaignId: '',
      disasterType: 'FLOOD',
      damageCategory: 'MODERATE',
      houseDamage: 'PARTIAL',
      livelihoodDamage: 'PARTIAL',
      displacementStatus: 'NOT_DISPLACED',
      description: '',
    },
    documents: [],
  }
}
