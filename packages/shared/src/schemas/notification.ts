import { z } from 'zod';

export const registerPushTokenSchema = z.object({
  token: z.string().trim().min(10, 'Push token is required').max(255),
  platform: z.enum(['android', 'ios', 'web']).default('android'),
});

export const updateNotificationPrefsSchema = z.object({
  emailNotificationsEnabled: z.boolean().optional(),
  pushNotificationsEnabled: z.boolean().optional(),
});

export const createModerationReportSchema = z
  .object({
    targetType: z.enum(['REPORT', 'USER']),
    targetReportId: z.string().min(1).optional(),
    targetUserId: z.string().min(1).optional(),
    reason: z.enum([
      'INAPPROPRIATE_LISTING',
      'MISLEADING_REPORT',
      'SUSPICIOUS_ACCOUNT',
      'HARASSMENT_MISUSE',
    ]),
    explanation: z.string().trim().max(1000).optional(),
  })
  .refine(
    (data) =>
      (data.targetType === 'REPORT' && Boolean(data.targetReportId)) ||
      (data.targetType === 'USER' && Boolean(data.targetUserId)),
    { message: 'Please specify the report or account being reported' }
  );

export const reviewModerationReportSchema = z.object({
  status: z.enum(['REVIEWED', 'ACTION_TAKEN', 'DISMISSED']),
  reviewNote: z.string().trim().max(1000).optional(),
  userAction: z.enum(['NONE', 'RESTRICT', 'SUSPEND']).optional().default('NONE'),
  removeTargetReport: z.boolean().optional().default(false),
});

export type RegisterPushTokenInput = z.infer<typeof registerPushTokenSchema>;
export type UpdateNotificationPrefsInput = z.infer<typeof updateNotificationPrefsSchema>;
export type CreateModerationReportInput = z.infer<typeof createModerationReportSchema>;
export type ReviewModerationReportInput = z.infer<typeof reviewModerationReportSchema>;
