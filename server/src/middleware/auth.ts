import type { NextFunction, Request, Response } from 'express';
import type { UserRole } from '@isoli/shared';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/errors';
import { verifyAccessToken } from '../utils/crypto';

export interface AuthenticatedUser {
  id: string;
  email: string;
  displayName: string;
  profilePhotoUrl: string | null;
  role: UserRole;
  status: 'PENDING_VERIFICATION' | 'ACTIVE' | 'RESTRICTED' | 'SUSPENDED';
  emailVerifiedAt: Date | null;
  createdAt: Date;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new AppError(401, 'UNAUTHORIZED', 'Missing or invalid authorization header'));
  }

  const token = authHeader.slice(7).trim();
  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch {
    return next(new AppError(401, 'INVALID_TOKEN', 'Access token is invalid or expired'));
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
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

  if (!user) {
    return next(new AppError(401, 'UNAUTHORIZED', 'Account no longer exists'));
  }

  if (user.status === 'PENDING_VERIFICATION' || !user.emailVerifiedAt) {
    return next(new AppError(403, 'EMAIL_NOT_VERIFIED', 'Please verify your email address first'));
  }

  if (user.status === 'SUSPENDED') {
    return next(new AppError(403, 'ACCOUNT_SUSPENDED', 'Your account has been suspended'));
  }

  req.user = user;
  next();
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
    }
    if (!roles.includes(req.user.role)) {
      return next(new AppError(403, 'FORBIDDEN', 'You do not have permission to access this resource'));
    }
    next();
  };
}
