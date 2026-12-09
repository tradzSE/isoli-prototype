import { Router } from 'express';
import {
  forgotPasswordSchema,
  loginSchema,
  refreshTokenSchema,
  registerSchema,
  resendOtpSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from '@isoli/shared';
import {
  adminLoginController,
  forgotPasswordController,
  loginController,
  logoutController,
  refreshController,
  registerController,
  resendOtpController,
  resetPasswordController,
  verifyEmailController,
} from '../controllers/auth.controller';
import { validateBody } from '../middleware/validate';
import { authRateLimiter, otpRateLimiter } from '../middleware/rateLimit';
import { asyncHandler } from '../utils/errors';

export const authRouter = Router();

authRouter.post(
  '/register',
  authRateLimiter,
  validateBody(registerSchema),
  asyncHandler(registerController)
);

authRouter.post(
  '/verify-email',
  otpRateLimiter,
  validateBody(verifyEmailSchema),
  asyncHandler(verifyEmailController)
);

authRouter.post(
  '/resend-otp',
  otpRateLimiter,
  validateBody(resendOtpSchema),
  asyncHandler(resendOtpController)
);

authRouter.post(
  '/login',
  authRateLimiter,
  validateBody(loginSchema),
  asyncHandler(loginController)
);

authRouter.post(
  '/admin/login',
  authRateLimiter,
  validateBody(loginSchema),
  asyncHandler(adminLoginController)
);

authRouter.post(
  '/refresh',
  validateBody(refreshTokenSchema),
  asyncHandler(refreshController)
);

authRouter.post(
  '/logout',
  validateBody(refreshTokenSchema),
  asyncHandler(logoutController)
);

authRouter.post(
  '/forgot-password',
  otpRateLimiter,
  validateBody(forgotPasswordSchema),
  asyncHandler(forgotPasswordController)
);

authRouter.post(
  '/reset-password',
  otpRateLimiter,
  validateBody(resetPasswordSchema),
  asyncHandler(resetPasswordController)
);
