import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    $queryRaw: vi.fn(),
    $transaction: vi.fn(),
    user: { findUnique: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
    report: { findFirst: vi.fn(), updateMany: vi.fn() },
    notification: {
      findMany: vi.fn(),
      count: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    pushToken: { upsert: vi.fn() },
    moderationReport: {
      create: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    auditLog: { create: vi.fn() },
  },
}));

vi.mock('../config/prisma', () => ({
  prisma: mockPrisma,
}));

import { createApp } from '../app';
import { signAccessToken } from '../utils/crypto';

const regularUser = {
  id: 'user-1',
  email: 'student@clsu2.edu.ph',
  displayName: 'Student One',
  profilePhotoUrl: null,
  role: 'GENERAL_USER' as const,
  status: 'ACTIVE' as const,
  emailVerifiedAt: new Date(),
  createdAt: new Date(),
};

const adminUser = {
  id: 'admin-1',
  email: 'admin@clsu2.edu.ph',
  displayName: 'Admin One',
  profilePhotoUrl: null,
  role: 'ADMIN' as const,
  status: 'ACTIVE' as const,
  emailVerifiedAt: new Date(),
  createdAt: new Date(),
};

describe('Phase 6 Notifications & Moderation API', () => {
  const app = createApp();
  const userToken = signAccessToken('user-1', 'GENERAL_USER');
  const adminToken = signAccessToken('admin-1', 'ADMIN');

  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.$transaction.mockImplementation(async (ops: Promise<unknown>[]) =>
      Promise.all(ops)
    );
  });

  it('GET /api/notifications returns user notifications and unread count', async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce(regularUser);
    mockPrisma.notification.findMany.mockResolvedValueOnce([
      {
        id: 'n-1',
        userId: 'user-1',
        type: 'CLAIM_SUBMITTED',
        title: 'New Ownership Claim',
        body: 'Someone claimed your item.',
        referenceType: 'Claim',
        referenceId: 'claim-1',
        readAt: null,
        createdAt: new Date(),
      },
    ]);
    mockPrisma.notification.count.mockResolvedValueOnce(1);

    const res = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(res.body.unreadCount).toBe(1);
    expect(res.body.items).toHaveLength(1);
  });

  it('POST /api/moderation prevents reporting your own account', async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce(regularUser);

    const res = await request(app)
      .post('/api/moderation')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        targetType: 'USER',
        targetUserId: 'user-1',
        reason: 'SUSPICIOUS_ACCOUNT',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('CANNOT_REPORT_SELF');
  });

  it('POST /api/moderation/:id/review requires ADMIN and logs AuditLog', async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce(regularUser);
    const forbidden = await request(app)
      .post('/api/moderation/mod-1/review')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ status: 'DISMISSED' });
    expect(forbidden.status).toBe(403);

    mockPrisma.user.findUnique.mockResolvedValueOnce(adminUser);
    mockPrisma.moderationReport.findUnique.mockResolvedValueOnce({
      id: 'mod-1',
      targetType: 'REPORT',
      targetReportId: 'rep-1',
      targetUserId: null,
    });
    mockPrisma.moderationReport.update.mockResolvedValueOnce({
      id: 'mod-1',
      reporterId: 'user-1',
      targetType: 'REPORT',
      targetReportId: 'rep-1',
      targetUserId: null,
      reason: 'INAPPROPRIATE_LISTING',
      explanation: 'Spam',
      status: 'ACTION_TAKEN',
      reviewNote: 'Removed',
      reviewedAt: new Date(),
      createdAt: new Date(),
    });
    mockPrisma.report.updateMany.mockResolvedValueOnce({ count: 1 });
    mockPrisma.auditLog.create.mockResolvedValueOnce({ id: 'audit-3' });

    const ok = await request(app)
      .post('/api/moderation/mod-1/review')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'ACTION_TAKEN', removeTargetReport: true, reviewNote: 'Removed' });

    expect(ok.status).toBe(200);
    expect(ok.body.moderationReport.status).toBe('ACTION_TAKEN');
    expect(mockPrisma.report.updateMany).toHaveBeenCalledTimes(1);
    expect(mockPrisma.auditLog.create).toHaveBeenCalledTimes(1);
  });
});
