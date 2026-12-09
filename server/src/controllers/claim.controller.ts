import type { Request, Response } from 'express';
import { AppError } from '../utils/errors';
import {
  createClaim,
  getClaimForParticipant,
  listMyClaims,
  listReceivedClaims,
  respondToClaim,
  withdrawClaim,
} from '../services/claim.service';
import { getIO } from '../sockets';

export async function createClaimController(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  const claim = await createClaim(req.user.id, req.body);
  res.status(201).json({ claim });
}

export async function listMyClaimsController(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  const claims = await listMyClaims(req.user.id);
  res.status(200).json({ claims });
}

export async function listReceivedClaimsController(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  const claims = await listReceivedClaims(req.user.id);
  res.status(200).json({ claims });
}

export async function getClaimController(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  const claim = await getClaimForParticipant(String(req.params.id), req.user.id);
  res.status(200).json({ claim });
}

export async function respondClaimController(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  const claim = await respondToClaim(String(req.params.id), req.user.id, req.body);
  getIO()?.to(`claim:${claim.id}`).emit('claim:updated', claim);
  res.status(200).json({ claim });
}

export async function withdrawClaimController(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  const claim = await withdrawClaim(String(req.params.id), req.user.id);
  getIO()?.to(`claim:${claim.id}`).emit('claim:updated', claim);
  res.status(200).json({ claim });
}
