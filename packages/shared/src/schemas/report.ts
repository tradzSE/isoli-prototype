import { z } from 'zod';

export const reportTypeEnum = z.enum(['LOST', 'FOUND']);
export const reportStatusEnum = z.enum(['ACTIVE', 'CLAIMED', 'RECOVERED', 'CLOSED', 'REMOVED']);

export const createReportSchema = z.object({
  type: reportTypeEnum,
  itemName: z
    .string()
    .trim()
    .min(2, 'Item name must be at least 2 characters')
    .max(120, 'Item name must not exceed 120 characters'),
  categoryId: z.string().min(1, 'Category is required'),
  description: z
    .string()
    .trim()
    .min(5, 'Description must be at least 5 characters')
    .max(2000, 'Description must not exceed 2000 characters'),
  incidentDate: z.string().refine((val) => !Number.isNaN(Date.parse(val)), {
    message: 'Please provide a valid date',
  }),
  locationName: z
    .string()
    .trim()
    .min(2, 'Location name must be at least 2 characters')
    .max(160, 'Location name must not exceed 160 characters'),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  hideExactLocation: z.boolean().optional().default(false),
  photoUrl: z.string().max(500).nullable().optional(),
  photoStorageKey: z.string().max(255).nullable().optional(),
});

export const updateReportSchema = createReportSchema.partial().omit({ type: true });

export const reportQuerySchema = z.object({
  type: reportTypeEnum.optional(),
  status: reportStatusEnum.optional(),
  categoryId: z.string().optional(),
  search: z.string().trim().max(100).optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  mine: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type CreateReportInput = z.infer<typeof createReportSchema>;
export type UpdateReportInput = z.infer<typeof updateReportSchema>;
export type ReportQueryInput = z.infer<typeof reportQuerySchema>;
