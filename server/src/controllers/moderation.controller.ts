import type { Request, Response } from 'express';
import type { ModerationStatus } from '@isoli/shared';
import { AppError } from '../utils/errors';
import {
  createModerationReport,
  listModerationReports,
  reviewModerationReport,
} from '../services/moderation.service';

export async function createModerationReportController(
  req: Request,
  res: Response
): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  const moderationReport = await createModerationReport(req.user.id, req.body);
  res.status(201).json({ moderationReport });
}

export async function listModerationReportsController(
  req: Request,
  res: Response
): Promise<void> {
  const status = typeof req.query.status === 'string'
    ? (req.query.status as ModerationStatus)
    : undefined;
  const items = await listModerationReports(status);
  res.status(200).json({ items });
}

export async function reviewModerationReportController(
  req: Request,
  res: Response
): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  const moderationReport = await reviewModerationReport(
    String(req.params.id),
    req.user.id,
    req.body
  );
  res.status(200).json({ moderationReport });
}
