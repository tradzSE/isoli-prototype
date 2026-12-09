import { prisma } from '../config/prisma';
import { AppError } from '../utils/errors';

export async function getSystemStats() {
  const [
    totalUsers,
    activeUsers,
    restrictedOrSuspendedUsers,
    totalReports,
    lostReports,
    foundReports,
    recoveredReports,
    pendingClaims,
    completedHandovers,
    pendingModeration,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { status: 'ACTIVE' } }),
    prisma.user.count({ where: { status: { in: ['RESTRICTED', 'SUSPENDED'] } } }),
    prisma.report.count({ where: { isDeleted: false } }),
    prisma.report.count({ where: { isDeleted: false, type: 'LOST' } }),
    prisma.report.count({ where: { isDeleted: false, type: 'FOUND' } }),
    prisma.report.count({ where: { isDeleted: false, status: 'RECOVERED' } }),
    prisma.claim.count({ where: { status: 'PENDING' } }),
    prisma.handover.count({ where: { status: 'COMPLETED' } }),
    prisma.moderationReport.count({ where: { status: 'PENDING' } }),
  ]);

  return {
    users: {
      total: totalUsers,
      active: activeUsers,
      restrictedOrSuspended: restrictedOrSuspendedUsers,
    },
    reports: {
      total: totalReports,
      lost: lostReports,
      found: foundReports,
      recovered: recoveredReports,
    },
    claims: {
      pending: pendingClaims,
    },
    handovers: {
      completed: completedHandovers,
    },
    moderation: {
      pending: pendingModeration,
    },
  };
}

export async function listUsersForAdmin(search?: string) {
  return prisma.user.findMany({
    where: search
      ? {
          OR: [
            { email: { contains: search } },
            { displayName: { contains: search } },
          ],
        }
      : undefined,
    orderBy: { createdAt: 'desc' },
    take: 100,
    select: {
      id: true,
      email: true,
      displayName: true,
      profilePhotoUrl: true,
      role: true,
      status: true,
      emailVerifiedAt: true,
      createdAt: true,
    },
  });
}

export async function updateUserStatusByAdmin(
  targetUserId: string,
  adminId: string,
  status: 'ACTIVE' | 'RESTRICTED' | 'SUSPENDED',
  reason?: string
) {
  const target = await prisma.user.findUnique({ where: { id: targetUserId } });
  if (!target) {
    throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
  }

  if (target.role === 'ADMIN') {
    throw new AppError(403, 'FORBIDDEN', 'Administrator accounts cannot be modified here');
  }

  const [updated] = await prisma.$transaction([
    prisma.user.update({
      where: { id: targetUserId },
      data: { status },
      select: {
        id: true,
        email: true,
        displayName: true,
        profilePhotoUrl: true,
        role: true,
        status: true,
        emailVerifiedAt: true,
        createdAt: true,
      },
    }),
    prisma.auditLog.create({
      data: {
        actorId: adminId,
        action: 'USER_STATUS_UPDATED',
        targetType: 'User',
        targetId: targetUserId,
        metadata: { status, reason: reason || null },
      },
    }),
  ]);

  return updated;
}

export async function listAllCategoriesForAdmin() {
  return prisma.category.findMany({
    orderBy: { name: 'asc' },
  });
}

export async function createCategoryByAdmin(
  adminId: string,
  input: { name: string; description?: string }
) {
  const slug = input.name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

  const [created] = await prisma.$transaction([
    prisma.category.create({
      data: {
        name: input.name.trim(),
        slug,
        description: input.description?.trim() || null,
        isActive: true,
      },
    }),
    prisma.auditLog.create({
      data: {
        actorId: adminId,
        action: 'CATEGORY_CREATED',
        targetType: 'Category',
        metadata: { name: input.name.trim(), slug },
      },
    }),
  ]);

  return created;
}

export async function toggleCategoryByAdmin(
  categoryId: string,
  adminId: string,
  isActive: boolean
) {
  const [updated] = await prisma.$transaction([
    prisma.category.update({
      where: { id: categoryId },
      data: { isActive },
    }),
    prisma.auditLog.create({
      data: {
        actorId: adminId,
        action: 'CATEGORY_UPDATED',
        targetType: 'Category',
        targetId: categoryId,
        metadata: { isActive },
      },
    }),
  ]);

  return updated;
}

export async function listAuditLogsForAdmin() {
  return prisma.auditLog.findMany({
    orderBy: { createdAt: 'desc' },
    take: 100,
    include: {
      actor: {
        select: { id: true, email: true, displayName: true },
      },
    },
  });
}
