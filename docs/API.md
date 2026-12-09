# ISOLI API Reference (Phase 1)

Base URL: `/api`

- `GET /api/health` — Server and MySQL health check.
- `POST /api/auth/register` — Register a `GENERAL_USER` with an allowed CLSU email domain.
- `POST /api/auth/verify-email` — Verify 6-digit OTP and issue access/refresh tokens.
- `POST /api/auth/resend-otp` — Resend verification OTP (rate-limited).
- `POST /api/auth/login` — Authenticate verified `ACTIVE`/`RESTRICTED` user.
- `POST /api/auth/admin/login` — Authenticate verified `ADMIN` user.
- `POST /api/auth/refresh` — Rotate refresh token and issue new tokens.
- `POST /api/auth/logout` — Revoke refresh token.
- `POST /api/auth/forgot-password` — Request password reset OTP.
- `POST /api/auth/reset-password` — Verify reset OTP, update password, and revoke active refresh tokens.
- `GET /api/users/me` — Get authenticated user profile.
- `PATCH /api/users/me` — Update display name / profile photo URL.
