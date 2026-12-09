import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    $queryRaw: vi.fn(),
    $transaction: vi.fn(),
    user: {
      findUnique: vi.fn(),
    },
    category: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
    },
    report: {
      create: vi.fn(),
      count: vi.fn(),
      findMany: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
    },
    auditLog: {
      create: vi.fn(),
    },
    handoverLocation: {
      findMany: vi.fn(),
    },
  },
}));

vi.mock('../config/prisma', () => ({
  prisma: mockPrisma,
}));

import { createApp } from '../app';
import { signAccessToken } from '../utils/crypto';

const activeUser = {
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

const sampleCategory = {
  id: 'cat-1',
  name: 'Electronics & Gadgets',
  slug: 'electronics-gadgets',
  description: 'Phones and gadgets',
  isActive: true,
};

describe('Phase 2 Categories, Reports & Uploads API', () => {
  const app = createApp();
  const userToken = signAccessToken('user-1', 'GENERAL_USER');
  const adminToken = signAccessToken('admin-1', 'ADMIN');

  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.$transaction.mockImplementation(async (ops: Promise<unknown>[]) =>
      Promise.all(ops)
    );
  });

  it('GET /api/categories returns active categories for authenticated user', async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce(activeUser);
    mockPrisma.category.findMany.mockResolvedValueOnce([sampleCategory]);

    const res = await request(app)
      .get('/api/categories')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(res.body.categories).toHaveLength(1);
    expect(res.body.categories[0].slug).toBe('electronics-gadgets');
  });

  it('POST /api/reports creates a LOST report immediately when valid', async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce(activeUser);
    mockPrisma.category.findFirst.mockResolvedValueOnce(sampleCategory);
    mockPrisma.report.create.mockResolvedValueOnce({
      id: 'rep-1',
      authorId: 'user-1',
      categoryId: 'cat-1',
      type: 'LOST',
      status: 'ACTIVE',
      itemName: 'Casio Scientific Calculator',
      description: 'Black fx-991ES Plus with initials on the back',
      incidentDate: new Date('2026-12-01T00:00:00.000Z'),
      locationName: 'CLSU Main Library',
      latitude: 15.7364,
      longitude: 120.9309,
      hideExactLocation: false,
      photoUrl: null,
      photoStorageKey: null,
      isDeleted: false,
      deletedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      category: sampleCategory,
      author: {
        id: 'user-1',
        displayName: 'Student One',
        profilePhotoUrl: null,
      },
    });

    const res = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        type: 'LOST',
        itemName: 'Casio Scientific Calculator',
        categoryId: 'cat-1',
        description: 'Black fx-991ES Plus with initials on the back',
        incidentDate: '2026-12-01T00:00:00.000Z',
        locationName: 'CLSU Main Library',
        latitude: 15.7364,
        longitude: 120.9309,
      });

    expect(res.status).toBe(201);
    expect(res.body.report.status).toBe('ACTIVE');
    expect(res.body.report.itemName).toBe('Casio Scientific Calculator');
  });

  it('PATCH /api/reports/:id prevents editing another user report', async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce(activeUser);
    mockPrisma.report.findFirst.mockResolvedValueOnce({
      id: 'rep-2',
      authorId: 'other-user',
      status: 'ACTIVE',
      isDeleted: false,
    });

    const res = await request(app)
      .patch('/api/reports/rep-2')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ itemName: 'Updated Name' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('GET /api/reports/:id masks exact coordinates when hideExactLocation is true for non-owner', async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce(activeUser);
    mockPrisma.report.findFirst.mockResolvedValueOnce({
      id: 'rep-3',
      authorId: 'other-user',
      categoryId: 'cat-1',
      type: 'FOUND',
      status: 'ACTIVE',
      itemName: 'Found Wallet',
      description: 'Brown leather wallet near canteen',
      incidentDate: new Date('2026-12-01T00:00:00.000Z'),
      locationName: 'CLSU Food Court',
      latitude: 15.735491,
      longitude: 120.931789,
      hideExactLocation: true,
      photoUrl: null,
      photoStorageKey: null,
      isDeleted: false,
      deletedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      category: sampleCategory,
      author: {
        id: 'other-user',
        displayName: 'Finder',
        profilePhotoUrl: null,
      },
    });

    const res = await request(app)
      .get('/api/reports/rep-3')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(res.body.report.latitude).toBe(15.735);
    expect(res.body.report.longitude).toBe(120.932);
  });

  it('POST /api/reports/:id/remove requires ADMIN role and logs AuditLog', async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce(activeUser);
    const forbiddenRes = await request(app)
      .post('/api/reports/rep-1/remove')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ reason: 'Spam' });
    expect(forbiddenRes.status).toBe(403);

    mockPrisma.user.findUnique.mockResolvedValueOnce(adminUser);
    mockPrisma.report.findFirst.mockResolvedValueOnce({
      id: 'rep-1',
      authorId: 'user-1',
      status: 'ACTIVE',
      isDeleted: false,
    });
    mockPrisma.report.update.mockResolvedValueOnce({
      id: 'rep-1',
      authorId: 'user-1',
      categoryId: 'cat-1',
      type: 'LOST',
      status: 'REMOVED',
      itemName: 'Spam Listing',
      description: 'Removed listing',
      incidentDate: new Date(),
      locationName: 'Campus',
      latitude: 15.735,
      longitude: 120.931,
      hideExactLocation: false,
      photoUrl: null,
      photoStorageKey: null,
      isDeleted: false,
      deletedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      category: sampleCategory,
      author: { id: 'user-1', displayName: 'Student One', profilePhotoUrl: null },
    });
    mockPrisma.auditLog.create.mockResolvedValueOnce({ id: 'audit-1' });

    const okRes = await request(app)
      .post('/api/reports/rep-1/remove')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Inappropriate listing' });

    expect(okRes.status).toBe(200);
    expect(okRes.body.report.status).toBe('REMOVED');
    expect(mockPrisma.auditLog.create).toHaveBeenCalledTimes(1);
  });

  it('GET /api/config/public returns configurable mapTileUrl and handover locations', async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce(activeUser);
    mockPrisma.handoverLocation.findMany.mockResolvedValueOnce([
      {
        id: 'hl-1',
        name: 'CLSU Main Library Lobby',
        description: 'Public lobby',
        latitude: 15.7364,
        longitude: 120.9309,
      },
    ]);

    const res = await request(app)
      .get('/api/config/public')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(res.body.mapTileUrl).toContain('openstreetmap.org');
    expect(res.body.handoverLocations).toHaveLength(1);
  });
});
