import type { MessageItem } from '@isoli/shared';
import type { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/errors';
import { notifyUser } from './notification.service';

const MESSAGE_INCLUDE = {
  sender: {
    select: {
      id: true,
      displayName: true,
      profilePhotoUrl: true,
    },
  },
} as const;

type MessageWithSender = Prisma.MessageGetPayload<{
  include: typeof MESSAGE_INCLUDE;
}>;

export function toMessageItem(msg: MessageWithSender): MessageItem {
  return {
    id: msg.id,
    claimId: msg.claimId,
    senderId: msg.senderId,
    content: msg.content,
    readAt: msg.readAt ? msg.readAt.toISOString() : null,
    createdAt: msg.createdAt.toISOString(),
    sender: msg.sender,
  };
}

export async function assertClaimParticipant(claimId: string, userId: string) {
  const claim = await prisma.claim.findUnique({
    where: { id: claimId },
    select: {
      id: true,
      claimantId: true,
      status: true,
      claimantChatDeletedAt: true,
      ownerChatDeletedAt: true,
      report: {
        select: {
          authorId: true,
        },
      },
    },
  });

  if (!claim) {
    throw new AppError(404, 'CLAIM_NOT_FOUND', 'Claim not found');
  }

  const isParticipant =
    claim.claimantId === userId || claim.report.authorId === userId;

  if (!isParticipant) {
    throw new AppError(403, 'FORBIDDEN', 'You are not authorized to access this conversation');
  }

  return claim;
}

export async function listClaimMessages(
  claimId: string,
  userId: string
): Promise<MessageItem[]> {
  const claim = await assertClaimParticipant(claimId, userId);
  const deletedAt =
    claim.claimantId === userId ? claim.claimantChatDeletedAt : claim.ownerChatDeletedAt;

  const rows = await prisma.message.findMany({
    where: {
      claimId,
      ...(deletedAt ? { createdAt: { gt: deletedAt } } : {}),
    },
    include: MESSAGE_INCLUDE,
    orderBy: { createdAt: 'asc' },
    take: 200,
  });

  return rows.map(toMessageItem);
}

export async function createClaimMessage(
  claimId: string,
  senderId: string,
  content: string
): Promise<MessageItem> {
  const claim = await assertClaimParticipant(claimId, senderId);

  if (claim.status === 'REJECTED' || claim.status === 'WITHDRAWN') {
    throw new AppError(400, 'CONVERSATION_CLOSED', 'Messaging is closed for this claim');
  }

  const created = await prisma.message.create({
    data: {
      claimId,
      senderId,
      content: content.trim(),
    },
    include: MESSAGE_INCLUDE,
  });

  const recipientId =
    claim.claimantId === senderId ? claim.report.authorId : claim.claimantId;

  await notifyUser({
    userId: recipientId,
    type: 'NEW_MESSAGE',
    title: 'New Private Message',
    body: `${created.sender.displayName} sent you a message regarding a claim.`,
    referenceType: 'Claim',
    referenceId: claimId,
  }).catch(() => undefined);

  return toMessageItem(created);
}

export async function markClaimMessagesRead(
  claimId: string,
  userId: string
): Promise<{ updatedCount: number }> {
  await assertClaimParticipant(claimId, userId);

  const result = await prisma.message.updateMany({
    where: {
      claimId,
      senderId: { not: userId },
      readAt: null,
    },
    data: { readAt: new Date() },
  });

  return { updatedCount: result.count };
}

export async function getUnreadMessageCount(userId: string): Promise<number> {
  return prisma.message.count({
    where: {
      senderId: { not: userId },
      readAt: null,
      claim: {
        OR: [{ claimantId: userId }, { report: { authorId: userId } }],
      },
    },
  });
}

export async function deleteClaimChatForUser(
  claimId: string,
  userId: string
): Promise<{ deleted: true }> {
  const claim = await assertClaimParticipant(claimId, userId);
  const now = new Date();
  const isClaimant = claim.claimantId === userId;

  await prisma.$transaction([
    prisma.claim.update({
      where: { id: claimId },
      data: isClaimant ? { claimantChatDeletedAt: now } : { ownerChatDeletedAt: now },
    }),
    prisma.message.updateMany({
      where: {
        claimId,
        senderId: { not: userId },
        readAt: null,
      },
      data: { readAt: now },
    }),
  ]);

  return { deleted: true };
}
