import type { Request, Response } from 'express';
import { reportQuerySchema } from '@isoli/shared';
import { AppError } from '../utils/errors';
import {
  adminRemoveReport,
  closeReport,
  createReport,
  getReportById,
  listActiveCategories,
  listReports,
  softDeleteReport,
  updateReport,
} from '../services/report.service';

export async function listCategoriesController(_req: Request, res: Response): Promise<void> {
  const categories = await listActiveCategories();
  res.status(200).json({ categories });
}

export async function createReportController(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  const report = await createReport(req.user.id, req.body);
  res.status(201).json({ report });
}

export async function listReportsController(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  const query = reportQuerySchema.parse(req.query);
  const result = await listReports(query, { id: req.user.id, role: req.user.role });
  res.status(200).json(result);
}

export async function getReportController(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  const report = await getReportById(String(req.params.id), {
    id: req.user.id,
    role: req.user.role,
  });
  res.status(200).json({ report });
}

export async function updateReportController(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  const report = await updateReport(String(req.params.id), req.user.id, req.body);
  res.status(200).json({ report });
}

export async function closeReportController(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  const report = await closeReport(String(req.params.id), req.user.id);
  res.status(200).json({ report });
}

export async function deleteReportController(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  await softDeleteReport(String(req.params.id), req.user.id);
  res.status(200).json({ message: 'Report closed and archived' });
}

export async function adminRemoveReportController(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  const reason = typeof req.body?.reason === 'string' ? req.body.reason : undefined;
  const report = await adminRemoveReport(String(req.params.id), req.user.id, reason);
  res.status(200).json({ report });
}
