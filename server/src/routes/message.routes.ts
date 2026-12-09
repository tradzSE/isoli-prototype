import { Router } from 'express';
import { sendMessageSchema } from '@isoli/shared';
import {
  deleteChatController,
  listMessagesController,
  markMessagesReadController,
  sendMessageController,
} from '../controllers/message.controller';
import { messageRateLimiter } from '../middleware/rateLimit';
import { validateBody } from '../middleware/validate';
import { asyncHandler } from '../utils/errors';

export const messageRouter = Router();

messageRouter.get('/:claimId/messages', asyncHandler(listMessagesController));
messageRouter.post(
  '/:claimId/messages',
  messageRateLimiter,
  validateBody(sendMessageSchema),
  asyncHandler(sendMessageController)
);
messageRouter.post('/:claimId/messages/read', asyncHandler(markMessagesReadController));
messageRouter.delete('/:claimId/messages', asyncHandler(deleteChatController));
