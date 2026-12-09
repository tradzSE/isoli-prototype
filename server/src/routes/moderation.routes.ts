import { Router } from 'express';
import {
  createModerationReportSchema,
  reviewModerationReportSchema,
} from '@isoli/shared';
import {
  createModerationReportController,
  listModerationReportsController,
  reviewModerationReportController,
} from '../controllers/moderation.controller';
import { requireAuth, requireRole } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { asyncHandler } from '../utils/errors';

export const moderationRouter = Router();

moderationRouter.use(requireAuth);

moderationRouter.post(
  '/',
  validateBody(createModerationReportSchema),
  asyncHandler(createModerationReportController)
);
moderationRouter.get('/', requireRole('ADMIN'), asyncHandler(listModerationReportsController));
moderationRouter.post(
  '/:id/review',
  requireRole('ADMIN'),
  validateBody(reviewModerationReportSchema),
  asyncHandler(reviewModerationReportController)
);
