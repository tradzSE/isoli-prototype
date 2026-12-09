import type { Request, Response } from 'express';
import { AppError } from '../utils/errors';
import {
  createItemTag,
  deleteItemTag,
  getItemTagByToken,
  listMyItemTags,
  updateItemTag,
} from '../services/itemTag.service';

export async function listMyItemTagsController(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  const tags = await listMyItemTags(req.user.id);
  res.status(200).json({ tags });
}

export async function createItemTagController(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  const tag = await createItemTag(req.user.id, req.body);
  res.status(201).json({ tag });
}

export async function updateItemTagController(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  const tag = await updateItemTag(String(req.params.id), req.user.id, req.body);
  res.status(200).json({ tag });
}

export async function deleteItemTagController(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  await deleteItemTag(String(req.params.id), req.user.id);
  res.status(200).json({ deleted: true });
}

export async function scanItemTagController(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  const tag = await getItemTagByToken(String(req.params.token));
  res.status(200).json({ tag });
}
