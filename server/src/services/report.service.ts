import type {
  CategoryItem,
  CreateReportInput,
  PaginatedReportsResponse,
  ReportItem,
  ReportQueryInput,
  UpdateReportInput,
} from '@isoli/shared';
import type { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/errors';

const REPORT_INCLUDE = {
  category: {
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
    },
  },
  author: {
    select: {
      id: true,
      displayName: true,
      profilePhotoUrl: true,
    },
  },
} as const;

type ReportWithRelations = Prisma.ReportGetPayload<{
  include: typeof REPORT_INCLUDE;
}>;

function roundCoordinate(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function toReportItem(
  report: ReportWithRelations,
  viewer?: { id: string; role: string }
): ReportItem {
  const canSeeExact =
    !report.hideExactLocation ||
    viewer?.id === report.authorId ||
    viewer?.role === 'ADMIN';

  return {
    id: report.id,
    type: report.type,
    status: report.status,
    itemName: report.itemName,
    description: report.description,
    incidentDate: report.incidentDate.toISOString(),
    locationName: report.locationName,
    latitude: canSeeExact ? report.latitude : roundCoordinate(report.latitude),
    longitude: canSeeExact ? report.longitude : roundCoordinate(report.longitude),
    hideExactLocation: report.hideExactLocation,
    photoUrl: report.photoUrl,
    category: report.category,
    author: report.author,
    createdAt: report.createdAt.toISOString(),
    updatedAt: report.updatedAt.toISOString(),
  };
}

export async function listActiveCategories(): Promise<CategoryItem[]> {
  return prisma.category.findMany({
    where: { isActive: true },
    orderBy: { name: 'asc' },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
    },
  });
}

export async function createReport(
  authorId: string,
  input: CreateReportInput
): Promise<ReportItem> {
  const category = await prisma.category.findFirst({
    where: { id: input.categoryId, isActive: true },
  });

  if (!category) {
    throw new AppError(400, 'INVALID_CATEGORY', 'Selected category does not exist or is inactive');
  }

  const created = await prisma.report.create({
    data: {
      authorId,
      categoryId: input.categoryId,
      type: input.type,
      status: 'ACTIVE',
      itemName: input.itemName,
      description: input.description,
      incidentDate: new Date(input.incidentDate),
      locationName: input.locationName,
      latitude: input.latitude,
      longitude: input.longitude,
      hideExactLocation: input.hideExactLocation ?? false,
      photoUrl: input.photoUrl ?? null,
      photoStorageKey: input.photoStorageKey ?? null,
    },
    include: REPORT_INCLUDE,
  });

  return toReportItem(created, { id: authorId, role: 'GENERAL_USER' });
}

export async function listReports(
  query: ReportQueryInput,
  viewer: { id: string; role: string }
): Promise<PaginatedReportsResponse> {
  const where: Prisma.ReportWhereInput = {
    isDeleted: false,
    ...(viewer.role !== 'ADMIN' ? { status: { not: 'REMOVED' } } : {}),
  };

  if (query.type) {
    where.type = query.type;
  }

  if (query.status) {
    where.status = query.status;
  }

  if (query.categoryId) {
    where.categoryId = query.categoryId;
  }

  if (query.mine) {
    where.authorId = viewer.id;
  }

  if (query.search) {
    where.OR = [
      { itemName: { contains: query.search } },
      { description: { contains: query.search } },
      { locationName: { contains: query.search } },
    ];
  }

  if (query.dateFrom || query.dateTo) {
    where.incidentDate = {
      ...(query.dateFrom ? { gte: new Date(query.dateFrom) } : {}),
      ...(query.dateTo ? { lte: new Date(query.dateTo) } : {}),
    };
  }

  const skip = (query.page - 1) * query.limit;

  const [total, rows] = await Promise.all([
    prisma.report.count({ where }),
    prisma.report.findMany({
      where,
      include: REPORT_INCLUDE,
      orderBy: { createdAt: 'desc' },
      skip,
      take: query.limit,
    }),
  ]);

  return {
    items: rows.map((row) => toReportItem(row, viewer)),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getReportById(
  id: string,
  viewer: { id: string; role: string }
): Promise<ReportItem> {
  const report = await prisma.report.findFirst({
    where: {
      id,
      isDeleted: false,
      ...(viewer.role !== 'ADMIN' ? { status: { not: 'REMOVED' } } : {}),
    },
    include: REPORT_INCLUDE,
  });

  if (!report) {
    throw new AppError(404, 'REPORT_NOT_FOUND', 'Report not found');
  }

  const item = toReportItem(report, viewer);
  if (report.authorId !== viewer.id && prisma.claim) {
    const existingClaim = await prisma.claim.findFirst({
      where: {
        reportId: id,
        claimantId: viewer.id,
        status: { in: ['PENDING', 'ACCEPTED', 'COMPLETED'] },
      },
      orderBy: { createdAt: 'desc' },
      select: { id: true, status: true },
    });
    item.myClaim = existingClaim ?? null;
  }

  return item;
}

export async function updateReport(
  id: string,
  authorId: string,
  input: UpdateReportInput
): Promise<ReportItem> {
  const existing = await prisma.report.findFirst({
    where: { id, isDeleted: false },
  });

  if (!existing) {
    throw new AppError(404, 'REPORT_NOT_FOUND', 'Report not found');
  }

  if (existing.authorId !== authorId) {
    throw new AppError(403, 'FORBIDDEN', 'You can only edit your own reports');
  }

  if (existing.status !== 'ACTIVE') {
    throw new AppError(400, 'REPORT_NOT_ACTIVE', 'Only active reports can be edited');
  }

  if (input.categoryId) {
    const category = await prisma.category.findFirst({
      where: { id: input.categoryId, isActive: true },
    });
    if (!category) {
      throw new AppError(400, 'INVALID_CATEGORY', 'Selected category does not exist or is inactive');
    }
  }

  const updated = await prisma.report.update({
    where: { id },
    data: {
      ...(input.itemName !== undefined ? { itemName: input.itemName } : {}),
      ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.incidentDate !== undefined ? { incidentDate: new Date(input.incidentDate) } : {}),
      ...(input.locationName !== undefined ? { locationName: input.locationName } : {}),
      ...(input.latitude !== undefined ? { latitude: input.latitude } : {}),
      ...(input.longitude !== undefined ? { longitude: input.longitude } : {}),
      ...(input.hideExactLocation !== undefined
        ? { hideExactLocation: input.hideExactLocation }
        : {}),
      ...(input.photoUrl !== undefined ? { photoUrl: input.photoUrl } : {}),
      ...(input.photoStorageKey !== undefined ? { photoStorageKey: input.photoStorageKey } : {}),
    },
    include: REPORT_INCLUDE,
  });

  return toReportItem(updated, { id: authorId, role: 'GENERAL_USER' });
}

export async function closeReport(id: string, authorId: string): Promise<ReportItem> {
  const existing = await prisma.report.findFirst({
    where: { id, isDeleted: false },
  });

  if (!existing) {
    throw new AppError(404, 'REPORT_NOT_FOUND', 'Report not found');
  }

  if (existing.authorId !== authorId) {
    throw new AppError(403, 'FORBIDDEN', 'You can only close your own reports');
  }

  if (existing.status === 'CLOSED' || existing.status === 'RECOVERED') {
    throw new AppError(400, 'REPORT_ALREADY_CLOSED', 'Report is already closed or recovered');
  }

  const updated = await prisma.report.update({
    where: { id },
    data: { status: 'CLOSED' },
    include: REPORT_INCLUDE,
  });

  return toReportItem(updated, { id: authorId, role: 'GENERAL_USER' });
}

export async function softDeleteReport(id: string, authorId: string): Promise<void> {
  const existing = await prisma.report.findFirst({
    where: { id, isDeleted: false },
  });

  if (!existing) {
    throw new AppError(404, 'REPORT_NOT_FOUND', 'Report not found');
  }

  if (existing.authorId !== authorId) {
    throw new AppError(403, 'FORBIDDEN', 'You can only delete your own reports');
  }

  if (existing.status === 'CLAIMED' || existing.status === 'RECOVERED') {
    throw new AppError(
      400,
      'REPORT_HAS_RECOVERY_RECORDS',
      'Reports associated with claims or recoveries cannot be deleted'
    );
  }

  await prisma.report.update({
    where: { id },
    data: {
      isDeleted: true,
      deletedAt: new Date(),
      status: 'CLOSED',
    },
  });
}

export async function adminRemoveReport(
  id: string,
  adminId: string,
  reason?: string
): Promise<ReportItem> {
  const existing = await prisma.report.findFirst({
    where: { id, isDeleted: false },
  });

  if (!existing) {
    throw new AppError(404, 'REPORT_NOT_FOUND', 'Report not found');
  }

  const [updated] = await prisma.$transaction([
    prisma.report.update({
      where: { id },
      data: { status: 'REMOVED' },
      include: REPORT_INCLUDE,
    }),
    prisma.auditLog.create({
      data: {
        actorId: adminId,
        action: 'REPORT_REMOVED',
        targetType: 'Report',
        targetId: id,
        metadata: { reason: reason || 'Removed by administrator' },
      },
    }),
  ]);

  return toReportItem(updated, { id: adminId, role: 'ADMIN' });
}
