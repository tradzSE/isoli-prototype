import { z } from 'zod';

export const createItemTagSchema = z.object({
  contactInfo: z
    .string()
    .trim()
    .min(3, 'Contact info is required (e.g. phone number, Messenger, or email)')
    .max(120),
  itemName: z.string().trim().max(120).optional(),
  categoryName: z.string().trim().max(80).optional(),
  note: z.string().trim().max(300).optional(),
});

export const updateItemTagSchema = z.object({
  contactInfo: z
    .string()
    .trim()
    .min(3, 'Contact info must be at least 3 characters')
    .max(120)
    .optional(),
  itemName: z.string().trim().max(120).optional(),
  categoryName: z.string().trim().max(80).optional(),
  note: z.string().trim().max(300).optional(),
});
