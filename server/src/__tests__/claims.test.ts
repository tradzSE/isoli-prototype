import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    $queryRaw: vi.fn(),
    $transaction: vi.fn(),
    user: { findUnique: vi.fn() },
    report: { findFirst: vi.fn(), update: vi.fn() },
    claim: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    message: {
      findMany: vi.fn(),
      create: vi.fn(),
      updateMany: vi.fn(),
    },
  },
}));

vi.mock('../config/prisma', () => ({
  prisma: mockPrisma,
}));

import { createApp } from '../app';
import { signAccessToken } from '../utils/crypto';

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

const sampleClaim = {
  id: 'claim-1',
  reportId: 'rep-1',
  claimantId: 'claimant-1',
  status: 'PENDING' as const,
  proofDescription: 'Has my student ID sticker inside the case',
  responderNote: null,
  respondedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  claimant: { id: 'claimant-1', displayName: 'Claimant User', profilePhotoUrl: null },
  report: {
    id: 'rep-1',
    type: 'FOUND' as const,
    itemName: 'Blue Tumbler',
    locationName: 'CLSU Main Library',
    photoUrl: null,
    authorId: 'owner-1',
    author: { id: 'owner-1', displayName: 'Finder Owner', profilePhotoUrl: null },
  },
};

describe('Phase 4 Claims & Private Messaging API', () => {
  const app = createApp();
  const ownerToken = signAccessToken('owner-1', 'GENERAL_USER');
  const claimantToken = signAccessToken('claimant-1', 'GENERAL_USER');
  const adminToken = signAccessToken('admin-1', 'ADMIN');

  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.$transaction.mockImplementation(
      async (opsOrFn: Promise<unknown>[] | ((tx: typeof mockPrisma) => Promise<unknown>)) =>
        typeof opsOrFn === 'function' ? opsOrFn(mockPrisma) : Promise.all(opsOrFn)
    );
  });

  it('POST /api/claims prevents claiming your own report', async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce(ownerUser);
    mockPrisma.report.findFirst.mockResolvedValueOnce({
      id: 'rep-1',
      authorId: 'owner-1',
      type: 'FOUND',
      status: 'ACTIVE',
      isDeleted: false,
    });

    const res = await request(app)
      .post('/api/claims')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        reportId: 'rep-1',
        proofDescription: 'It has my initials engraved underneath',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('CLAIM_OWN_REPORT');
  });

  it('POST /api/claims/:id/respond blocks claimant from approving their own claim', async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce(claimantUser);
    mockPrisma.claim.findUnique.mockResolvedValueOnce(sampleClaim);

    const res = await request(app)
      .post('/api/claims/claim-1/respond')
      .set('Authorization', `Bearer ${claimantToken}`)
      .send({ decision: 'ACCEPTED' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('POST /api/claims/:id/respond allows report owner to accept claim', async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce(ownerUser);
    mockPrisma.claim.findUnique.mockResolvedValueOnce(sampleClaim);
    mockPrisma.claim.update.mockResolvedValueOnce({
      ...sampleClaim,
      status: 'ACCEPTED',
      respondedAt: new Date(),
    });
    mockPrisma.report.update.mockResolvedValueOnce({ id: 'rep-1', status: 'CLAIMED' });

    const res = await request(app)
      .post('/api/claims/claim-1/respond')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ decision: 'ACCEPTED' });

    expect(res.status).toBe(200);
    expect(res.body.claim.status).toBe('ACCEPTED');
  });

  it('GET /api/claims/:claimId/messages enforces privacy — blocks non-participants including ADMIN', async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce(adminUser);
    mockPrisma.claim.findUnique.mockResolvedValueOnce({
      id: 'claim-1',
      claimantId: 'claimant-1',
      status: 'PENDING',
      report: { authorId: 'owner-1' },
    });

    const res = await request(app)
      .get('/api/claims/claim-1/messages')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('POST /api/claims/:claimId/messages allows authorized participant to send message', async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce(claimantUser);
    mockPrisma.claim.findUnique.mockResolvedValueOnce({
      id: 'claim-1',
      claimantId: 'claimant-1',
      status: 'PENDING',
      report: { authorId: 'owner-1' },
    });
    mockPrisma.message.create.mockResolvedValueOnce({
      id: 'msg-1',
      claimId: 'claim-1',
      senderId: 'claimant-1',
      content: 'Hi! The sticker says CLSU-2026.',
      readAt: null,
      createdAt: new Date(),
      sender: { id: 'claimant-1', displayName: 'Claimant User', profilePhotoUrl: null },
    });

    const res = await request(app)
      .post('/api/claims/claim-1/messages')
      .set('Authorization', `Bearer ${claimantToken}`)
      .send({ content: 'Hi! The sticker says CLSU-2026.' });

    expect(res.status).toBe(201);
    expect(res.body.message.content).toBe('Hi! The sticker says CLSU-2026.');
  });
});
