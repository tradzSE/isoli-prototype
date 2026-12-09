import { Router } from 'express';
import {
  registerPushTokenSchema,
  updateNotificationPrefsSchema,
} from '@isoli/shared';
import {
  deleteAllNotificationsController,
  listNotificationsController,
  markAllNotificationsReadController,
  markNotificationReadController,
  registerPushTokenController,
  updateNotificationPrefsController,
} from '../controllers/notification.controller';
import { requireAuth } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { asyncHandler } from '../utils/errors';

export const notificationRouter = Router();

notificationRouter.use(requireAuth);

notificationRouter.get('/', asyncHandler(listNotificationsController));
notificationRouter.delete('/', asyncHandler(deleteAllNotificationsController));
notificationRouter.post('/read-all', asyncHandler(markAllNotificationsReadController));
notificationRouter.post('/:id/read', asyncHandler(markNotificationReadController));
notificationRouter.post(
  '/push-token',
  validateBody(registerPushTokenSchema),
  asyncHandler(registerPushTokenController)
);
notificationRouter.patch(
  '/preferences',
  validateBody(updateNotificationPrefsSchema),
  asyncHandler(updateNotificationPrefsController)
);
