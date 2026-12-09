import type {
  CreateModerationReportInput,
  ModerationReportItem,
  ModerationStatus,
  ReviewModerationReportInput,
} from '@isoli/shared';
import type { ModerationReport } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/errors';

export function toModerationItem(m: ModerationReport): ModerationReportItem {
  return {
    id: m.id,
    reporterId: m.reporterId,
    targetType: m.targetType,
    targetReportId: m.targetReportId,
    targetUserId: m.targetUserId,
    reason: m.reason,
    explanation: m.explanation,
    status: m.status,
    reviewNote: m.reviewNote,
    reviewedAt: m.reviewedAt ? m.reviewedAt.toISOString() : null,
    createdAt: m.createdAt.toISOString(),
  };
}

export async function createModerationReport(
  reporterId: string,
  input: CreateModerationReportInput
): Promise<ModerationReportItem> {
  if (input.targetType === 'USER' && input.targetUserId === reporterId) {
    throw new AppError(400, 'CANNOT_REPORT_SELF', 'You cannot report your own account');
  }

  if (input.targetType === 'REPORT' && input.targetReportId) {
    const rep = await prisma.report.findFirst({
      where: { id: input.targetReportId, isDeleted: false },
    });
    if (!rep) {
      throw new AppError(404, 'REPORT_NOT_FOUND', 'Target report not found');
    }
  }

  if (input.targetType === 'USER' && input.targetUserId) {
    const targetUser = await prisma.user.findUnique({
      where: { id: input.targetUserId },
    });
    if (!targetUser) {
      throw new AppError(404, 'USER_NOT_FOUND', 'Target user not found');
    }
  }

  const created = await prisma.moderationReport.create({
    data: {
      reporterId,
      targetType: input.targetType,
      targetReportId: input.targetReportId ?? null,
      targetUserId: input.targetUserId ?? null,
      reason: input.reason,
      explanation: input.explanation ?? null,
      status: 'PENDING',
    },
  });

  return toModerationItem(created);
}

export async function listModerationReports(
  status?: ModerationStatus
): Promise<ModerationReportItem[]> {
  const rows = await prisma.moderationReport.findMany({
    where: status ? { status } : undefined,
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
  return rows.map(toModerationItem);
}

export async function reviewModerationReport(
  id: string,
  adminId: string,
  input: ReviewModerationReportInput
): Promise<ModerationReportItem> {
  const existing = await prisma.moderationReport.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'MODERATION_REPORT_NOT_FOUND', 'Moderation report not found');
  }

  const ops = [
    prisma.moderationReport.update({
      where: { id },
      data: {
        status: input.status,
        reviewedById: adminId,
        reviewNote: input.reviewNote ?? null,
        reviewedAt: new Date(),
      },
    }),
  ];

  const [updated] = await prisma.$transaction(ops);

  if (input.removeTargetReport && existing.targetReportId) {
    await prisma.report.updateMany({
      where: { id: existing.targetReportId },
      data: { status: 'REMOVED' },
    });
  }

  if (input.userAction !== 'NONE' && existing.targetUserId) {
    await prisma.user.updateMany({
      where: { id: existing.targetUserId, role: 'GENERAL_USER' },
      data: {
        status: input.userAction === 'SUSPEND' ? 'SUSPENDED' : 'RESTRICTED',
      },
    });
  }

  await prisma.auditLog.create({
    data: {
      actorId: adminId,
      action: 'MODERATION_REPORT_REVIEWED',
      targetType: 'ModerationReport',
      targetId: id,
      metadata: {
        status: input.status,
        userAction: input.userAction,
        removeTargetReport: input.removeTargetReport,
      },
    },
  });

  return toModerationItem(updated);
}
