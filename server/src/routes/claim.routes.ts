import { Router } from 'express';
import { createClaimSchema, respondClaimSchema } from '@isoli/shared';
import {
  createClaimController,
  getClaimController,
  listMyClaimsController,
  listReceivedClaimsController,
  respondClaimController,
  withdrawClaimController,
} from '../controllers/claim.controller';
import { unreadMessageCountController } from '../controllers/message.controller';
import { validateBody } from '../middleware/validate';
import { asyncHandler } from '../utils/errors';

export const claimRouter = Router();

claimRouter.get('/mine', asyncHandler(listMyClaimsController));
claimRouter.get('/received', asyncHandler(listReceivedClaimsController));
claimRouter.get('/unread-messages-count', asyncHandler(unreadMessageCountController));
claimRouter.get('/:id', asyncHandler(getClaimController));
claimRouter.post('/', validateBody(createClaimSchema), asyncHandler(createClaimController));
claimRouter.post(
  '/:id/respond',
  validateBody(respondClaimSchema),
  asyncHandler(respondClaimController)
);
claimRouter.post('/:id/withdraw', asyncHandler(withdrawClaimController));
