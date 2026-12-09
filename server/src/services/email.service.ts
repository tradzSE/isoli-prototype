import nodemailer from 'nodemailer';
import { env } from '../config/env';

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface EmailProvider {
  send(message: EmailMessage): Promise<void>;
}

class ConsoleEmailProvider implements EmailProvider {
  async send(message: EmailMessage): Promise<void> {
    if (env.NODE_ENV === 'test') {
      return;
    }
    console.info(
      `[Email:Console] To=${message.to} | Subject="${message.subject}" | Body="${message.text}"`
    );
  }
}

class SmtpEmailProvider implements EmailProvider {
  private readonly transporter;

  constructor() {
    this.transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    });
  }

  async send(message: EmailMessage): Promise<void> {
    await this.transporter.sendMail({
      from: env.EMAIL_FROM,
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
    });
  }
}

function createEmailProvider(): EmailProvider {
  if (env.EMAIL_PROVIDER === 'smtp') {
    return new SmtpEmailProvider();
  }
  return new ConsoleEmailProvider();
}

export const emailService = createEmailProvider();

export async function sendVerificationOtpEmail(to: string, otp: string): Promise<void> {
  await emailService.send({
    to,
    subject: 'ISOLI — Verify Your CLSU Email Address',
    text: `Your ISOLI email verification code is: ${otp}. It expires in ${env.OTP_EXPIRES_MINUTES} minutes.`,
    html: `<p>Your ISOLI email verification code is: <strong>${otp}</strong></p><p>This code expires in ${env.OTP_EXPIRES_MINUTES} minutes.</p>`,
  });
}

export async function sendPasswordResetOtpEmail(to: string, otp: string): Promise<void> {
  await emailService.send({
    to,
    subject: 'ISOLI — Password Reset Verification Code',
    text: `Your ISOLI password reset code is: ${otp}. It expires in ${env.OTP_EXPIRES_MINUTES} minutes. If you did not request this, ignore this email.`,
    html: `<p>Your ISOLI password reset code is: <strong>${otp}</strong></p><p>This code expires in ${env.OTP_EXPIRES_MINUTES} minutes.</p>`,
  });
}
