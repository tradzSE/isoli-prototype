# ISOLI — FOUND IT? POST IT.

Centralized Lost and Found Platform for the Central Luzon State University (CLSU) Community.

## Repository Structure

```text
isoli/
├── apps/
│   ├── mobile/          # React Native (Expo + Expo Router + TypeScript)
│   └── admin/           # Administrator Web Dashboard (React + Vite + TypeScript)
├── server/              # Backend REST API & Socket.IO (Node.js + Express + Prisma + MySQL)
├── packages/
│   └── shared/          # Shared TypeScript types, Zod schemas, and constants
├── docs/                # System documentation & development log
├── .env.example         # Environment variable template
└── package.json         # npm workspaces root
```

## Quick Start (Phase 1)

1. Copy `.env.example` to `.env` (and configure `DATABASE_URL`, `JWT_*`, and `ALLOWED_EMAIL_DOMAINS`).
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run database migrations and seed reference data:
   ```bash
   npm run prisma:migrate --workspace=server
   npm run prisma:seed --workspace=server
   ```
4. Provision an administrator account manually:
   ```bash
   npm run seed:admin --workspace=server
   ```
5. Start the backend, admin dashboard, or mobile app:
   ```bash
   npm run dev:server
   npm run dev:admin
   npm run dev:mobile
   ```
