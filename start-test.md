# ISOLI — Local Testing Guide

Follow these steps in order from `C:\Users\Skurikapu\Desktop\CAPSTONE` using separate PowerShell terminals.

---

## 1. Make Sure MySQL Is Running
Verify your MySQL database is running on `localhost:3306` (configured in `.env` as `DATABASE_URL`).

If you pulled schema changes, sync Prisma while the backend server is stopped:
```powershell
npx prisma db push --schema=server/prisma/schema.prisma
npx prisma generate --schema=server/prisma/schema.prisma
```

---

## 2. Terminal 1 — Start the Backend Server
```powershell
cd C:\Users\Skurikapu\Desktop\CAPSTONE
npm run dev:server
```
- Runs on `http://localhost:4000` (health check: `http://localhost:4000/api/health`).

---

## 3. Terminal 2 — Start Pinggy Tunnel (for Physical Phones / Expo Go)
```powershell
ssh -p 443 -R0:localhost:4000 a.pinggy.io
```
1. Copy the generated `https://...run.pinggy-free.link` URL.
2. Open `apps/mobile/.env` and update `EXPO_PUBLIC_API_BASE_URL` **with `/api` at the end**:
   ```env
   EXPO_PUBLIC_API_BASE_URL="https://YOUR-NEW-URL.run.pinggy-free.link/api"
   ```

> **Note:** Free Pinggy tunnels expire after 60 minutes. Whenever the tunnel restarts, update `apps/mobile/.env` and restart Expo with `-c`.

---

## 4. Terminal 3 — Start Mobile App (Expo Go)
```powershell
cd C:\Users\Skurikapu\Desktop\CAPSTONE\apps\mobile
npx expo start -c
```
- Scan the QR code with **Expo Go** on Android/iOS.
- Press `r` in this terminal anytime to reload the app.

---

## 5. Terminal 4 (Optional) — Start Admin Web Dashboard
```powershell
cd C:\Users\Skurikapu\Desktop\CAPSTONE
npm run dev:admin
```
- Open **http://localhost:5173** in your browser.
- Sign in with an account whose `role` is `ADMIN`.
- To promote an existing user to `ADMIN`, open Prisma Studio:
  ```powershell
  npx prisma studio --schema=server/prisma/schema.prisma
  ```

---

## 6. Verification Commands
Run from `C:\Users\Skurikapu\Desktop\CAPSTONE`:
```powershell
npm run test:server
npm run typecheck
```

======================

1. Terminal 1 — Sync Prisma & Start Backend Server

(Run prisma generate first before starting the server so the updated Claim chat-delete fields are loaded cleanly.)

powershell
cd C:\Users\Skurikapu\Desktop\CAPSTONE
npx prisma generate --schema=server/prisma/schema.prisma
npm run dev:server
2. Terminal 2 — Start Pinggy Tunnel
powershell
ssh -p 443 -R0:localhost:4000 a.pinggy.io

Copy the new https://...run.pinggy-free.link URL, paste it into apps/mobile/.env with /api at the end (or paste the Pinggy output here and I'll update it for you):

env
EXPO_PUBLIC_API_BASE_URL="https://YOUR-NEW-URL.run.pinggy-free.link/api"
3. Terminal 3 — Start Mobile App (Expo Go)

(Run this after updating apps/mobile/.env)

powershell
cd C:\Users\Skurikapu\Desktop\CAPSTONE\apps\mobile
npx expo start -c
4. Terminal 4 (Optional) — Admin Web Dashboard
powershell
cd C:\Users\Skurikapu\Desktop\CAPSTONE
npm run dev:admin