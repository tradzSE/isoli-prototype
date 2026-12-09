import { z } from 'zod';

export const initiateHandoverSchema = z
  .object({
    claimId: z.string().min(1, 'Claim ID is required'),
    handoverLocationId: z.string().min(1).optional(),
    customLocationName: z.string().trim().min(3).max(160).optional(),
    scheduledAt: z
      .string()
      .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid schedule date')
      .optional(),
    notes: z.string().trim().max(500).optional(),
  })
  .refine((data) => Boolean(data.handoverLocationId || data.customLocationName), {
    message: 'Please choose a suggested campus location or specify a safe meeting location',
  });

export const verifyHandoverCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{6}$/, 'Verification code must be 6 alphanumeric characters'),
});

export const disputeHandoverSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(10, 'Please explain the issue (at least 10 characters)')
    .max(1000),
});

export const resolveDisputeSchema = z.object({
  outcome: z.enum(['COMPLETED', 'CANCELLED']),
  resolutionNote: z.string().trim().min(5).max(1000),
});

export const handoverLocationSchema = z.object({
  name: z.string().trim().min(3).max(120),
  description: z.string().trim().max(255).optional(),
  imageUrl: z.string().trim().max(500).optional(),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
  isActive: z.boolean().optional(),
});

export type InitiateHandoverInput = z.infer<typeof initiateHandoverSchema>;
export type VerifyHandoverCodeInput = z.infer<typeof verifyHandoverCodeSchema>;
export type DisputeHandoverInput = z.infer<typeof disputeHandoverSchema>;
export type ResolveDisputeInput = z.infer<typeof resolveDisputeSchema>;
export type HandoverLocationInput = z.infer<typeof handoverLocationSchema>;
