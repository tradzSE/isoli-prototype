import type { Request, Response } from 'express';
import { AppError } from '../utils/errors';
import {
  createCategoryByAdmin,
  getSystemStats,
  listAllCategoriesForAdmin,
  listAuditLogsForAdmin,
  listUsersForAdmin,
  toggleCategoryByAdmin,
  updateUserStatusByAdmin,
} from '../services/admin.service';

export async function getStatsController(_req: Request, res: Response): Promise<void> {
  const stats = await getSystemStats();
  res.status(200).json({ stats });
}

export async function listUsersController(req: Request, res: Response): Promise<void> {
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : undefined;
  const users = await listUsersForAdmin(search);
  res.status(200).json({ users });
}

export async function updateUserStatusController(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  const user = await updateUserStatusByAdmin(
    String(req.params.id),
    req.user.id,
    req.body.status,
    req.body.reason
  );
  res.status(200).json({ user });
}

export async function listAdminCategoriesController(_req: Request, res: Response): Promise<void> {
  const categories = await listAllCategoriesForAdmin();
  res.status(200).json({ categories });
}

export async function createCategoryController(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  const category = await createCategoryByAdmin(req.user.id, req.body);
  res.status(201).json({ category });
}

export async function toggleCategoryController(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  const category = await toggleCategoryByAdmin(
    String(req.params.id),
    req.user.id,
    Boolean(req.body.isActive)
  );
  res.status(200).json({ category });
}

export async function listAuditLogsController(_req: Request, res: Response): Promise<void> {
  const logs = await listAuditLogsForAdmin();
  res.status(200).json({ logs });
}
