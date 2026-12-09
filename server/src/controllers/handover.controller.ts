import type { Request, Response } from 'express';
import { AppError } from '../utils/errors';
import {
  confirmHandover,
  createHandoverLocation,
  disputeHandover,
  getHandoverByClaim,
  initiateHandover,
  issueFreshHandoverCode,
  listDisputedHandovers,
  listHandoverLocations,
  resolveDisputedHandover,
  verifyHandoverCode,
} from '../services/handover.service';
import { getIO } from '../sockets';

export async function listHandoverLocationsController(req: Request, res: Response): Promise<void> {
  const includeInactive = req.user?.role === 'ADMIN' && req.query.all === 'true';
  const locations = await listHandoverLocations(includeInactive);
  res.status(200).json({ locations });
}

export async function createHandoverLocationController(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  const location = await createHandoverLocation(req.user.id, req.body);
  res.status(201).json({ location });
}

export async function initiateHandoverController(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  const result = await initiateHandover(req.user.id, req.body);
  getIO()?.to(`claim:${result.handover.claimId}`).emit('handover:updated', result.handover);
  res.status(201).json(result);
}

export async function getHandoverByClaimController(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  const handover = await getHandoverByClaim(String(req.params.claimId), req.user.id);
  res.status(200).json({ handover });
}

export async function issueFreshHandoverCodeController(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  const result = await issueFreshHandoverCode(String(req.params.id), req.user.id);
  res.status(200).json(result);
}

export async function verifyHandoverCodeController(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  const handover = await verifyHandoverCode(
    String(req.params.id),
    req.user.id,
    req.body.code
  );
  getIO()?.to(`claim:${handover.claimId}`).emit('handover:updated', handover);
  res.status(200).json({ handover });
}

export async function confirmHandoverController(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  const handover = await confirmHandover(String(req.params.id), req.user.id);
  getIO()?.to(`claim:${handover.claimId}`).emit('handover:updated', handover);
  res.status(200).json({ handover });
}

export async function disputeHandoverController(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  const handover = await disputeHandover(String(req.params.id), req.user.id, req.body);
  getIO()?.to(`claim:${handover.claimId}`).emit('handover:updated', handover);
  res.status(200).json({ handover });
}

export async function listDisputedHandoversController(_req: Request, res: Response): Promise<void> {
  const handovers = await listDisputedHandovers();
  res.status(200).json({ handovers });
}

export async function resolveDisputedHandoverController(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  const handover = await resolveDisputedHandover(
    String(req.params.id),
    req.user.id,
    req.body
  );
  res.status(200).json({ handover });
}
