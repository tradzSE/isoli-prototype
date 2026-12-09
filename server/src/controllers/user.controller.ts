import type { Request, Response } from 'express';
import { toPublicUser, updateUserProfile } from '../services/auth.service';
import { AppError } from '../utils/errors';

export async function getMeController(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  res.status(200).json({ user: toPublicUser(req.user) });
}

export async function updateMeController(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  const user = await updateUserProfile(req.user.id, req.body);
  res.status(200).json({ user });
}
