import type {
  AuthResponse,
  ForgotPasswordInput,
  LoginInput,
  PublicUser,
  RegisterInput,
  ResendOtpInput,
  ResetPasswordInput,
  UpdateProfileInput,
  VerifyEmailInput,
} from '@isoli/shared';
import type { OtpPurpose, User } from '@prisma/client';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { AppError } from '../utils/errors';
import {
  generateNumericOtp,
  hashPassword,
  hashSecretValue,
  isAllowedInstitutionalEmail,
  signAccessToken,
  signRefreshToken,
  verifyPassword,
  verifyRefreshToken,
} from '../utils/crypto';
import { sendPasswordResetOtpEmail, sendVerificationOtpEmail } from './email.service';

export function toPublicUser(user: Pick<
  User,
  'id' | 'email' | 'displayName' | 'profilePhotoUrl' | 'role' | 'status' | 'emailVerifiedAt' | 'createdAt'
>): PublicUser {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    profilePhotoUrl: user.profilePhotoUrl,
    role: user.role,
    status: user.status,
    emailVerifiedAt: user.emailVerifiedAt ? user.emailVerifiedAt.toISOString() : null,
    createdAt: user.createdAt.toISOString(),
  };
}

async function createAndStoreOtp(userId: string, purpose: OtpPurpose): Promise<string> {
  const otp = generateNumericOtp(6);
  const codeHash = hashSecretValue(otp);
  const expiresAt = new Date(Date.now() + env.OTP_EXPIRES_MINUTES * 60 * 1000);

  await prisma.$transaction([
    prisma.otpToken.updateMany({
      where: { userId, purpose, usedAt: null },
      data: { usedAt: new Date() },
    }),
    prisma.otpToken.create({
      data: {
        userId,
        purpose,
        codeHash,
        expiresAt,
      },
    }),
  ]);

  return otp;
}

async function verifyStoredOtp(userId: string, purpose: OtpPurpose, otp: string): Promise<void> {
  const tokenRecord = await prisma.otpToken.findFirst({
    where: {
      userId,
      purpose,
      usedAt: null,
    },
    orderBy: { createdAt: 'desc' },
  });

  if (!tokenRecord) {
    throw new AppError(400, 'OTP_INVALID', 'Invalid or expired verification code');
  }

  if (tokenRecord.expiresAt.getTime() < Date.now()) {
    await prisma.otpToken.update({
      where: { id: tokenRecord.id },
      data: { usedAt: new Date() },
    });
    throw new AppError(400, 'OTP_EXPIRED', 'Verification code has expired');
  }

  if (tokenRecord.attempts >= env.OTP_MAX_ATTEMPTS) {
    throw new AppError(429, 'OTP_MAX_ATTEMPTS', 'Too many failed attempts. Please request a new code.');
  }

  const submittedHash = hashSecretValue(otp);
  if (submittedHash !== tokenRecord.codeHash) {
    await prisma.otpToken.update({
      where: { id: tokenRecord.id },
      data: { attempts: { increment: 1 } },
    });
    throw new AppError(400, 'OTP_INVALID', 'Invalid verification code');
  }

  await prisma.otpToken.update({
    where: { id: tokenRecord.id },
    data: { usedAt: new Date() },
  });
}

async function issueSessionTokens(user: Pick<User, 'id' | 'role'>) {
  const accessToken = signAccessToken(user.id, user.role);
  const { token: refreshToken } = signRefreshToken(user.id);
  const tokenHash = hashSecretValue(refreshToken);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash,
      expiresAt,
    },
  });

  return { accessToken, refreshToken };
}

export async function registerUser(input: RegisterInput): Promise<{ message: string; email: string }> {
  const email = input.email.trim().toLowerCase();

  if (!isAllowedInstitutionalEmail(email, env.allowedEmailDomainsList)) {
    throw new AppError(
      400,
      'INVALID_EMAIL_DOMAIN',
      'Registration requires an authorized CLSU institutional email address'
    );
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new AppError(409, 'EMAIL_ALREADY_EXISTS', 'An account with this email already exists');
  }

  const passwordHash = await hashPassword(input.password);

  const user = await prisma.user.create({
    data: {
      email,
      displayName: input.displayName.trim(),
      passwordHash,
      role: 'GENERAL_USER',
      status: 'PENDING_VERIFICATION',
    },
  });

  const otp = await createAndStoreOtp(user.id, 'EMAIL_VERIFICATION');
  await sendVerificationOtpEmail(user.email, otp);

  return {
    message: 'Registration successful. Please check your email for the verification code.',
    email: user.email,
  };
}

export async function verifyUserEmail(input: VerifyEmailInput): Promise<AuthResponse> {
  const email = input.email.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email } });

  if (!user) {
    throw new AppError(400, 'OTP_INVALID', 'Invalid verification request');
  }

  if (user.status !== 'PENDING_VERIFICATION' && user.emailVerifiedAt) {
    throw new AppError(400, 'ALREADY_VERIFIED', 'Email address is already verified');
  }

  await verifyStoredOtp(user.id, 'EMAIL_VERIFICATION', input.otp);

  const updatedUser = await prisma.user.update({
    where: { id: user.id },
    data: {
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
    },
  });

  const tokens = await issueSessionTokens(updatedUser);
  return {
    user: toPublicUser(updatedUser),
    tokens,
  };
}

export async function resendVerificationOtp(input: ResendOtpInput): Promise<{ message: string }> {
  const email = input.email.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email } });

  if (user && user.status === 'PENDING_VERIFICATION') {
    const otp = await createAndStoreOtp(user.id, 'EMAIL_VERIFICATION');
    await sendVerificationOtpEmail(user.email, otp);
  }

  return {
    message: 'If your account requires verification, a new code has been sent.',
  };
}

export async function loginUser(
  input: LoginInput,
  options?: { requiredRole?: 'ADMIN' }
): Promise<AuthResponse> {
  const email = input.email.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email } });

  if (!user) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const passwordValid = await verifyPassword(input.password, user.passwordHash);
  if (!passwordValid) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  if (user.status === 'PENDING_VERIFICATION' || !user.emailVerifiedAt) {
    throw new AppError(403, 'EMAIL_NOT_VERIFIED', 'Please verify your email address before logging in');
  }

  if (user.status === 'SUSPENDED') {
    throw new AppError(403, 'ACCOUNT_SUSPENDED', 'This account has been suspended');
  }

  if (options?.requiredRole && user.role !== options.requiredRole) {
    throw new AppError(403, 'FORBIDDEN', 'Administrator access is required');
  }

  const tokens = await issueSessionTokens(user);
  return {
    user: toPublicUser(user),
    tokens,
  };
}

export async function refreshUserSession(refreshToken: string): Promise<AuthResponse> {
  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token is invalid or expired');
  }

  const tokenHash = hashSecretValue(refreshToken);
  const existingToken = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (
    !existingToken ||
    existingToken.revokedAt ||
    existingToken.expiresAt.getTime() < Date.now() ||
    existingToken.userId !== payload.sub
  ) {
    throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token is invalid or expired');
  }

  if (existingToken.user.status === 'SUSPENDED') {
    throw new AppError(403, 'ACCOUNT_SUSPENDED', 'This account has been suspended');
  }

  await prisma.refreshToken.update({
    where: { id: existingToken.id },
    data: { revokedAt: new Date() },
  });

  const tokens = await issueSessionTokens(existingToken.user);
  return {
    user: toPublicUser(existingToken.user),
    tokens,
  };
}

export async function logoutUser(refreshToken: string): Promise<void> {
  const tokenHash = hashSecretValue(refreshToken);
  await prisma.refreshToken.updateMany({
    where: { tokenHash, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function requestPasswordReset(input: ForgotPasswordInput): Promise<{ message: string }> {
  const email = input.email.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email } });

  if (user && user.status !== 'SUSPENDED' && user.emailVerifiedAt) {
    const otp = await createAndStoreOtp(user.id, 'PASSWORD_RESET');
    await sendPasswordResetOtpEmail(user.email, otp);
  }

  return {
    message: 'If an eligible account exists, a password reset code has been sent.',
  };
}

export async function resetPassword(input: ResetPasswordInput): Promise<{ message: string }> {
  const email = input.email.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email } });

  if (!user) {
    throw new AppError(400, 'OTP_INVALID', 'Invalid password reset request');
  }

  await verifyStoredOtp(user.id, 'PASSWORD_RESET', input.otp);

  const passwordHash = await hashPassword(input.newPassword);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    }),
    prisma.refreshToken.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);

  return {
    message: 'Password has been reset successfully. You can now log in.',
  };
}

export async function updateUserProfile(
  userId: string,
  input: UpdateProfileInput
): Promise<PublicUser> {
  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      ...(input.displayName !== undefined ? { displayName: input.displayName.trim() } : {}),
      ...(input.profilePhotoUrl !== undefined ? { profilePhotoUrl: input.profilePhotoUrl } : {}),
    },
  });

  return toPublicUser(updated);
}
