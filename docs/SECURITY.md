# ISOLI Security Practices (Phase 1)

- Passwords hashed with `bcrypt` (`BCRYPT_SALT_ROUNDS`, default 12).
- OTPs and refresh tokens hashed with SHA-256 before database storage; OTPs expire and enforce `OTP_MAX_ATTEMPTS`.
- Institutional email domain validation enforced on the backend via `ALLOWED_EMAIL_DOMAINS`.
- Administrator accounts cannot be selected during public registration; provisioned via `npm run seed:admin --workspace=server`.
- Rate limiting applied to auth and OTP endpoints via `express-rate-limit`.
- Mobile tokens stored in `expo-secure-store`.
