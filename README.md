<div align="center">

<img src="https://readme-typing-svg.demolab.com?font=Fira+Code&size=32&duration=3000&pause=1000&color=6366F1&center=true&vCenter=true&width=600&lines=📚+Smart+Library;College+Management+System;Secure+%7C+Modern+%7C+Open+Source" alt="Smart Library" />

<br/>

<p>
  A <strong>production-grade College Library Management System</strong> built with React, Express, and SQLite —<br/>
  with a seamless upgrade path to Clerk SSO + Supabase in the cloud.
</p>

<br/>

![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Express](https://img.shields.io/badge/Express-4-000000?style=for-the-badge&logo=express&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-3-003B57?style=for-the-badge&logo=sqlite&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)
![Clerk](https://img.shields.io/badge/Clerk-SSO-6C47FF?style=for-the-badge&logo=clerk&logoColor=white)

<br/>

![Security Hardened](https://img.shields.io/badge/Security-Hardened_Aug_2026-22c55e?style=flat-square&logo=shieldsdotio&logoColor=white)
![bcrypt](https://img.shields.io/badge/Passwords-bcrypt_12_rounds-6366f1?style=flat-square)
![Rate Limited](https://img.shields.io/badge/Rate_Limiting-Sliding_Window-f59e0b?style=flat-square)
![JWT Auth](https://img.shields.io/badge/Auth-JWT_24h_Expiry-3b82f6?style=flat-square)
![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)

<br/><br/>

**[⚡ Quick Start](#-quick-start)** &nbsp;·&nbsp;
**[✨ Features](#-features)** &nbsp;·&nbsp;
**[🔐 Security](#-security)** &nbsp;·&nbsp;
**[👥 Roles](#-roles)** &nbsp;·&nbsp;
**[📁 Structure](#-project-structure)** &nbsp;·&nbsp;
**[🌐 Setup](#-setup-guides)**

</div>

---

## 🏗️ Dual-Mode Architecture

Smart Library ships with an intelligent **auto-detection system** that requires zero manual configuration to switch between environments:

| Mode | Trigger | Database | Auth |
|:-----|:--------|:---------|:-----|
| 🖥️ **Local Developer Mode** | No cloud env vars set | SQLite + Express.js | JWT + bcrypt |
| ☁️ **Live Cloud Mode** | Clerk + Supabase vars present | Supabase (PostgreSQL) | Clerk SSO + RLS |

> The app auto-detects which mode to run in at startup — no code changes needed.

---

## ✨ Features

<details>
<summary><strong>📖 Core Library Operations</strong></summary>
<br/>

| # | Feature | Description |
|:--|:--------|:------------|
| 1 | **Borrow History Timeline** | Complete audit trail of checkouts, due dates, returns, and fines |
| 2 | **Book Ratings & Reviews** | 1–5 star ratings with comments; average score on every catalog card |
| 3 | **Advanced Catalog Filters** | Filter by availability, publication year range, and minimum rating |
| 4 | **Digital Library Card** | Printable/downloadable pass with a dynamically generated QR code |
| 5 | **Exam Paper Archive** | Librarians upload; students download PDFs filtered by branch/year |
| 6 | **Reading Stats Dashboard** | Books completed, favourite genre, and fine summary on profile page |
| 7 | **Camera Barcode Scanner** | `@zxing/browser` camera reader for ISBN and QR code autofill |
| 8 | **Circulation & Audit Export** | One-click CSV and PDF reports for checkouts, fines, and audit logs |
| 9 | **ISBN Auto-Fill** | OpenLibrary API integration — title, year, cover from one ISBN |
| 10 | **Advanced Analytics Charts** | Monthly trends, top-10 books, and 7×24 peak-hour heatmap (Chart.js) |
| 11 | **In-App Announcements** | Role-targeted dismissible banners published by administrators |
| 12 | **Theme Persistence** | Dark/light preference synced to DB across all sessions and devices |

</details>

<details>
<summary><strong>🔐 Security Features (August 2026 Hardening)</strong></summary>
<br/>

| # | Feature | Implementation |
|:--|:--------|:---------------|
| 13 | **Email Verification** | `crypto.randomBytes(32)` token, 24 h expiry, single-use |
| 14 | **Password Reset Flow** | SHA-256 hashed tokens in DB, 15 min expiry, anti-enumeration response |
| 15 | **Brute-Force Rate Limiting** | Sliding-window limiter: 5 login attempts / 15 min per IP+email |
| 16 | **Password Complexity** | Server-side + client-side real-time strength checklist |

</details>

<details>
<summary><strong>🎨 UI/UX Design System</strong></summary>
<br/>

- **Dark Navy Theme** — Deep indigo primaries with custom slate/navy backgrounds
- **Glassmorphism** — Translucent glass borders and backdrop-blur across headers, cards, and modals
- **Micro-Animations** — Hover-scale effects, pulsing glows, smooth page transitions, loading spinners
- **Role Badges** — Distinct colour-coded badges for Admin, Librarian, Teacher, and Student

</details>

<details>
<summary><strong>🔄 Circulation Workflow</strong></summary>
<br/>

- **Teacher Request Lifecycle** — Full online borrow → approval → renewal → return pipeline
- **Automated Reservation Queue** — Auto-fulfils the oldest reservation when a book is returned
- **Instant Notifications** — Overdue alerts, reservation fulfillment, approval/rejection updates
- **Librarian Overrides** — Manual due-date adjustments and fine waivers

</details>

---

## 🔐 Security

<div align="center">

| Layer | Mechanism | Detail |
|:------|:----------|:-------|
| **Password Hashing** | bcrypt | 12 work-factor rounds |
| **Brute Force** | Sliding-Window Rate Limiter | 5 attempts / 15 min / IP+email |
| **Sessions** | JWT | 24-hour expiry, re-validated on every request |
| **Email Verification** | `crypto.randomBytes` | 32-byte hex token, 24 h, single-use |
| **Password Reset** | SHA-256 hashed token | 15 min expiry, single-use, anti-enumeration |
| **Privilege Escalation** | Registration guard | `role` field silently stripped on sign-up |
| **Secret Isolation** | Server-only config | Zero backend secrets exposed to client/bundle |
| **Timing Attacks** | Always-compare pattern | bcrypt runs even for unknown accounts |

</div>

<details>
<summary><strong>Rate Limit Reference</strong></summary>
<br/>

```
POST /api/auth/login            → 5 failures  / 15 min  (per IP + email)
POST /api/auth/forgot-password  → 3 requests  / 15 min  (per IP)
POST /api/auth/resend-verify    → 3 requests  / 15 min  (per IP)
ALL  /api/auth/*                → 30 requests / 1 min   (per IP)
```

</details>

---

## 👥 Roles

<details>
<summary><strong>🛡️ Administrator</strong></summary>
<br/>

- Full system access — no restrictions
- Security audit log viewer
- User account management (active / suspended)
- Library-wide analytics: borrow stats, category distribution, peak hours
- Announcement publisher targeting any role group

</details>

<details>
<summary><strong>📚 Librarian</strong></summary>
<br/>

- Catalog management — add, edit, delete books and E-Book PDFs
- Physical circulation counter — issue and receive books
- Overdue fine processing and waiver
- Approve / reject Teacher borrow, renewal, and return requests
- Upload exam papers for the student archive

</details>

<details>
<summary><strong>🎓 Teacher</strong></summary>
<br/>

- Full catalog access with ratings and reviews
- Personal wishlist management
- Submit online borrow, renewal, and return **requests** (queued for librarian approval)
- View request status and notification history

</details>

<details>
<summary><strong>👤 Student</strong></summary>
<br/>

- Catalog search and filters
- E-Book PDF downloads
- Wishlist and reading stats
- Reserve unavailable books (automated waitlist)
- Physical checkout only — a librarian issues the book at the counter

</details>

---

## ⚡ Quick Start

### Prerequisites

- Node.js ≥ 18
- npm ≥ 9

### 1 — Clone & Install

```bash
git clone https://github.com/Srujanhariwal18/smart-library.git
cd smart-library

npm install
cd client && npm install
cd ../server && npm install
```

### 2 — Initialize the Database

```bash
cd server
npm run db:setup
```

### 3 — Run Locally

```bash
# Terminal 1 — Backend  (http://localhost:5000)
cd server && npm run dev

# Terminal 2 — Frontend (http://localhost:5173)
cd client && npm run dev
```

Open **http://localhost:5173** in your browser.

### 🔑 Demo Credentials

| Role | Email | Password |
|:-----|:------|:---------|
| 🛡️ **Admin** | `admin@library.com` | `adminpassword` |
| 📚 **Librarian** | `librarian@library.com` | `librarianpassword` |
| 🎓 **Teacher** | `teacher@library.com` | `teacherpassword` |
| 👤 **Student** | `student@library.com` | `studentpassword` |

---

## 🌐 Setup Guides

<details>
<summary><strong>☁️ Live Cloud Mode (Clerk + Supabase)</strong></summary>
<br/>

#### Step 1 — Supabase Schema

1. Open your **Supabase Dashboard → SQL Editor**
2. Run `database/supabase_schema.sql` to create all tables and seed data

#### Step 2 — Clerk JWT Template

1. Go to **Clerk Dashboard → JWT Templates**
2. Create a new template, select **Supabase**, and name it exactly `supabase`

#### Step 3 — Client Environment Variables

Create `client/.env`:

```env
VITE_CLERK_PUBLISHABLE_KEY=pk_test_xxxxxxxxxxxxxxxx
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your_anon_key_here
```

</details>

<details>
<summary><strong>🖥️ Local Developer Mode (Express + SQLite)</strong></summary>
<br/>

Create `server/.env`:

```env
JWT_SECRET=minimum_32_character_random_secret_here
SMTP_HOST=smtp.yourmailprovider.com
SMTP_PORT=587
SMTP_USER=your_smtp_username
SMTP_PASS=your_smtp_password
SMTP_FROM=no-reply@yourdomain.com
CLIENT_URL=http://localhost:5173
# CLERK_SECRET_KEY=sk_test_...   ← optional
```

> **No SMTP configured?** The server falls back to an **Ethereal mock account** and prints all verification and reset links directly to the console.

</details>

---

## 📁 Project Structure

```
smart-library/
│
├── client/                          # ⚛️  React + Vite Frontend
│   └── src/
│       ├── components/              #    Navbar, Sidebar, RolePickerModal, Shell
│       ├── context/                 #    Auth, Notifications, Theme, Toast providers
│       ├── pages/
│       │   ├── ForgotPassword.jsx   #    Password reset request
│       │   ├── ResetPassword.jsx    #    New password form (strength meter)
│       │   └── VerifyEmail.jsx      #    Email verification & resend
│       └── utils/                   #    Supabase client & api.js adapter layer
│
├── server/                          # 🟢  Express.js Backend
│   ├── config/
│   │   ├── auth.js                  #    Centralized auth settings & password policy
│   │   └── db.js                    #    SQLite connection & runtime migrations
│   ├── middleware/
│   │   ├── auth.js                  #    JWT & Clerk token verification
│   │   └── rateLimiter.js           #    Sliding-window brute-force protection
│   ├── routes/auth.js               #    Register, login, verify, forgot/reset password
│   ├── utils/mailer.js              #    SMTP / Ethereal mock email dispatch
│   └── test-security.js             #    Automated security test suite
│
├── database/                        # 🗄️  Database Layer
│   ├── schema.sql                   #    SQLite schema (local mode)
│   ├── supabase_schema.sql          #    Full Supabase schema + seed data
│   ├── database.sqlite              #    Local SQLite database file
│   └── *.sql                        #    Migration & fix scripts
│
└── .env.example                     #    Environment variable template
```

---

<div align="center">

MIT License &copy; 2026 **Srujan Hariwal**

*Built with ❤️ for academic institutions*

</div>
