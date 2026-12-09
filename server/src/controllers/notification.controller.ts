import type { Request, Response } from 'express';
import { AppError } from '../utils/errors';
import {
  deleteAllNotifications,
  listUserNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  registerPushToken,
  updateNotificationPreferences,
} from '../services/notification.service';

export async function listNotificationsController(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  const result = await listUserNotifications(req.user.id);
  res.status(200).json(result);
}

export async function markNotificationReadController(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  await markNotificationRead(String(req.params.id), req.user.id);
  res.status(200).json({ message: 'Notification marked as read' });
}

export async function markAllNotificationsReadController(
  req: Request,
  res: Response
): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  await markAllNotificationsRead(req.user.id);
  res.status(200).json({ message: 'All notifications marked as read' });
}

export async function deleteAllNotificationsController(
  req: Request,
  res: Response
): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  await deleteAllNotifications(req.user.id);
  res.status(200).json({ message: 'All notifications deleted' });
}

export async function registerPushTokenController(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  await registerPushToken(req.user.id, req.body);
  res.status(200).json({ message: 'Push token registered' });
}

export async function updateNotificationPrefsController(
  req: Request,
  res: Response
): Promise<void> {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  const preferences = await updateNotificationPreferences(req.user.id, req.body);
  res.status(200).json({ preferences });
}
