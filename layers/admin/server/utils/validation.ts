import { z } from 'zod'

/**
 * Email validation schema
 */
const emailSchema = z.string().email('Invalid email format').min(5).max(255)

/**
 * Schema for church submission data
 */
export const ChurchSubmissionSchema = z.object({
  name: z.string().min(3, 'Name must be at least 3 characters').max(200, 'Name too long').trim(),
  address: z.string().min(10, 'Address must be at least 10 characters').max(500, 'Address too long').trim(),
  jurisdiction: z.string().min(2, 'Jurisdiction is required').max(200).trim(),
  responsibleEmail: emailSchema,
  schedules: z.string().max(1000).trim().optional().nullable(),
  description: z.string().max(2000).trim().optional().nullable(),
  pastors: z.string().max(500).trim().optional().nullable(),
  website: z.string().optional().nullable(),
  instagram: z.string().optional().nullable(),
  youtube: z.string().optional().nullable(),
  spotify: z.string().optional().nullable(),
})
