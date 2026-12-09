import { Router } from 'express';
import { listCategoriesController } from '../controllers/report.controller';
import { requireAuth } from '../middleware/auth';
import { asyncHandler } from '../utils/errors';

export const categoryRouter = Router();

categoryRouter.get('/', requireAuth, asyncHandler(listCategoriesController));
