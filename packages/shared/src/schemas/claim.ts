import { z } from 'zod';

export const claimStatusEnum = z.enum([
  'PENDING',
  'ACCEPTED',
  'REJECTED',
  'WITHDRAWN',
  'COMPLETED',
]);

export const createClaimSchema = z.object({
  reportId: z.string().min(1, 'Report ID is required'),
  proofDescription: z
    .string()
    .trim()
    .min(10, 'Please provide at least 10 characters of private identifying details')
    .max(2000, 'Proof description must not exceed 2000 characters'),
});

export const respondClaimSchema = z.object({
  decision: z.enum(['ACCEPTED', 'REJECTED']),
  note: z.string().trim().max(500).optional(),
});

export const sendMessageSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, 'Message cannot be empty')
    .max(2000, 'Message must not exceed 2000 characters'),
});

export type CreateClaimInput = z.infer<typeof createClaimSchema>;
export type RespondClaimInput = z.infer<typeof respondClaimSchema>;
export type SendMessageInput = z.infer<typeof sendMessageSchema>;
