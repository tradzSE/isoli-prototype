import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    $queryRaw: vi.fn(),
    $transaction: vi.fn(),
    user: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      update: vi.fn(),
    },
    report: { count: vi.fn() },
    claim: { count: vi.fn() },
    handover: { count: vi.fn() },
    moderationReport: { count: vi.fn() },
    category: {
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    auditLog: {
      create: vi.fn(),
      findMany: vi.fn(),
    },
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

describe('Phase 7 Admin Dashboard API', () => {
  const app = createApp();
  const userToken = signAccessToken('user-1', 'GENERAL_USER');
  const adminToken = signAccessToken('admin-1', 'ADMIN');

  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.$transaction.mockImplementation(async (ops: Promise<unknown>[]) =>
      Promise.all(ops)
    );
  });

  it('GET /api/admin/stats rejects non-admin users', async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce(regularUser);
    const res = await request(app)
      .get('/api/admin/stats')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('GET /api/admin/stats returns system statistics for ADMIN', async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce(adminUser);
    mockPrisma.user.count.mockResolvedValue(10);
    mockPrisma.report.count.mockResolvedValue(5);
    mockPrisma.claim.count.mockResolvedValueOnce(2);
    mockPrisma.handover.count.mockResolvedValueOnce(3);
    mockPrisma.moderationReport.count.mockResolvedValueOnce(1);

    const res = await request(app)
      .get('/api/admin/stats')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.stats.users.total).toBe(10);
    expect(res.body.stats.handovers.completed).toBe(3);
  });

  it('PATCH /api/admin/users/:id/status suspends a GENERAL_USER and logs AuditLog', async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce(adminUser);
    mockPrisma.user.findUnique.mockResolvedValueOnce(regularUser);
    mockPrisma.user.update.mockResolvedValueOnce({
      ...regularUser,
      status: 'SUSPENDED',
    });
    mockPrisma.auditLog.create.mockResolvedValueOnce({ id: 'audit-4' });

    const res = await request(app)
      .patch('/api/admin/users/user-1/status')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'SUSPENDED', reason: 'Repeated policy violation' });

    expect(res.status).toBe(200);
    expect(res.body.user.status).toBe('SUSPENDED');
    expect(mockPrisma.auditLog.create).toHaveBeenCalledTimes(1);
  });

  it('POST /api/admin/categories creates category and logs AuditLog', async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce(adminUser);
    mockPrisma.category.create.mockResolvedValueOnce({
      id: 'cat-new',
      name: 'Sports Gear',
      slug: 'sports-gear',
      description: 'Balls and rackets',
      isActive: true,
    });
    mockPrisma.auditLog.create.mockResolvedValueOnce({ id: 'audit-5' });

    const res = await request(app)
      .post('/api/admin/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Sports Gear', description: 'Balls and rackets' });

    expect(res.status).toBe(201);
    expect(res.body.category.slug).toBe('sports-gear');
  });
});
