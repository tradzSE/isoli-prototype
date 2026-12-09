import type { Request, Response } from 'express';
import { AppError } from '../utils/errors';
import {
  createClaimMessage,
  deleteClaimChatForUser,
  getUnreadMessageCount,
  listClaimMessages,
  markClaimMessagesRead,
} from '../services/message.service';
import { getIO } from '../sockets';

export async function listMessagesController(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  const messages = await listClaimMessages(String(req.params.claimId), req.user.id);
  res.status(200).json({ messages });
}

export async function sendMessageController(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  const claimId = String(req.params.claimId);
  const message = await createClaimMessage(claimId, req.user.id, req.body.content);

  const io = getIO();
  if (io) {
    io.to(`claim:${claimId}`).emit('message:new', message);
  }

  res.status(201).json({ message });
}

export async function markMessagesReadController(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  const claimId = String(req.params.claimId);
  const result = await markClaimMessagesRead(claimId, req.user.id);

  const io = getIO();
  if (io && result.updatedCount > 0) {
    io.to(`claim:${claimId}`).emit('messages:read', {
      claimId,
      readerId: req.user.id,
      readAt: new Date().toISOString(),
    });
  }

  res.status(200).json(result);
}

export async function unreadMessageCountController(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  const unreadCount = await getUnreadMessageCount(req.user.id);
  res.status(200).json({ unreadCount });
}

export async function deleteChatController(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  const result = await deleteClaimChatForUser(String(req.params.claimId), req.user.id);
  res.status(200).json(result);
}
