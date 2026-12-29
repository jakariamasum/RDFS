import { z } from 'zod'

export const loginFormSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
})

export type LoginFormValues = z.infer<typeof loginFormSchema>

export const campaignStatusFormSchema = z.object({
  status: z.enum(['DRAFT', 'ACTIVE', 'PAUSED', 'COMPLETED', 'CANCELLED']),
})

export const beneficiaryStatusFormSchema = z.object({
  status: z.enum(['PENDING', 'VERIFIED', 'SUSPENDED', 'REJECTED']),
  note: z.string().trim().max(400).optional(),
})
