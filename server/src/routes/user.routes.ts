import { Router } from 'express';
import { updateProfileSchema } from '@isoli/shared';
import { getMeController, updateMeController } from '../controllers/user.controller';
import { requireAuth } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { asyncHandler } from '../utils/errors';

export const userRouter = Router();

userRouter.get('/me', requireAuth, asyncHandler(getMeController));
userRouter.patch(
  '/me',
  requireAuth,
  validateBody(updateProfileSchema),
  asyncHandler(updateMeController)
);
