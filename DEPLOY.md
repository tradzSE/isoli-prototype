# ISOLI — 24/7 Cloud Deployment & Standalone APK Guide

Follow these steps to run **ISOLI** completely online without keeping your laptop running.

---

## Step 1: Push Your Code to GitHub
Make sure your latest changes are committed and pushed to a GitHub repository (private or public).
*(Never commit `.env` or `apps/mobile/.env` — `.gitignore` already excludes them.)*

---

## Step 2: Deploy MySQL + Backend (`server`) on Railway
1. Go to [railway.app](https://railway.app) and sign in with GitHub.
2. Click **New Project** → **Deploy from GitHub repo** → select your **CAPSTONE** repo.
   - Railway will automatically read `railway.toml` at the repo root.
3. Inside the same Railway project, click **+ New** → **Database** → **Add MySQL**.
4. Open your **Backend Service** → **Variables** tab and add:
   - `NODE_ENV` = `production`
   - `DATABASE_URL` = `${{MySQL.DATABASE_URL}}` *(Railway variable reference to your MySQL service)*
   - `JWT_ACCESS_SECRET` = *(a random 32+ character string)*
   - `JWT_REFRESH_SECRET` = *(a different random 32+ character string)*
   - `ALLOWED_EMAIL_DOMAINS` = `clsu2.edu.ph,clsu.edu.ph`
   - `CORS_ORIGINS` = `http://localhost:5173` *(you will add your Vercel Admin URL here in Step 3)*
   - *(Optional for real OTP emails)* `EMAIL_PROVIDER` = `smtp`, plus `EMAIL_FROM`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`.
5. **Attach Persistent Storage for Uploaded Photos:**
   - Open your **Backend Service** → **Volumes** → **Add Volume**.
   - Set **Mount Path** to: `/app/server/uploads`
6. Open **Settings** → **Networking** → click **Generate Domain** to get your public backend URL, e.g.:
   `https://isoli-production.up.railway.app`
7. **Seed Default Categories, Handover Spots & Admin Account (once):**
   - From Railway's **Backend Service** shell (or locally with your cloud `DATABASE_URL` set temporarily):
     ```powershell
     npm run prisma:seed --workspace=server
     npm run seed:admin --workspace=server
     ```
8. Verify in your browser: `https://YOUR-RAILWAY-URL/api/health` should return `{ "status": "ok" }`.

---

## Step 3: Deploy Admin Web Dashboard (`apps/admin`) on Vercel
1. Go to [vercel.com](https://vercel.com) → **Add New Project** → import your GitHub repo.
2. Set the build settings:
   - **Framework Preset:** `Vite`
   - **Root Directory:** `.` *(repo root, because it's an npm workspace using `@isoli/shared`)*
   - **Build Command:** `npm run build:shared && npm run build:admin`
   - **Output Directory:** `apps/admin/dist`
3. Add **Environment Variable**:
   - `VITE_API_BASE_URL` = `https://YOUR-RAILWAY-URL/api`
4. Click **Deploy**. Copy your Vercel URL (e.g. `https://isoli-admin.vercel.app`).
5. Go back to **Railway** → **Backend Service** → **Variables** and update `CORS_ORIGINS`:
   ```
   https://isoli-admin.vercel.app,http://localhost:5173
   ```

---

## Step 4: Build the Standalone Android APK (`apps/mobile`)
Now bake your permanent Railway URL into an installable `.apk`:

1. Update `apps/mobile/.env`:
   ```env
   EXPO_PUBLIC_API_BASE_URL="https://YOUR-RAILWAY-URL/api"
   ```
2. Run from `C:\Users\Skurikapu\Desktop\CAPSTONE\apps\mobile`:
   ```powershell
   npx eas-cli login
   npx eas-cli init
   npx eas-cli build --platform android --profile preview
   ```
3. When the EAS cloud build finishes, open the QR/link on your Android phones to download and install the `.apk`.

Everything (mobile app, Socket.IO real-time chat, QR tags, database, and admin dashboard) now runs 24/7 with your laptop turned off.
