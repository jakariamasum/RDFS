import { z } from 'zod'

import {
  CAMPAIGN_CATEGORIES,
  DISASTER_TYPES,
  PRIORITIES,
} from '@/lib/types'
import { dateInputSchema } from './common'

export const campaignLocationSchema = z.object({
  division: z.string().min(1, 'Select a division'),
  district: z.string().min(1, 'Select a district'),
  upazila: z.string().min(1, 'Select an upazila'),
  union: z.string().min(1, 'Select a union'),
})

export const eligibilityRulesFormSchema = z
  .object({
    maxMonthlyIncomeBdt: z
      .number('Enter the monthly income ceiling')
      .int('Enter a whole number')
      .min(1000, 'Income ceiling must be at least Tk 1,000')
      .max(100000, 'Income ceiling cannot exceed Tk 1,00,000'),
    requireVerifiedHousehold: z.boolean(),
    requireApprovedApplication: z.boolean(),
    excludeOpenFraudAlerts: z.boolean(),
    requireAffectedArea: z.boolean(),
    requireVerifiedApplication: z.boolean(),
    requireRequiredDocuments: z.boolean(),
    requireNoConfirmedDuplicate: z.boolean(),
    minHouseholdSize: z
      .number('Enter the minimum household size')
      .int('Enter a whole number')
      .min(1, 'Minimum household size is 1')
      .max(50, 'Household size cannot exceed 50 members'),
    maxHouseholdSize: z
      .number('Enter the maximum household size')
      .int('Enter a whole number')
      .min(1, 'Maximum household size is 1')
      .max(50, 'Household size cannot exceed 50 members'),
  })
  .refine((data) => data.minHouseholdSize <= data.maxHouseholdSize, {
    message: 'Maximum household size must be at least the minimum',
    path: ['maxHouseholdSize'],
  })

export type EligibilityRulesFormValues = z.infer<typeof eligibilityRulesFormSchema>

export const campaignFormSchema = z
  .object({
    title: z.string().trim().min(6, 'Title must be at least 6 characters').max(120),
    description: z
      .string()
      .trim()
      .min(20, 'Describe the objective in at least 20 characters')
      .max(1200, 'Keep the description under 1200 characters'),
    disasterType: z.enum(DISASTER_TYPES),
    category: z.enum(CAMPAIGN_CATEGORIES),
    priority: z.enum(PRIORITIES),
    startDate: dateInputSchema,
    endDate: dateInputSchema,
    targetBeneficiaries: z
      .number('Enter the target number of households')
      .int('Enter a whole number')
      .min(10, 'Target at least 10 households')
      .max(500000, 'Target cannot exceed 500,000 households'),
    budgetBdt: z
      .number('Enter the campaign budget')
      .min(10000, 'Budget must be at least Tk 10,000')
      .max(5_000_000_000, 'Budget cannot exceed Tk 500 crore'),
    coordinatorId: z.string().min(1, 'Select a campaign coordinator'),
    assignedOfficerIds: z.array(z.string()),
    location: campaignLocationSchema,
    affectedWards: z.array(z.string()).min(1, 'Select at least one affected ward'),
    affectedVillages: z
      .array(
        z
          .string()
          .trim()
          .min(2, 'Village name must be at least 2 characters')
          .max(80, 'Village name is too long'),
      )
      .min(1, 'Add at least one affected village'),
    eligibilityRules: eligibilityRulesFormSchema,
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: 'End date must be on or after the start date',
    path: ['endDate'],
  })

export type CampaignFormValues = z.infer<typeof campaignFormSchema>
