import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

const { mockPrisma, sendEmailMock } = vi.hoisted(() => ({
  mockPrisma: {
    $queryRaw: vi.fn(),
    $transaction: vi.fn(),
    user: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    otpToken: {
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    refreshToken: {
      create: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
  },
  sendEmailMock: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../config/prisma', () => ({
  prisma: mockPrisma,
}));

vi.mock('../services/email.service', () => ({
  sendVerificationOtpEmail: sendEmailMock,
  sendPasswordResetOtpEmail: sendEmailMock,
}));

import { createApp } from '../app';
import {
  generateNumericOtp,
  hashPassword,
  hashSecretValue,
  isAllowedInstitutionalEmail,
  signAccessToken,
  verifyAccessToken,
} from '../utils/crypto';

describe('Crypto & Domain Utilities', () => {
  it('validates allowed CLSU institutional email domains', () => {
    const allowed = ['clsu2.edu.ph', 'clsu.edu.ph'];
    expect(isAllowedInstitutionalEmail('student@clsu2.edu.ph', allowed)).toBe(true);
    expect(isAllowedInstitutionalEmail('faculty@clsu.edu.ph', allowed)).toBe(true);
    expect(isAllowedInstitutionalEmail('user@gmail.com', allowed)).toBe(false);
    expect(isAllowedInstitutionalEmail('invalid-email', allowed)).toBe(false);
  });

  it('generates 6-digit OTPs and hashes them deterministically', () => {
    const otp = generateNumericOtp(6);
    expect(otp).toMatch(/^\d{6}$/);
    expect(hashSecretValue(otp)).not.toBe(otp);
    expect(hashSecretValue(otp)).toHaveLength(64);
  });

  it('signs and verifies JWT access tokens', () => {
    const token = signAccessToken('user-123', 'GENERAL_USER');
    const decoded = verifyAccessToken(token);
    expect(decoded.sub).toBe('user-123');
    expect(decoded.role).toBe('GENERAL_USER');
  });
});

describe('Phase 1 Auth & User API', () => {
  const app = createApp();

  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.$transaction.mockImplementation(async (ops: Promise<unknown>[]) =>
      Promise.all(ops)
    );
  });

  it('GET /api/health returns ok when database is reachable', async () => {
    mockPrisma.$queryRaw.mockResolvedValueOnce([{ '1': 1 }]);
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.database).toBe('connected');
  });

  it('POST /api/auth/register rejects non-institutional email domains', async () => {
    const res = await request(app).post('/api/auth/register').send({
      email: 'outsider@gmail.com',
      displayName: 'Test User',
      password: 'Password123',
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_EMAIL_DOMAIN');
  });

  it('POST /api/auth/register creates GENERAL_USER and sends hashed OTP', async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce(null);
    mockPrisma.user.create.mockResolvedValueOnce({
      id: 'u1',
      email: 'juan@clsu2.edu.ph',
      displayName: 'Juan Dela Cruz',
      role: 'GENERAL_USER',
      status: 'PENDING_VERIFICATION',
    });
    mockPrisma.otpToken.updateMany.mockResolvedValueOnce({ count: 0 });
    mockPrisma.otpToken.create.mockResolvedValueOnce({ id: 'otp1' });

    const res = await request(app).post('/api/auth/register').send({
      email: 'juan@clsu2.edu.ph',
      displayName: 'Juan Dela Cruz',
      password: 'Password123',
    });

    expect(res.status).toBe(201);
    expect(res.body.email).toBe('juan@clsu2.edu.ph');
    expect(sendEmailMock).toHaveBeenCalledTimes(1);
    const [, sentOtp] = sendEmailMock.mock.calls[0];
    expect(sentOtp).toMatch(/^\d{6}$/);
    const createCallArg = mockPrisma.otpToken.create.mock.calls[0][0];
    expect(createCallArg.data.codeHash).toBe(hashSecretValue(sentOtp));
    expect(createCallArg.data.codeHash).not.toBe(sentOtp);
  });

  it('POST /api/auth/login blocks unverified accounts', async () => {
    const passwordHash = await hashPassword('Password123');
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: 'u1',
      email: 'juan@clsu2.edu.ph',
      passwordHash,
      displayName: 'Juan',
      profilePhotoUrl: null,
      role: 'GENERAL_USER',
      status: 'PENDING_VERIFICATION',
      emailVerifiedAt: null,
      createdAt: new Date(),
    });

    const res = await request(app).post('/api/auth/login').send({
      email: 'juan@clsu2.edu.ph',
      password: 'Password123',
    });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('EMAIL_NOT_VERIFIED');
  });

  it('POST /api/auth/admin/login rejects GENERAL_USER and accepts ADMIN', async () => {
    const passwordHash = await hashPassword('AdminPass123');

    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: 'u1',
      email: 'juan@clsu2.edu.ph',
      passwordHash,
      displayName: 'Juan',
      profilePhotoUrl: null,
      role: 'GENERAL_USER',
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
      createdAt: new Date(),
    });

    const userRes = await request(app).post('/api/auth/admin/login').send({
      email: 'juan@clsu2.edu.ph',
      password: 'AdminPass123',
    });
    expect(userRes.status).toBe(403);
    expect(userRes.body.error.code).toBe('FORBIDDEN');

    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: 'a1',
      email: 'admin@clsu.edu.ph',
      passwordHash,
      displayName: 'ISOLI Admin',
      profilePhotoUrl: null,
      role: 'ADMIN',
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
      createdAt: new Date(),
    });
    mockPrisma.refreshToken.create.mockResolvedValueOnce({ id: 'rt1' });

    const adminRes = await request(app).post('/api/auth/admin/login').send({
      email: 'admin@clsu.edu.ph',
      password: 'AdminPass123',
    });
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.user.role).toBe('ADMIN');
    expect(adminRes.body.tokens.accessToken).toBeTruthy();
  });

  it('GET /api/users/me requires authentication and returns user profile', async () => {
    const unauthRes = await request(app).get('/api/users/me');
    expect(unauthRes.status).toBe(401);

    const token = signAccessToken('u1', 'GENERAL_USER');
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: 'u1',
      email: 'juan@clsu2.edu.ph',
      displayName: 'Juan',
      profilePhotoUrl: null,
      role: 'GENERAL_USER',
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
      createdAt: new Date(),
    });

    const authRes = await request(app)
      .get('/api/users/me')
      .set('Authorization', `Bearer ${token}`);
    expect(authRes.status).toBe(200);
    expect(authRes.body.user.email).toBe('juan@clsu2.edu.ph');
  });
});
