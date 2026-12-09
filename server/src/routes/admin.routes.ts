import { Router } from 'express';
import { z } from 'zod';
import {
  createCategoryController,
  getStatsController,
  listAdminCategoriesController,
  listAuditLogsController,
  listUsersController,
  toggleCategoryController,
  updateUserStatusController,
} from '../controllers/admin.controller';
import { requireAuth, requireRole } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { asyncHandler } from '../utils/errors';

export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole('ADMIN'));

adminRouter.get('/stats', asyncHandler(getStatsController));
adminRouter.get('/users', asyncHandler(listUsersController));
adminRouter.patch(
  '/users/:id/status',
  validateBody(
    z.object({
      status: z.enum(['ACTIVE', 'RESTRICTED', 'SUSPENDED']),
      reason: z.string().trim().max(500).optional(),
    })
  ),
  asyncHandler(updateUserStatusController)
);

adminRouter.get('/categories', asyncHandler(listAdminCategoriesController));
adminRouter.post(
  '/categories',
  validateBody(
    z.object({
      name: z.string().trim().min(2).max(80),
      description: z.string().trim().max(255).optional(),
    })
  ),
  asyncHandler(createCategoryController)
);
adminRouter.patch(
  '/categories/:id',
  validateBody(z.object({ isActive: z.boolean() })),
  asyncHandler(toggleCategoryController)
);

adminRouter.get('/audit-logs', asyncHandler(listAuditLogsController));
