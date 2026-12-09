# ISOLI Development Log

## Phase 1 — Foundation, Monorepo, Database & Authentication
- Initialized npm workspaces monorepo (`packages/shared`, `server`, `apps/mobile`, `apps/admin`, `docs`).
- Defined MySQL Prisma schema (`User`, `OtpToken`, `RefreshToken`, `Category`, `HandoverLocation`, `AuditLog`).
- Implemented authentication, email OTP verification, password recovery, JWT session rotation, and profile endpoints.
- Scaffolded Expo Router mobile app and Vite React admin dashboard shells.

## Phase 2 — Lost & Found Reports, File Storage Abstraction & Discovery
- Added `Report` model (`LOST` | `FOUND`, `ACTIVE` | `CLAIMED` | `RECOVERED` | `CLOSED` | `REMOVED`, soft-delete flags) to MySQL Prisma schema.
- Implemented `StorageProvider` abstraction (`LocalStorageProvider`) and single-photo upload endpoint (`POST /api/uploads/report-photo`).
- Implemented `/api/categories` and `/api/reports` CRUD, search, filtering, coordinate masking, soft-delete, and admin removal with audit logging.
- Built Mobile Discover, Post Report, My Reports, and Report Detail screens, plus Admin Reports moderation table.

## Phase 3 — Interactive Map (MapLibre + OpenStreetMap) & Consistent Animations
- Added `GET /api/config/public` serving configurable `MAP_TILE_URL` and suggested campus handover locations.
- Added `useUserLocation` hook (`expo-location`) with graceful denied/unavailable permission handling.
- Built `CampusMapView` (MapLibre + OpenStreetMap), interactive Campus Map tab with Lost/Found markers and spring-animated compact preview card, and tap-to-pin + GPS location selection in Post Report.
- Added `AnimatedPressableCard` for consistent staggered entrance and spring press animations across lists.

## Phase 4 — Quick-Post Bokeh Menu, Ownership Claims & Socket.IO Private Messaging
- Added center `+` button bokeh blur overlay (`expo-blur`) with smooth spring-fanned `Report Lost` / `Report Found` options.
- Added `Claim` and `Message` models to MySQL Prisma schema and shared schemas/types.
- Implemented `/api/claims` workflow (`PENDING`, `ACCEPTED`, `REJECTED`, `WITHDRAWN`) with strict participant privacy and owner-only response guards.
- Implemented Socket.IO real-time private messaging (`claim:join`, `message:new`, `messages:read`) and REST message endpoints with participant-only authorization (blocking unrestricted admin access) and rate limiting.
- Built Mobile Claim submission modal, My Claims / Received Claims views, and real-time Claim Chat screen.

## Phase 5 — Secure Handover, One-Time Verification Code & Recovery Confirmation
- Added `Handover` model (`INITIATED`, `CODE_VERIFIED`, `COMPLETED`, `DISPUTED`, `CANCELLED`) to MySQL Prisma schema and shared schemas/types.
- Implemented `/api/handovers` workflow: campus/custom safe meeting locations, hashed/expiring 6-character one-time verification code (`handoverVerifyLimiter`), dual-party confirmation before marking report `RECOVERED`, and dispute filing.
- Built Mobile `HandoverPanel` inside Claim Chat and Admin Disputed Handovers + Suggested Campus Locations management.

## Phase 6 — Skeleton Loaders, Multi-Channel Notifications & Moderation
- Added animated Skeleton loaders (`Skeleton.tsx` on mobile, `.isoli-skeleton` shimmer on admin) across Discover, My Reports, Report Detail, Claim Chat, and Admin Reports.
- Added `Notification`, `PushToken`, and `ModerationReport` models to MySQL Prisma schema and shared schemas/types.
- Implemented `/api/notifications` (in-app MySQL notifications, Expo Push delivery, email updates, and notification preferences) wired into Claims, Messages, and Handovers.
- Implemented `/api/moderation` (report inappropriate listings/accounts, admin review queue, user restriction/suspension, listing removal, and audit logging).

## Phase 7 — Post Report Redesign & Full Administrator Dashboard
- Redesigned Mobile Post Report (`apps/mobile/app/(tabs)/post.tsx`) with grouped cards, `expo-image-picker` photo attachment & preview, and bottom spacing for the floating pill nav bar.
- Implemented `/api/admin` endpoints (`/stats`, `/users`, `/users/:id/status`, `/categories`, `/audit-logs`) with `ADMIN` role enforcement and `AuditLog` tracking.
- Upgraded Admin Web Dashboard (`apps/admin/src/App.tsx`) with tabbed Overview & Audit Logs, Reports, Users, Categories, Disputes & Locations, and Moderation management.
