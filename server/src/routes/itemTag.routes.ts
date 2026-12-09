import { Router } from 'express';
import { createItemTagSchema, updateItemTagSchema } from '@isoli/shared';
import {
  createItemTagController,
  deleteItemTagController,
  listMyItemTagsController,
  scanItemTagController,
  updateItemTagController,
} from '../controllers/itemTag.controller';
import { requireAuth } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { asyncHandler } from '../utils/errors';

export const itemTagRouter = Router();

itemTagRouter.use(requireAuth);

itemTagRouter.get('/mine', asyncHandler(listMyItemTagsController));
itemTagRouter.post('/', validateBody(createItemTagSchema), asyncHandler(createItemTagController));
itemTagRouter.patch('/:id', validateBody(updateItemTagSchema), asyncHandler(updateItemTagController));
itemTagRouter.delete('/:id', asyncHandler(deleteItemTagController));
itemTagRouter.get('/scan/:token', asyncHandler(scanItemTagController));
