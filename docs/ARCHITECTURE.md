# ISOLI Architecture

- `apps/mobile`: React Native + Expo + Expo Router + TypeScript (Android-first, iOS-ready).
- `apps/admin`: React + Vite + TypeScript separate web dashboard.
- `server`: Node.js + Express.js + TypeScript + Prisma ORM (sole layer communicating with MySQL).
- `packages/shared`: Shared TypeScript types, Zod validation schemas, and `ISOLI_THEME` tokens.
