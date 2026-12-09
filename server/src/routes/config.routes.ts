import { Router } from 'express';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import { requireAuth } from '../middleware/auth';
import { asyncHandler } from '../utils/errors';

export const configRouter = Router();

configRouter.get(
  '/public',
  requireAuth,
  asyncHandler(async (_req, res) => {
    const handoverLocations = await prisma.handoverLocation.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        description: true,
        imageUrl: true,
        latitude: true,
        longitude: true,
      },
    });

    res.status(200).json({
      mapTileUrl: env.MAP_TILE_URL,
      defaultCenter: {
        latitude: 15.7354,
        longitude: 120.9317,
      },
      handoverLocations,
    });
  })
);
