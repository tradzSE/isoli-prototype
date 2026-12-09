# ISOLI Database Schema (Phase 1)

Managed via Prisma (`server/prisma/schema.prisma`) targeting MySQL 8.0:

- `User`: Account identity, bcrypt `passwordHash`, `role` (`GENERAL_USER` | `ADMIN`), `status` (`PENDING_VERIFICATION` | `ACTIVE` | `RESTRICTED` | `SUSPENDED`), `emailVerifiedAt`.
- `OtpToken`: SHA-256 hashed 6-digit OTPs for `EMAIL_VERIFICATION` and `PASSWORD_RESET`, expiry timestamp, attempt counter, and `usedAt`.
- `RefreshToken`: SHA-256 hashed refresh tokens with expiry and revocation tracking.
- `Category` & `HandoverLocation`: Reference tables seeded for upcoming phases.
- `AuditLog`: Security and administrative audit trail.
