import { z } from 'zod'

export const locationFormSchema = z.object({
  division: z.string().min(1, 'Select a division'),
  district: z.string().min(1, 'Select a district'),
  upazila: z.string().min(1, 'Select an upazila'),
  union: z.string().min(1, 'Select a union'),
  ward: z.string().min(1, 'Select a ward'),
  village: z.string().min(2, 'Village is required').max(80),
})

export type LocationFormValues = z.infer<typeof locationFormSchema>

export const bdPhoneSchema = z
  .string()
  .trim()
  .regex(/^01[3-9]\d{8}$/, 'Enter a valid 11-digit Bangladeshi mobile number (e.g. 01712345678)')

export const dateInputSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Select a valid date')
