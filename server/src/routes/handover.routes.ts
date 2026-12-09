import { Router } from 'express';
import {
  disputeHandoverSchema,
  handoverLocationSchema,
  initiateHandoverSchema,
  resolveDisputeSchema,
  verifyHandoverCodeSchema,
} from '@isoli/shared';
import {
  confirmHandoverController,
  createHandoverLocationController,
  disputeHandoverController,
  getHandoverByClaimController,
  initiateHandoverController,
  issueFreshHandoverCodeController,
  listDisputedHandoversController,
  listHandoverLocationsController,
  resolveDisputedHandoverController,
  verifyHandoverCodeController,
} from '../controllers/handover.controller';
import { requireAuth, requireRole } from '../middleware/auth';
import { handoverVerifyLimiter } from '../middleware/rateLimit';
import { validateBody } from '../middleware/validate';
import { asyncHandler } from '../utils/errors';

export const handoverRouter = Router();

handoverRouter.use(requireAuth);

handoverRouter.get('/locations', asyncHandler(listHandoverLocationsController));
handoverRouter.post(
  '/locations',
  requireRole('ADMIN'),
  validateBody(handoverLocationSchema),
  asyncHandler(createHandoverLocationController)
);

handoverRouter.get('/disputes', requireRole('ADMIN'), asyncHandler(listDisputedHandoversController));
handoverRouter.post(
  '/:id/resolve',
  requireRole('ADMIN'),
  validateBody(resolveDisputeSchema),
  asyncHandler(resolveDisputedHandoverController)
);

handoverRouter.get('/claim/:claimId', asyncHandler(getHandoverByClaimController));
handoverRouter.post(
  '/',
  validateBody(initiateHandoverSchema),
  asyncHandler(initiateHandoverController)
);
handoverRouter.post('/:id/code', asyncHandler(issueFreshHandoverCodeController));
handoverRouter.post(
  '/:id/verify-code',
  handoverVerifyLimiter,
  validateBody(verifyHandoverCodeSchema),
  asyncHandler(verifyHandoverCodeController)
);
handoverRouter.post('/:id/confirm', asyncHandler(confirmHandoverController));
handoverRouter.post(
  '/:id/dispute',
  validateBody(disputeHandoverSchema),
  asyncHandler(disputeHandoverController)
);
