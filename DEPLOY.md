# Smart Library Management System — Production Deployment Guide

This guide provides end-to-end instructions for deploying the Smart Library Management System to **Vercel** (Frontend / Cloud UI) in conjunction with **Clerk** (Authentication) and **Supabase** (PostgreSQL Database & Storage), or with a dedicated Express backend host.

---

## 1. Architecture Overview

The system supports two complementary deployment modes:

```
┌────────────────────────────────────────────────────────────────────────┐
│ MODE A: Live Cloud Mode (Recommended for Vercel Serverless)             │
│                                                                        │
│   Browser (Vercel SPA) ──> Clerk (Auth & JWTs)                         │
│            │                                                           │
│            └───────────────> Supabase (PostgreSQL + RLS + Storage)     │
└────────────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────────────┐
│ MODE B: Hybrid Mode (Vercel Frontend + Continuous Express API Host)     │
│                                                                        │
│   Browser (Vercel SPA) ──> Express API (Render / Railway / Fly.io / VPS)│
│            │                                │                          │
│            └──────> Clerk                   └────> Database / Storage  │
└────────────────────────────────────────────────────────────────────────┘
```

* **Vercel Frontend:** Serves the high-performance Vite React SPA, handles direct SPA route refreshes without 404s, and routes `/api/health` serverless checks.
* **Clerk Auth:** Manages authentication, MFA, sessions, and issues cryptographic tokens (including Supabase JWTs).
* **Supabase:** Provides managed PostgreSQL with Row Level Security (RLS) enforcement and cloud object storage for book covers, exam papers, and ebooks.
* **Express Backend:** Can be run locally (SQLite) or deployed to a long-running container service (Render, Railway, Fly.io, AWS) with persistent database connections and cron workers.

---

## 2. Vercel Configuration & Import

### A. Root Directory Selection
You can import the repository into Vercel in either of two ways:

1. **Monorepo Root (`./` — Recommended):**
   * **Root Directory:** `./` (Leave default)
   * **Framework Preset:** `Vite`
   * **Build Command:** `npm run build --prefix client` (configured in root `vercel.json`)
   * **Output Directory:** `client/dist` (configured in root `vercel.json`)
   * **Install Command:** `npm install --prefix client` (configured in root `vercel.json`)

2. **Client Subdirectory (`client`):**
   * **Root Directory:** `client`
   * **Framework Preset:** `Vite`
   * **Build Command:** `npm run build`
   * **Output Directory:** `dist`
   * **Install Command:** `npm install`

Both configurations are supported via root `vercel.json` and `client/vercel.json`.

---

## 3. Environment Variables Reference

Configure these in **Vercel Dashboard → Project Settings → Environment Variables**:

| Variable Name | Environment | Description / Source | Client-Safe? |
|---|---|---|:---:|
| `VITE_CLERK_PUBLISHABLE_KEY` | Production, Preview, Dev | Clerk Frontend API key (`pk_live_...` or `pk_test_...`) from Clerk Dashboard → API Keys | ✅ Yes |
| `VITE_SUPABASE_URL` | Production, Preview, Dev | Supabase Project URL (`https://xyz.supabase.co`) from Supabase Dashboard → Settings → API | ✅ Yes |
| `VITE_SUPABASE_ANON_KEY` | Production, Preview, Dev | Supabase Anon / Public Key from Supabase Dashboard → Settings → API | ✅ Yes |
| `VITE_API_URL` | Optional | Custom backend API base URL (e.g. `https://api.library.edu`). Leave blank to use relative `/api`. | ✅ Yes |

> [!CAUTION]
> **Never** expose server secrets (`CLERK_SECRET_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, or `JWT_SECRET`) in `VITE_*` variables or Vercel frontend settings.

---

## 4. Clerk Production Setup

1. **Configure Production Instance:**
   * Go to [Clerk Dashboard](https://dashboard.clerk.com) and switch from Development to Production.
   * Add your production domain under **Configure → Domains** (e.g. `smart-library.vercel.app` or `library.yourcollege.edu`).
2. **Supabase Authentication Integration (Two Methods Supported):**
   * **Method A: Native Third-Party Auth (Recommended):**
     * In Supabase Dashboard → **Authentication → Sign In / Up → Third-Party Auth**, enable **Clerk**.
     * Paste your Clerk Frontend API URL and authorized domain.
     * With native third-party auth, Clerk's standard session token authorizes Supabase RLS directly without requiring a custom template or shared secret.
   * **Method B: Legacy JWT Template (Supported for Backward Compatibility):**
     * In Clerk Dashboard → **Configure → JWT Templates** → **New template** → Select **Supabase**.
     * Name the template strictly `supabase` (lowercase).
     * Enter your Supabase JWT Secret (found in Supabase Dashboard → Settings → API → JWT Secret).
   * *Note:* The application automatically attempts the `supabase` template first and falls back to the native Clerk session token.
3. **Set Redirect URLs:**
   * Sign-in redirect: `https://your-domain.vercel.app/`
   * Sign-up redirect: `https://your-domain.vercel.app/`

---

## 5. Supabase Database & Storage Setup

1. **Execute Database Schemas:**
   Run the following scripts in sequence inside **Supabase Dashboard → SQL Editor**:
   * `database/supabase_schema.sql` (Core tables: users, books, borrows, reservations, reviews)
   * `database/new_features_schema.sql` (Activity logs, exam papers, announcements)
   * `database/fix_rls_policies.sql` (profile permissions, circulation requests, transactional inventory, and database-generated activity logs). Apply this migration during a maintenance window with the matching frontend release, including for existing installations. The base schema drops tables and is for fresh installations only.

   Configure Clerk to include the verified primary email in the signed `email` claim and the Clerk user ID in `sub`. For the designated admin/librarian switch account only, issue a signed boolean `library_admin` claim from administrator-managed metadata. Keep this claim outside user-editable metadata. The Supabase JWT database role remains `authenticated`.
2. **Instantiate Storage Buckets:**
   * Run `database/supabase_storage_setup.sql` in the Supabase SQL Editor.
   * This creates `library` (covers), `exam-papers` (PDFs), and `ebooks` buckets with proper RLS access policies.

---

## 6. Full Backend Deployment & API Routing

The application deploys the **complete Express backend** across all routes via Vercel Serverless Functions:

* **Entry Points:**
  - `api/health.js` — Dedicated health check probe executing `dbGet('SELECT 1 as alive')`.
  - `api/index.js` — Root `/api` Express endpoint handler.
  - `api/[...path].js` — Catch-all router mapping all `/api/*` subroutes to the Express application.
* **All Express Modules Deployed & Reachable:**
  - `/api/auth/*` (Login, Register, Clerk-Sync, Role-Pick, Switch-Role, Profile)
  - `/api/books/*` (Catalog, Search, CRUD, Covers)
  - `/api/borrows/*` (Borrowing, Returns, Renewals, Issue Desk)
  - `/api/reservations/*` (Waitlists, Queue management)
  - `/api/reviews/*` (Ratings, Book comments)
  - `/api/notifications/*` (User alerts, Read states)
  - `/api/admin/*` (Analytics, User administration, Audit logs, Reports)
  - `/api/exam-papers/*` (Digital archive, Paper uploads)
  - `/api/announcements/*` (Broadcasts, Banner updates)
* **Serverless Storage Adapter:**
  - SQLite is automatically copied to `/tmp/database.sqlite` on serverless execution to prevent `SQLITE_READONLY` errors on AWS Lambda.
* **Dedicated Host Option:**
  - If hosting Express on Render, Railway, or Fly.io, set `VITE_API_URL` to your external API URL (e.g. `https://api.library.edu`). The client automatically routes all API requests to the external host while respecting CORS.
* **Serverless Health Check:** The endpoint `GET /api/health` is served by `api/health.js` and returns HTTP 200 with JSON status.

---

## 7. Storage & Serverless Limitations

When running on Vercel:
* **Ephemeral Filesystem:** Vercel functions cannot persist files written to disk. All user uploads (book covers, PDF exam papers, ebooks) in cloud mode are streamed directly to **Supabase Storage**.
* **SQLite Constraint:** SQLite requires local disk access and native C++ compilation; it is intended for local development and offline automated testing. Production persistence requires **Supabase PostgreSQL**.
* **Cron Workers:** Long-running `node-cron` daemon intervals are inactive in serverless environments. If automated overdue reminder emails are required, deploy the Express server to a continuous host or trigger scheduled webhooks via Vercel Cron.

---

## 8. Verification & Smoke Testing Checklist

After deploying to Vercel:

- [ ] **Direct Navigation:** Open `https://your-app.vercel.app/student/catalog` and hit browser refresh (F5). Confirm the page reloads cleanly without a 404.
- [ ] **Health Check:** Open `https://your-app.vercel.app/api/health` and verify HTTP 200 with JSON payload `{"status":"healthy",...}`.
- [ ] **Clerk Authentication:** Test sign-in and sign-up with email verification on your live domain.
- [ ] **Supabase Connectivity:** Check that the catalog loads real books from the database.
- [ ] **Role Authorization:** Confirm student accounts cannot access `/admin/*` views or trigger privileged mutations.

---

## 9. Troubleshooting & Rollback

| Issue | Root Cause | Solution |
|---|---|---|
| Blank screen on initial load | Missing `VITE_` environment variables | Verify `VITE_CLERK_PUBLISHABLE_KEY` and `VITE_SUPABASE_URL` in Vercel Dashboard → Environment Variables; trigger redeploy. |
| 404 on page refresh | Missing SPA rewrite rules | Confirm root `vercel.json` and `client/vercel.json` contain the SPA rewrite rule. |
| Clerk JWT Error during sync | Supabase JWT template not configured | Verify JWT template in Clerk Dashboard is named `supabase` and uses the Supabase JWT secret. |
| API returns `<!DOCTYPE html>` | API route hijacked by SPA fallback | Ensure SPA rewrite uses `((?!api/|uploads/).*)` to exclude `/api/` from HTML rewrites. |
| Database query permission denied | Supabase RLS policy rejection | Run `database/fix_rls_policies.sql` in Supabase SQL Editor to refresh RLS permissions. |

To roll back a faulty deployment in Vercel:
1. Navigate to **Vercel Dashboard → Project → Deployments**.
2. Find the previous stable deployment.
3. Click the three dots `...` → **Instant Rollback**.
