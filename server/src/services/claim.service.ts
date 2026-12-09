import type {
  ClaimItem,
  CreateClaimInput,
  RespondClaimInput,
} from '@isoli/shared';
import type { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/errors';
import { notifyUser } from './notification.service';

const CLAIM_INCLUDE = {
  claimant: {
    select: {
      id: true,
      displayName: true,
      profilePhotoUrl: true,
    },
  },
  report: {
    select: {
      id: true,
      type: true,
      itemName: true,
      locationName: true,
      photoUrl: true,
      authorId: true,
      author: {
        select: {
          id: true,
          displayName: true,
          profilePhotoUrl: true,
        },
      },
    },
  },
} as const;

type ClaimWithRelations = Prisma.ClaimGetPayload<{
  include: typeof CLAIM_INCLUDE;
}>;

export function toClaimItem(claim: ClaimWithRelations): ClaimItem {
  return {
    id: claim.id,
    reportId: claim.reportId,
    claimantId: claim.claimantId,
    status: claim.status,
    proofDescription: claim.proofDescription,
    responderNote: claim.responderNote,
    respondedAt: claim.respondedAt ? claim.respondedAt.toISOString() : null,
    createdAt: claim.createdAt.toISOString(),
    updatedAt: claim.updatedAt.toISOString(),
    claimant: claim.claimant,
    report: claim.report,
  };
}

export async function createClaim(
  claimantId: string,
  input: CreateClaimInput
): Promise<ClaimItem> {
  const created = await prisma.$transaction(async (tx) => {
    const report = await tx.report.findFirst({
      where: { id: input.reportId, isDeleted: false },
    });

    if (!report) {
      throw new AppError(404, 'REPORT_NOT_FOUND', 'Report not found');
    }

    if (report.status !== 'ACTIVE') {
      throw new AppError(400, 'REPORT_NOT_ACTIVE', 'This report is no longer accepting claims');
    }

    if (report.authorId === claimantId) {
      throw new AppError(400, 'CLAIM_OWN_REPORT', 'You cannot submit a claim on your own report');
    }

    const existing = await tx.claim.findFirst({
      where: {
        reportId: input.reportId,
        claimantId,
        status: { in: ['PENDING', 'ACCEPTED', 'COMPLETED'] },
      },
    });

    if (existing) {
      throw new AppError(409, 'DUPLICATE_CLAIM', 'You already have an active claim for this report');
    }

    return tx.claim.create({
      data: {
        reportId: input.reportId,
        claimantId,
        proofDescription: input.proofDescription,
        status: 'PENDING',
      },
      include: CLAIM_INCLUDE,
    });
  });

  await notifyUser({
    userId: created.report.authorId,
    type: 'CLAIM_SUBMITTED',
    title: 'New Ownership Claim',
    body: `${created.claimant.displayName} submitted a claim for "${created.report.itemName}".`,
    referenceType: 'Claim',
    referenceId: created.id,
    sendEmail: true,
  }).catch(() => undefined);

  return toClaimItem(created);
}

type ClaimInboxRow = Prisma.ClaimGetPayload<{
  include: typeof CLAIM_INCLUDE;
}> & {
  messages: { content: string; createdAt: Date; senderId: string }[];
  _count: { messages: number };
};

function mapClaimRowsForInbox(
  rows: ClaimInboxRow[],
  role: 'claimant' | 'owner'
): ClaimItem[] {
  return rows.map((row) => {
    const deletedAt =
      role === 'claimant' ? row.claimantChatDeletedAt : row.ownerChatDeletedAt;
    const latest = row.messages[0];
    const hasMessageAfterDelete = Boolean(
      latest && (!deletedAt || latest.createdAt > deletedAt)
    );
    const chatHidden = Boolean(deletedAt && !hasMessageAfterDelete);

    return {
      ...toClaimItem(row),
      unreadCount: row._count.messages,
      chatHidden,
      lastMessage:
        latest && hasMessageAfterDelete
          ? {
              content: latest.content,
              createdAt: latest.createdAt.toISOString(),
              senderId: latest.senderId,
            }
          : null,
    };
  });
}

export async function listMyClaims(userId: string): Promise<ClaimItem[]> {
  const rows = await prisma.claim.findMany({
    where: { claimantId: userId },
    include: {
      ...CLAIM_INCLUDE,
      messages: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: { content: true, createdAt: true, senderId: true },
      },
      _count: {
        select: {
          messages: {
            where: { senderId: { not: userId }, readAt: null },
          },
        },
      },
    },
    orderBy: { updatedAt: 'desc' },
  });
  return mapClaimRowsForInbox(rows, 'claimant');
}

export async function listReceivedClaims(userId: string): Promise<ClaimItem[]> {
  const rows = await prisma.claim.findMany({
    where: {
      report: { authorId: userId },
    },
    include: {
      ...CLAIM_INCLUDE,
      messages: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: { content: true, createdAt: true, senderId: true },
      },
      _count: {
        select: {
          messages: {
            where: { senderId: { not: userId }, readAt: null },
          },
        },
      },
    },
    orderBy: { updatedAt: 'desc' },
  });
  return mapClaimRowsForInbox(rows, 'owner');
}

export async function getClaimForParticipant(
  claimId: string,
  userId: string
): Promise<ClaimItem> {
  const claim = await prisma.claim.findUnique({
    where: { id: claimId },
    include: CLAIM_INCLUDE,
  });

  if (!claim) {
    throw new AppError(404, 'CLAIM_NOT_FOUND', 'Claim not found');
  }

  const isParticipant =
    claim.claimantId === userId || claim.report.authorId === userId;

  if (!isParticipant) {
    throw new AppError(403, 'FORBIDDEN', 'Only claim participants can access this claim');
  }

  return toClaimItem(claim);
}

export async function respondToClaim(
  claimId: string,
  userId: string,
  input: RespondClaimInput
): Promise<ClaimItem> {
  const claim = await prisma.claim.findUnique({
    where: { id: claimId },
    include: CLAIM_INCLUDE,
  });

  if (!claim) {
    throw new AppError(404, 'CLAIM_NOT_FOUND', 'Claim not found');
  }

  if (claim.report.authorId !== userId) {
    throw new AppError(403, 'FORBIDDEN', 'Only the report owner can accept or reject this claim');
  }

  if (claim.status !== 'PENDING') {
    throw new AppError(400, 'CLAIM_NOT_PENDING', 'Only pending claims can be responded to');
  }

  if (input.decision === 'ACCEPTED') {
    const [updated] = await prisma.$transaction([
      prisma.claim.update({
        where: { id: claimId },
        data: {
          status: 'ACCEPTED',
          responderNote: input.note ?? null,
          respondedAt: new Date(),
        },
        include: CLAIM_INCLUDE,
      }),
      prisma.report.update({
        where: { id: claim.reportId },
        data: { status: 'CLAIMED' },
      }),
    ]);

    await notifyUser({
      userId: claim.claimantId,
      type: 'CLAIM_ACCEPTED',
      title: 'Claim Accepted',
      body: `Your claim for "${claim.report.itemName}" was accepted. You can now arrange a handover.`,
      referenceType: 'Claim',
      referenceId: claim.id,
      sendEmail: true,
    }).catch(() => undefined);

    return toClaimItem(updated);
  }

  const updated = await prisma.claim.update({
    where: { id: claimId },
    data: {
      status: 'REJECTED',
      responderNote: input.note ?? null,
      respondedAt: new Date(),
    },
    include: CLAIM_INCLUDE,
  });

  await notifyUser({
    userId: claim.claimantId,
    type: 'CLAIM_REJECTED',
    title: 'Claim Rejected',
    body: `Your claim for "${claim.report.itemName}" was not accepted.`,
    referenceType: 'Claim',
    referenceId: claim.id,
    sendEmail: true,
  }).catch(() => undefined);

  return toClaimItem(updated);
}

export async function withdrawClaim(claimId: string, userId: string): Promise<ClaimItem> {
  const claim = await prisma.claim.findUnique({
    where: { id: claimId },
    include: CLAIM_INCLUDE,
  });

  if (!claim) {
    throw new AppError(404, 'CLAIM_NOT_FOUND', 'Claim not found');
  }

  if (claim.claimantId !== userId) {
    throw new AppError(403, 'FORBIDDEN', 'Only the claimant can withdraw this claim');
  }

  if (claim.status !== 'PENDING') {
    throw new AppError(400, 'CLAIM_NOT_PENDING', 'Only pending claims can be withdrawn');
  }

  const updated = await prisma.claim.update({
    where: { id: claimId },
    data: { status: 'WITHDRAWN' },
    include: CLAIM_INCLUDE,
  });

  return toClaimItem(updated);
}
