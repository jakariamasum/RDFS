import { z } from 'zod'

import {
  DAMAGE_CATEGORIES,
  DAMAGE_LEVELS,
  DISASTER_TYPES,
  DISPLACEMENT_STATUSES,
  GENDERS,
  HOUSING_CONDITIONS,
} from '@/lib/types'
import { bdPhoneSchema, dateInputSchema, locationFormSchema } from './common'

const dateOfBirthSchema = dateInputSchema.refine((value) => {
  const dob = new Date(`${value}T00:00:00.000Z`)
  const age = (Date.now() - dob.getTime()) / (365.25 * 24 * 60 * 60 * 1000)
  return age >= 18 && age <= 110
}, 'Head of household must be between 18 and 110 years old')

const photographUrlSchema = z
  .string()
  .max(900_000, 'Photograph is too large — use one of the demo portraits')
  .nullable()
  .optional()

export const beneficiaryFormSchema = z
  .object({
    fullName: z.string().trim().min(3, 'Enter the full name').max(100),
    fatherName: z.string().trim().min(3, "Enter the father's name").max(100),
    motherName: z.string().trim().min(3, "Enter the mother's name").max(100),
    nid: z
      .string()
      .trim()
      .refine((value) => !value || /^(\d{10}|\d{13}|\d{17})$/.test(value), 'NID must be 10, 13 or 17 digits'),
    birthRegistrationNumber: z
      .string()
      .trim()
      .refine((value) => !value || /^\d{10,20}$/.test(value), 'Birth registration number must be 10–20 digits'),
    phone: bdPhoneSchema,
    gender: z.enum(GENDERS),
    dateOfBirth: dateOfBirthSchema,
    photographUrl: photographUrlSchema,
    householdSize: z
      .number('Enter household size')
      .int('Enter a whole number')
      .min(1, 'Household size must be at least 1')
      .max(30, 'Household size cannot exceed 30'),
    childrenCount: z
      .number('Enter the number of children')
      .int('Enter a whole number')
      .min(0, 'Cannot be negative')
      .max(30, 'Cannot exceed household size'),
    elderlyCount: z
      .number('Enter the number of elderly members')
      .int('Enter a whole number')
      .min(0, 'Cannot be negative')
      .max(20, 'Cannot exceed household size'),
    disabilityCount: z
      .number('Enter the number of persons with disabilities')
      .int('Enter a whole number')
      .min(0, 'Cannot be negative')
      .max(20, 'Cannot exceed household size'),
    monthlyIncomeBdt: z
      .number('Enter monthly income')
      .min(0, 'Income cannot be negative')
      .max(1_000_000, 'Income looks unrealistic'),
    occupation: z.string().trim().min(2, 'Enter an occupation').max(80),
    housingCondition: z.enum(HOUSING_CONDITIONS, { message: 'Select the housing condition' }),
    location: locationFormSchema,
    detailedAddress: z
      .string()
      .trim()
      .min(6, 'Enter the house, road or landmark')
      .max(250, 'Keep the address under 250 characters'),
    disasterType: z.enum(DISASTER_TYPES, { message: 'Select the disaster type' }),
    damageCategory: z.enum(DAMAGE_CATEGORIES, { message: 'Select the damage category' }),
    houseDamage: z.enum(DAMAGE_LEVELS, { message: 'Select the house damage level' }),
    livelihoodDamage: z.enum(DAMAGE_LEVELS, { message: 'Select the livelihood damage level' }),
    displacementStatus: z.enum(DISPLACEMENT_STATUSES, { message: 'Select the displacement status' }),
    disasterDescription: z
      .string()
      .trim()
      .min(10, 'Describe how the disaster affected the household')
      .max(600, 'Keep the description under 600 characters'),
    notes: z
      .string()
      .trim()
      .max(600, 'Keep notes under 600 characters')
      .optional()
      .or(z.literal('')),
  })
  .superRefine((value, ctx) => {
    if (!value.nid && !value.birthRegistrationNumber) {
      ctx.addIssue({
        code: 'custom',
        path: ['nid'],
        message: 'Enter an NID or birth registration number',
      })
    }
    if (value.childrenCount > value.householdSize) {
      ctx.addIssue({
        code: 'custom',
        path: ['childrenCount'],
        message: 'Children cannot exceed total household size',
      })
    }
    if (value.elderlyCount > value.householdSize) {
      ctx.addIssue({
        code: 'custom',
        path: ['elderlyCount'],
        message: 'Elderly members cannot exceed total household size',
      })
    }
    if (value.childrenCount + value.elderlyCount > value.householdSize - 1) {
      ctx.addIssue({
        code: 'custom',
        path: ['childrenCount'],
        message: 'Children plus elderly members cannot exceed the household besides the head',
      })
    }
    if (value.disabilityCount > value.householdSize) {
      ctx.addIssue({
        code: 'custom',
        path: ['disabilityCount'],
        message: 'Persons with disabilities cannot exceed total household size',
      })
    }
  })

export type BeneficiaryFormValues = z.infer<typeof beneficiaryFormSchema>

export function emptyBeneficiaryFormValues(): BeneficiaryFormValues {
  return {
    fullName: '',
    fatherName: '',
    motherName: '',
    nid: '',
    birthRegistrationNumber: '',
    phone: '',
    gender: 'FEMALE',
    dateOfBirth: '1985-01-01',
    photographUrl: null,
    householdSize: 4,
    childrenCount: 2,
    elderlyCount: 0,
    disabilityCount: 0,
    monthlyIncomeBdt: 5000,
    occupation: '',
    housingCondition: 'OWNED_KATCHA',
    location: {
      division: 'Dhaka',
      district: 'Dhaka',
      upazila: 'Savar',
      union: 'Savar',
      ward: '01',
      village: '',
    },
    detailedAddress: '',
    disasterType: 'FLOOD',
    damageCategory: 'MODERATE',
    houseDamage: 'PARTIAL',
    livelihoodDamage: 'PARTIAL',
    displacementStatus: 'NOT_DISPLACED',
    disasterDescription: '',
    notes: '',
  }
}
