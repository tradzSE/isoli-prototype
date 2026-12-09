import { Router } from 'express';
import { prisma } from '../config/prisma';
import { asyncHandler } from '../utils/errors';

export const healthRouter = Router();

healthRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({
      status: 'ok',
      service: 'isoli-server',
      database: 'connected',
      timestamp: new Date().toISOString(),
    });
  })
);
