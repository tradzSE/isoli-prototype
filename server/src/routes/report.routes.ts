import { Router } from 'express';
import { createReportSchema, updateReportSchema } from '@isoli/shared';
import {
  adminRemoveReportController,
  closeReportController,
  createReportController,
  deleteReportController,
  getReportController,
  listReportsController,
  updateReportController,
} from '../controllers/report.controller';
import { requireAuth, requireRole } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { asyncHandler } from '../utils/errors';

export const reportRouter = Router();

reportRouter.use(requireAuth);

reportRouter.get('/', asyncHandler(listReportsController));
reportRouter.get('/:id', asyncHandler(getReportController));
reportRouter.post('/', validateBody(createReportSchema), asyncHandler(createReportController));
reportRouter.patch('/:id', validateBody(updateReportSchema), asyncHandler(updateReportController));
reportRouter.post('/:id/close', asyncHandler(closeReportController));
reportRouter.delete('/:id', asyncHandler(deleteReportController));
reportRouter.post(
  '/:id/remove',
  requireRole('ADMIN'),
  asyncHandler(adminRemoveReportController)
);
