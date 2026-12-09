import type { Request, Response } from 'express';
import {
  loginUser,
  logoutUser,
  refreshUserSession,
  registerUser,
  requestPasswordReset,
  resendVerificationOtp,
  resetPassword,
  verifyUserEmail,
} from '../services/auth.service';

export async function registerController(req: Request, res: Response): Promise<void> {
  const result = await registerUser(req.body);
  res.status(201).json(result);
}

export async function verifyEmailController(req: Request, res: Response): Promise<void> {
  const result = await verifyUserEmail(req.body);
  res.status(200).json(result);
}

export async function resendOtpController(req: Request, res: Response): Promise<void> {
  const result = await resendVerificationOtp(req.body);
  res.status(200).json(result);
}

export async function loginController(req: Request, res: Response): Promise<void> {
  const result = await loginUser(req.body);
  res.status(200).json(result);
}

export async function adminLoginController(req: Request, res: Response): Promise<void> {
  const result = await loginUser(req.body, { requiredRole: 'ADMIN' });
  res.status(200).json(result);
}

export async function refreshController(req: Request, res: Response): Promise<void> {
  const result = await refreshUserSession(req.body.refreshToken);
  res.status(200).json(result);
}

export async function logoutController(req: Request, res: Response): Promise<void> {
  await logoutUser(req.body.refreshToken);
  res.status(200).json({ message: 'Logged out successfully' });
}

export async function forgotPasswordController(req: Request, res: Response): Promise<void> {
  const result = await requestPasswordReset(req.body);
  res.status(200).json(result);
}

export async function resetPasswordController(req: Request, res: Response): Promise<void> {
  const result = await resetPassword(req.body);
  res.status(200).json(result);
}
