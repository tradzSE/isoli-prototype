import type {
  NotificationItem,
  NotificationType,
  RegisterPushTokenInput,
  UpdateNotificationPrefsInput,
} from '@isoli/shared';
import type { Notification } from '@prisma/client';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/errors';
import { emailService } from './email.service';

export function toNotificationItem(n: Notification): NotificationItem {
  return {
    id: n.id,
    type: n.type,
    title: n.title,
    body: n.body,
    referenceType: n.referenceType,
    referenceId: n.referenceId,
    readAt: n.readAt ? n.readAt.toISOString() : null,
    createdAt: n.createdAt.toISOString(),
  };
}

async function sendExpoPush(tokens: string[], title: string, body: string): Promise<void> {
  if (tokens.length === 0 || env.NODE_ENV === 'test') return;

  const messages = tokens.map((to) => ({
    to,
    sound: 'default',
    title,
    body,
  }));

  await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(messages),
  }).catch(() => undefined);
}

export async function notifyUser(params: {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  referenceType?: string;
  referenceId?: string;
  sendEmail?: boolean;
}): Promise<NotificationItem> {
  const created = await prisma.notification.create({
    data: {
      userId: params.userId,
      type: params.type,
      title: params.title,
      body: params.body,
      referenceType: params.referenceType ?? null,
      referenceId: params.referenceId ?? null,
    },
  });

  const user = await prisma.user.findUnique({
    where: { id: params.userId },
    select: {
      email: true,
      emailNotificationsEnabled: true,
      pushNotificationsEnabled: true,
      pushTokens: { select: { token: true } },
    },
  });

  if (user) {
    if (user.pushNotificationsEnabled && user.pushTokens.length > 0) {
      await sendExpoPush(
        user.pushTokens.map((t) => t.token),
        params.title,
        params.body
      );
    }

    if (params.sendEmail && user.emailNotificationsEnabled) {
      await emailService
        .send({
          to: user.email,
          subject: `ISOLI — ${params.title}`,
          text: params.body,
        })
        .catch(() => undefined);
    }
  }

  return toNotificationItem(created);
}

export async function listUserNotifications(userId: string): Promise<{
  items: NotificationItem[];
  unreadCount: number;
}> {
  const [rows, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 60,
    }),
    prisma.notification.count({
      where: { userId, readAt: null },
    }),
  ]);

  return {
    items: rows.map(toNotificationItem),
    unreadCount,
  };
}

export async function markNotificationRead(id: string, userId: string): Promise<void> {
  const existing = await prisma.notification.findFirst({
    where: { id, userId },
  });
  if (!existing) {
    throw new AppError(404, 'NOTIFICATION_NOT_FOUND', 'Notification not found');
  }
  await prisma.notification.update({
    where: { id },
    data: { readAt: new Date() },
  });
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  await prisma.notification.updateMany({
    where: { userId, readAt: null },
    data: { readAt: new Date() },
  });
}

export async function deleteAllNotifications(userId: string): Promise<void> {
  await prisma.notification.deleteMany({
    where: { userId },
  });
}

export async function registerPushToken(
  userId: string,
  input: RegisterPushTokenInput
): Promise<void> {
  await prisma.pushToken.upsert({
    where: { token: input.token },
    update: { userId, platform: input.platform },
    create: {
      userId,
      token: input.token,
      platform: input.platform,
    },
  });
}

export async function updateNotificationPreferences(
  userId: string,
  input: UpdateNotificationPrefsInput
) {
  return prisma.user.update({
    where: { id: userId },
    data: {
      ...(input.emailNotificationsEnabled !== undefined
        ? { emailNotificationsEnabled: input.emailNotificationsEnabled }
        : {}),
      ...(input.pushNotificationsEnabled !== undefined
        ? { pushNotificationsEnabled: input.pushNotificationsEnabled }
        : {}),
    },
    select: {
      emailNotificationsEnabled: true,
      pushNotificationsEnabled: true,
    },
  });
}
