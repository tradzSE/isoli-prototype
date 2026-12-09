import crypto from 'node:crypto';
import type {
  DisputeHandoverInput,
  HandoverItem,
  HandoverLocationInput,
  HandoverLocationItem,
  InitiateHandoverInput,
  ResolveDisputeInput,
} from '@isoli/shared';
import type { Prisma } from '@prisma/client';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import { hashSecretValue } from '../utils/crypto';
import { AppError } from '../utils/errors';
import { notifyUser } from './notification.service';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_VERIFY_ATTEMPTS = 5;

const HANDOVER_INCLUDE = {
  handoverLocation: {
    select: {
      id: true,
      name: true,
      description: true,
      imageUrl: true,
      latitude: true,
      longitude: true,
      isActive: true,
    },
  },
  claim: {
    select: {
      id: true,
      claimantId: true,
      reportId: true,
      report: {
        select: {
          authorId: true,
          itemName: true,
        },
      },
    },
  },
} as const;

type HandoverWithRelations = Prisma.HandoverGetPayload<{
  include: typeof HANDOVER_INCLUDE;
}>;

function generateHandoverCode(length = 6): string {
  let code = '';
  for (let i = 0; i < length; i += 1) {
    code += CODE_ALPHABET[crypto.randomInt(0, CODE_ALPHABET.length)];
  }
  return code;
}

function hashHandoverCode(claimId: string, code: string): string {
  return hashSecretValue(`${claimId}:${code.trim().toUpperCase()}`);
}

export function toHandoverItem(h: HandoverWithRelations): HandoverItem {
  return {
    id: h.id,
    claimId: h.claimId,
    status: h.status,
    handoverLocationId: h.handoverLocationId,
    handoverLocation: h.handoverLocation,
    customLocationName: h.customLocationName,
    scheduledAt: h.scheduledAt ? h.scheduledAt.toISOString() : null,
    notes: h.notes,
    codeExpiresAt: h.codeExpiresAt.toISOString(),
    codeVerifiedAt: h.codeVerifiedAt ? h.codeVerifiedAt.toISOString() : null,
    ownerConfirmedAt: h.ownerConfirmedAt ? h.ownerConfirmedAt.toISOString() : null,
    claimantConfirmedAt: h.claimantConfirmedAt ? h.claimantConfirmedAt.toISOString() : null,
    disputeReason: h.disputeReason,
    resolutionNote: h.resolutionNote,
    resolvedAt: h.resolvedAt ? h.resolvedAt.toISOString() : null,
    completedAt: h.completedAt ? h.completedAt.toISOString() : null,
    createdAt: h.createdAt.toISOString(),
    updatedAt: h.updatedAt.toISOString(),
  };
}

export async function initiateHandover(
  userId: string,
  input: InitiateHandoverInput
): Promise<{ handover: HandoverItem; verificationCode?: string }> {
  const claim = await prisma.claim.findUnique({
    where: { id: input.claimId },
    include: { report: true, handover: true },
  });

  if (!claim) {
    throw new AppError(404, 'CLAIM_NOT_FOUND', 'Claim not found');
  }

  const isParticipant = claim.claimantId === userId || claim.report.authorId === userId;
  if (!isParticipant) {
    throw new AppError(403, 'FORBIDDEN', 'Only claim participants can initiate handover');
  }

  if (claim.status !== 'ACCEPTED') {
    throw new AppError(400, 'CLAIM_NOT_ACCEPTED', 'Handover can only be initiated for an accepted claim');
  }

  if (claim.handover) {
    throw new AppError(409, 'HANDOVER_EXISTS', 'A handover already exists for this claim');
  }

  if (input.handoverLocationId) {
    const loc = await prisma.handoverLocation.findFirst({
      where: { id: input.handoverLocationId, isActive: true },
    });
    if (!loc) {
      throw new AppError(400, 'INVALID_HANDOVER_LOCATION', 'Selected campus handover location is invalid');
    }
  }

  const rawCode = generateHandoverCode(6);
  const codeHash = hashHandoverCode(claim.id, rawCode);
  const codeExpiresAt = new Date(
    Date.now() + env.HANDOVER_CODE_EXPIRES_HOURS * 60 * 60 * 1000
  );

  const created = await prisma.handover.create({
    data: {
      claimId: claim.id,
      status: 'INITIATED',
      handoverLocationId: input.handoverLocationId ?? null,
      customLocationName: input.customLocationName ?? null,
      scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null,
      notes: input.notes ?? null,
      verificationCodeHash: codeHash,
      codeExpiresAt,
    },
    include: HANDOVER_INCLUDE,
  });

  const otherUserId =
    userId === claim.claimantId ? claim.report.authorId : claim.claimantId;

  await notifyUser({
    userId: otherUserId,
    type: 'HANDOVER_INITIATED',
    title: 'Handover Initiated',
    body: `A handover has been arranged for "${created.claim.report.itemName}".`,
    referenceType: 'Claim',
    referenceId: claim.id,
    sendEmail: true,
  }).catch(() => undefined);

  // Only expose the one-time code to the receiving party (claimant)
  const isReceivingParty = userId === claim.claimantId;
  return {
    handover: toHandoverItem(created),
    ...(isReceivingParty ? { verificationCode: rawCode } : {}),
  };
}

export async function getHandoverByClaim(
  claimId: string,
  userId: string
): Promise<HandoverItem | null> {
  const claim = await prisma.claim.findUnique({
    where: { id: claimId },
    include: { report: true },
  });

  if (!claim) {
    throw new AppError(404, 'CLAIM_NOT_FOUND', 'Claim not found');
  }

  if (claim.claimantId !== userId && claim.report.authorId !== userId) {
    throw new AppError(403, 'FORBIDDEN', 'Only claim participants can view handover details');
  }

  const handover = await prisma.handover.findUnique({
    where: { claimId },
    include: HANDOVER_INCLUDE,
  });

  return handover ? toHandoverItem(handover) : null;
}

export async function issueFreshHandoverCode(
  handoverId: string,
  userId: string
): Promise<{ verificationCode: string; codeExpiresAt: string }> {
  const handover = await prisma.handover.findUnique({
    where: { id: handoverId },
    include: HANDOVER_INCLUDE,
  });

  if (!handover) {
    throw new AppError(404, 'HANDOVER_NOT_FOUND', 'Handover not found');
  }

  if (handover.claim.claimantId !== userId) {
    throw new AppError(
      403,
      'FORBIDDEN',
      'Only the receiving party can generate a handover verification code'
    );
  }

  if (handover.status !== 'INITIATED') {
    throw new AppError(400, 'HANDOVER_LOCKED', 'Verification code cannot be regenerated in this state');
  }

  const rawCode = generateHandoverCode(6);
  const codeHash = hashHandoverCode(handover.claimId, rawCode);
  const codeExpiresAt = new Date(
    Date.now() + env.HANDOVER_CODE_EXPIRES_HOURS * 60 * 60 * 1000
  );

  await prisma.handover.update({
    where: { id: handoverId },
    data: {
      verificationCodeHash: codeHash,
      codeExpiresAt,
      verifyAttempts: 0,
    },
  });

  return {
    verificationCode: rawCode,
    codeExpiresAt: codeExpiresAt.toISOString(),
  };
}

export async function verifyHandoverCode(
  handoverId: string,
  userId: string,
  code: string
): Promise<HandoverItem> {
  const handover = await prisma.handover.findUnique({
    where: { id: handoverId },
    include: HANDOVER_INCLUDE,
  });

  if (!handover) {
    throw new AppError(404, 'HANDOVER_NOT_FOUND', 'Handover not found');
  }

  if (handover.claim.report.authorId !== userId) {
    throw new AppError(
      403,
      'FORBIDDEN',
      'Only the returning party (report owner) can verify the handover code'
    );
  }

  if (handover.status !== 'INITIATED' || handover.codeVerifiedAt || handover.codeInvalidatedAt) {
    throw new AppError(400, 'HANDOVER_CODE_USED', 'Verification code has already been used or invalidated');
  }

  if (handover.codeExpiresAt.getTime() < Date.now()) {
    throw new AppError(400, 'HANDOVER_CODE_EXPIRED', 'Handover verification code has expired');
  }

  if (handover.verifyAttempts >= MAX_VERIFY_ATTEMPTS) {
    throw new AppError(
      429,
      'TOO_MANY_ATTEMPTS',
      'Maximum verification attempts reached. Ask the receiver to generate a new code.'
    );
  }

  const submittedHash = hashHandoverCode(handover.claimId, code);
  if (submittedHash !== handover.verificationCodeHash) {
    await prisma.handover.update({
      where: { id: handoverId },
      data: { verifyAttempts: { increment: 1 } },
    });
    throw new AppError(400, 'INVALID_HANDOVER_CODE', 'Invalid handover verification code');
  }

  const updated = await prisma.handover.update({
    where: { id: handoverId },
    data: {
      status: 'CODE_VERIFIED',
      codeVerifiedAt: new Date(),
      codeInvalidatedAt: new Date(),
    },
    include: HANDOVER_INCLUDE,
  });

  await notifyUser({
    userId: handover.claim.claimantId,
    type: 'HANDOVER_CONFIRM_REQUIRED',
    title: 'Confirm Item Handover',
    body: `Your handover code for "${handover.claim.report.itemName}" was verified. Please confirm completion.`,
    referenceType: 'Claim',
    referenceId: handover.claimId,
  }).catch(() => undefined);

  return toHandoverItem(updated);
}

export async function confirmHandover(
  handoverId: string,
  userId: string
): Promise<HandoverItem> {
  const handover = await prisma.handover.findUnique({
    where: { id: handoverId },
    include: HANDOVER_INCLUDE,
  });

  if (!handover) {
    throw new AppError(404, 'HANDOVER_NOT_FOUND', 'Handover not found');
  }

  const isOwner = handover.claim.report.authorId === userId;
  const isClaimant = handover.claim.claimantId === userId;

  if (!isOwner && !isClaimant) {
    throw new AppError(403, 'FORBIDDEN', 'Only handover participants can confirm completion');
  }

  if (!handover.codeVerifiedAt || handover.status === 'INITIATED') {
    throw new AppError(
      400,
      'CODE_NOT_VERIFIED',
      'The one-time handover code must be verified before confirming recovery'
    );
  }

  if (handover.status !== 'CODE_VERIFIED') {
    throw new AppError(400, 'INVALID_HANDOVER_STATE', 'Handover cannot be confirmed in its current state');
  }

  const now = new Date();
  const nextOwnerConfirmed = handover.ownerConfirmedAt ?? (isOwner ? now : null);
  const nextClaimantConfirmed = handover.claimantConfirmedAt ?? (isClaimant ? now : null);
  const bothConfirmed = Boolean(nextOwnerConfirmed && nextClaimantConfirmed);

  if (bothConfirmed) {
    const [updated] = await prisma.$transaction([
      prisma.handover.update({
        where: { id: handoverId },
        data: {
          ownerConfirmedAt: nextOwnerConfirmed,
          claimantConfirmedAt: nextClaimantConfirmed,
          status: 'COMPLETED',
          completedAt: now,
        },
        include: HANDOVER_INCLUDE,
      }),
      prisma.claim.update({
        where: { id: handover.claimId },
        data: { status: 'COMPLETED' },
      }),
      prisma.report.update({
        where: { id: handover.claim.reportId },
        data: { status: 'RECOVERED' },
      }),
    ]);

    await Promise.all([
      notifyUser({
        userId: handover.claim.report.authorId,
        type: 'ITEM_RECOVERED',
        title: 'Item Recovered',
        body: `"${handover.claim.report.itemName}" has been marked as Recovered.`,
        referenceType: 'Report',
        referenceId: handover.claim.reportId,
        sendEmail: true,
      }),
      notifyUser({
        userId: handover.claim.claimantId,
        type: 'ITEM_RECOVERED',
        title: 'Item Recovered',
        body: `"${handover.claim.report.itemName}" handover is complete and marked as Recovered.`,
        referenceType: 'Report',
        referenceId: handover.claim.reportId,
        sendEmail: true,
      }),
    ]).catch(() => undefined);

    return toHandoverItem(updated);
  }

  const updated = await prisma.handover.update({
    where: { id: handoverId },
    data: {
      ownerConfirmedAt: nextOwnerConfirmed,
      claimantConfirmedAt: nextClaimantConfirmed,
    },
    include: HANDOVER_INCLUDE,
  });

  return toHandoverItem(updated);
}

export async function disputeHandover(
  handoverId: string,
  userId: string,
  input: DisputeHandoverInput
): Promise<HandoverItem> {
  const handover = await prisma.handover.findUnique({
    where: { id: handoverId },
    include: HANDOVER_INCLUDE,
  });

  if (!handover) {
    throw new AppError(404, 'HANDOVER_NOT_FOUND', 'Handover not found');
  }

  const isParticipant =
    handover.claim.report.authorId === userId || handover.claim.claimantId === userId;
  if (!isParticipant) {
    throw new AppError(403, 'FORBIDDEN', 'Only handover participants can file a dispute');
  }

  if (handover.status === 'COMPLETED' || handover.status === 'CANCELLED') {
    throw new AppError(400, 'INVALID_HANDOVER_STATE', 'Completed or cancelled handovers cannot be disputed');
  }

  const updated = await prisma.handover.update({
    where: { id: handoverId },
    data: {
      status: 'DISPUTED',
      disputedById: userId,
      disputeReason: input.reason,
    },
    include: HANDOVER_INCLUDE,
  });

  return toHandoverItem(updated);
}

export async function listDisputedHandovers(): Promise<HandoverItem[]> {
  const rows = await prisma.handover.findMany({
    where: { status: 'DISPUTED' },
    include: HANDOVER_INCLUDE,
    orderBy: { updatedAt: 'desc' },
  });
  return rows.map(toHandoverItem);
}

export async function resolveDisputedHandover(
  handoverId: string,
  adminId: string,
  input: ResolveDisputeInput
): Promise<HandoverItem> {
  const handover = await prisma.handover.findUnique({
    where: { id: handoverId },
    include: HANDOVER_INCLUDE,
  });

  if (!handover) {
    throw new AppError(404, 'HANDOVER_NOT_FOUND', 'Handover not found');
  }

  if (handover.status !== 'DISPUTED') {
    throw new AppError(400, 'NOT_DISPUTED', 'Only disputed handovers can be resolved');
  }

  const now = new Date();
  const isCompleted = input.outcome === 'COMPLETED';

  const [updated] = await prisma.$transaction([
    prisma.handover.update({
      where: { id: handoverId },
      data: {
        status: input.outcome,
        resolvedById: adminId,
        resolutionNote: input.resolutionNote,
        resolvedAt: now,
        ...(isCompleted ? { completedAt: now } : {}),
      },
      include: HANDOVER_INCLUDE,
    }),
    ...(isCompleted
      ? [
          prisma.claim.update({
            where: { id: handover.claimId },
            data: { status: 'COMPLETED' },
          }),
          prisma.report.update({
            where: { id: handover.claim.reportId },
            data: { status: 'RECOVERED' },
          }),
        ]
      : [
          prisma.report.update({
            where: { id: handover.claim.reportId },
            data: { status: 'ACTIVE' },
          }),
        ]),
    prisma.auditLog.create({
      data: {
        actorId: adminId,
        action: 'HANDOVER_DISPUTE_RESOLVED',
        targetType: 'Handover',
        targetId: handoverId,
        metadata: { outcome: input.outcome, resolutionNote: input.resolutionNote },
      },
    }),
  ]);

  return toHandoverItem(updated);
}

export async function listHandoverLocations(includeInactive = false): Promise<HandoverLocationItem[]> {
  return prisma.handoverLocation.findMany({
    where: includeInactive ? undefined : { isActive: true },
    orderBy: { name: 'asc' },
    select: {
      id: true,
      name: true,
      description: true,
      imageUrl: true,
      latitude: true,
      longitude: true,
      isActive: true,
    },
  });
}

export async function createHandoverLocation(
  adminId: string,
  input: HandoverLocationInput
): Promise<HandoverLocationItem> {
  const [created] = await prisma.$transaction([
    prisma.handoverLocation.create({
      data: {
        name: input.name,
        description: input.description ?? null,
        imageUrl: input.imageUrl ?? null,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        isActive: input.isActive ?? true,
      },
      select: {
        id: true,
        name: true,
        description: true,
        imageUrl: true,
        latitude: true,
        longitude: true,
        isActive: true,
      },
    }),
    prisma.auditLog.create({
      data: {
        actorId: adminId,
        action: 'HANDOVER_LOCATION_CREATED',
        targetType: 'HandoverLocation',
        metadata: { name: input.name },
      },
    }),
  ]);

  return created;
}
