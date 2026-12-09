import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    $queryRaw: vi.fn(),
    $transaction: vi.fn(),
    user: { findUnique: vi.fn() },
    handoverLocation: { findFirst: vi.fn(), findMany: vi.fn(), create: vi.fn() },
    claim: { findUnique: vi.fn(), update: vi.fn() },
    report: { update: vi.fn() },
    handover: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    auditLog: { create: vi.fn() },
  },
}));

vi.mock('../config/prisma', () => ({
  prisma: mockPrisma,
}));

import { createApp } from '../app';
import { hashSecretValue, signAccessToken } from '../utils/crypto';

const ownerUser = {
  id: 'owner-1',
  email: 'owner@clsu2.edu.ph',
  displayName: 'Finder Owner',
  profilePhotoUrl: null,
  role: 'GENERAL_USER' as const,
  status: 'ACTIVE' as const,
  emailVerifiedAt: new Date(),
  createdAt: new Date(),
};

const claimantUser = {
  id: 'claimant-1',
  email: 'claimant@clsu2.edu.ph',
  displayName: 'Claimant User',
  profilePhotoUrl: null,
  role: 'GENERAL_USER' as const,
  status: 'ACTIVE' as const,
  emailVerifiedAt: new Date(),
  createdAt: new Date(),
};

const adminUser = {
  id: 'admin-1',
  email: 'admin@clsu2.edu.ph',
  displayName: 'Admin User',
  profilePhotoUrl: null,
  role: 'ADMIN' as const,
  status: 'ACTIVE' as const,
  emailVerifiedAt: new Date(),
  createdAt: new Date(),
};

describe('Phase 5 Secure Handover & Verification Code API', () => {
  const app = createApp();
  const ownerToken = signAccessToken('owner-1', 'GENERAL_USER');
  const claimantToken = signAccessToken('claimant-1', 'GENERAL_USER');
  const adminToken = signAccessToken('admin-1', 'ADMIN');

  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.$transaction.mockImplementation(async (ops: Promise<unknown>[]) =>
      Promise.all(ops)
    );
  });

  it('POST /api/handovers initiates handover with hashed code returned only to claimant', async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce(claimantUser);
    mockPrisma.claim.findUnique.mockResolvedValueOnce({
      id: 'claim-1',
      claimantId: 'claimant-1',
      status: 'ACCEPTED',
      handover: null,
      report: { id: 'rep-1', authorId: 'owner-1' },
    });
    mockPrisma.handoverLocation.findFirst.mockResolvedValueOnce({
      id: 'loc-1',
      name: 'CLSU Main Library Lobby',
      isActive: true,
    });
    mockPrisma.handover.create.mockResolvedValueOnce({
      id: 'ho-1',
      claimId: 'claim-1',
      status: 'INITIATED',
      handoverLocationId: 'loc-1',
      handoverLocation: {
        id: 'loc-1',
        name: 'CLSU Main Library Lobby',
        description: null,
        latitude: 15.7364,
        longitude: 120.9309,
        isActive: true,
      },
      customLocationName: null,
      scheduledAt: null,
      notes: null,
      codeExpiresAt: new Date(Date.now() + 86400000),
      codeVerifiedAt: null,
      ownerConfirmedAt: null,
      claimantConfirmedAt: null,
      disputeReason: null,
      resolutionNote: null,
      resolvedAt: null,
      completedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      claim: {
        id: 'claim-1',
        claimantId: 'claimant-1',
        reportId: 'rep-1',
        report: { authorId: 'owner-1', itemName: 'Tumbler' },
      },
    });

    const res = await request(app)
      .post('/api/handovers')
      .set('Authorization', `Bearer ${claimantToken}`)
      .send({ claimId: 'claim-1', handoverLocationId: 'loc-1' });

    expect(res.status).toBe(201);
    expect(res.body.verificationCode).toMatch(/^[A-Z0-9]{6}$/);
    const createCall = mockPrisma.handover.create.mock.calls[0][0];
    expect(createCall.data.verificationCodeHash).toBe(
      hashSecretValue(`claim-1:${res.body.verificationCode}`)
    );
    expect(createCall.data.verificationCodeHash).not.toBe(res.body.verificationCode);
  });

  it('POST /api/handovers/:id/confirm blocks confirmation until code is verified', async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce(ownerUser);
    mockPrisma.handover.findUnique.mockResolvedValueOnce({
      id: 'ho-1',
      claimId: 'claim-1',
      status: 'INITIATED',
      codeVerifiedAt: null,
      ownerConfirmedAt: null,
      claimantConfirmedAt: null,
      claim: {
        id: 'claim-1',
        claimantId: 'claimant-1',
        reportId: 'rep-1',
        report: { authorId: 'owner-1', itemName: 'Tumbler' },
      },
    });

    const res = await request(app)
      .post('/api/handovers/ho-1/confirm')
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('CODE_NOT_VERIFIED');
  });

  it('POST /api/handovers/:id/confirm does NOT complete handover on single-party confirmation', async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce(ownerUser);
    mockPrisma.handover.findUnique.mockResolvedValueOnce({
      id: 'ho-1',
      claimId: 'claim-1',
      status: 'CODE_VERIFIED',
      codeVerifiedAt: new Date(),
      ownerConfirmedAt: null,
      claimantConfirmedAt: null,
      handoverLocationId: null,
      handoverLocation: null,
      customLocationName: 'Main Gate',
      scheduledAt: null,
      notes: null,
      codeExpiresAt: new Date(Date.now() + 86400000),
      disputeReason: null,
      resolutionNote: null,
      resolvedAt: null,
      completedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      claim: {
        id: 'claim-1',
        claimantId: 'claimant-1',
        reportId: 'rep-1',
        report: { authorId: 'owner-1', itemName: 'Tumbler' },
      },
    });
    mockPrisma.handover.update.mockResolvedValueOnce({
      id: 'ho-1',
      claimId: 'claim-1',
      status: 'CODE_VERIFIED',
      codeVerifiedAt: new Date(),
      ownerConfirmedAt: new Date(),
      claimantConfirmedAt: null,
      handoverLocationId: null,
      handoverLocation: null,
      customLocationName: 'Main Gate',
      scheduledAt: null,
      notes: null,
      codeExpiresAt: new Date(Date.now() + 86400000),
      disputeReason: null,
      resolutionNote: null,
      resolvedAt: null,
      completedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      claim: {
        id: 'claim-1',
        claimantId: 'claimant-1',
        reportId: 'rep-1',
        report: { authorId: 'owner-1', itemName: 'Tumbler' },
      },
    });

    const res = await request(app)
      .post('/api/handovers/ho-1/confirm')
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.handover.status).toBe('CODE_VERIFIED');
    expect(res.body.handover.ownerConfirmedAt).toBeTruthy();
    expect(res.body.handover.claimantConfirmedAt).toBeNull();
  });

  it('POST /api/handovers/:id/resolve allows ADMIN to resolve disputed handover', async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce(adminUser);
    mockPrisma.handover.findUnique.mockResolvedValueOnce({
      id: 'ho-1',
      claimId: 'claim-1',
      status: 'DISPUTED',
      claim: {
        id: 'claim-1',
        claimantId: 'claimant-1',
        reportId: 'rep-1',
        report: { authorId: 'owner-1', itemName: 'Tumbler' },
      },
    });
    mockPrisma.handover.update.mockResolvedValueOnce({
      id: 'ho-1',
      claimId: 'claim-1',
      status: 'COMPLETED',
      handoverLocationId: null,
      handoverLocation: null,
      customLocationName: 'Main Gate',
      scheduledAt: null,
      notes: null,
      codeExpiresAt: new Date(),
      codeVerifiedAt: new Date(),
      ownerConfirmedAt: new Date(),
      claimantConfirmedAt: new Date(),
      disputeReason: 'Miscommunication',
      resolutionNote: 'Resolved as COMPLETED',
      resolvedAt: new Date(),
      completedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
      claim: {
        id: 'claim-1',
        claimantId: 'claimant-1',
        reportId: 'rep-1',
        report: { authorId: 'owner-1', itemName: 'Tumbler' },
      },
    });
    mockPrisma.claim.update.mockResolvedValueOnce({ id: 'claim-1', status: 'COMPLETED' });
    mockPrisma.report.update.mockResolvedValueOnce({ id: 'rep-1', status: 'RECOVERED' });
    mockPrisma.auditLog.create.mockResolvedValueOnce({ id: 'audit-2' });

    const res = await request(app)
      .post('/api/handovers/ho-1/resolve')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ outcome: 'COMPLETED', resolutionNote: 'Verified both parties' });

    expect(res.status).toBe(200);
    expect(res.body.handover.status).toBe('COMPLETED');
  });
});
