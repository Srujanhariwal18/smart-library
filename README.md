<div align="center">

<img src="https://readme-typing-svg.demolab.com?font=Fira+Code&size=32&duration=3000&pause=1000&color=6366F1&center=true&vCenter=true&width=650&lines=📚+Smart+Library+Management+System;Enterprise-Grade+Academic+Platform;Zero-Trust+Security+%7C+Modern+UI+%7C+Dual-Mode" alt="Smart Library Banner" />

<br/>

<p align="center">
  <strong>A high-performance, security-hardened College Library Management System.</strong><br/>
  Engineered with React 19, Node.js/Express, SQLite, with dual-mode cloud scalability for Clerk SSO & Supabase PostgreSQL.
</p>

<br/>

[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-18+-339933?style=for-the-badge&logo=node.js&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-4.19.2-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![SQLite](https://img.shields.io/badge/SQLite-3-003B57?style=for-the-badge&logo=sqlite&logoColor=white)](https://www.sqlite.org/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)
[![Clerk](https://img.shields.io/badge/Clerk-SSO_Auth-6C47FF?style=for-the-badge&logo=clerk&logoColor=white)](https://clerk.com/)

<br/>

[![Security Status](https://img.shields.io/badge/Security-Zero--Trust_Hardened-22c55e?style=flat-square&logo=shieldsdotio&logoColor=white)](SECURITY.md)
[![Rate Limiting](https://img.shields.io/badge/Rate_Limiting-17_Sliding_Limiters-f59e0b?style=flat-square)](server/middleware/rateLimiter.js)
[![IDOR Defense](https://img.shields.io/badge/IDOR-Ownership_Checks-blue?style=flat-square)](server/test-idor.js)
[![Input Sanitization](https://img.shields.io/badge/Sanitization-Input_Checks-8b5cf6?style=flat-square)](server/utils/sanitizer.js)
[![CI](https://github.com/Srujanhariwal18/smart-library/actions/workflows/ci.yml/badge.svg)](https://github.com/Srujanhariwal18/smart-library/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](LICENSE)

<br/>

**[⚡ Quick Start](#-quick-start)** &nbsp;·&nbsp;
**[🏛️ Architecture](#-system-architecture)** &nbsp;·&nbsp;
**[✨ Features](#-core-features)** &nbsp;·&nbsp;
**[🛡️ Security](#-security--hardening)** &nbsp;·&nbsp;
**[👥 Role Matrix](#-role-based-access-control)** &nbsp;·&nbsp;
**[📡 API Reference](#-api-endpoints-reference)** &nbsp;·&nbsp;
**[🧪 Testing](#-automated-testing)**

</div>

---

## 🏛️ System Architecture

Smart Library operates on an **adaptive dual-mode architecture**. The application automatically identifies the runtime environment and transitions seamlessly without requiring code modifications:

```
                          ┌────────────────────────┐
                          │   React 19 Frontend    │
                          │ (Vite + Glassmorphism) │
                          └───────────┬────────────┘
                                      │
                                      ▼
                      ┌─────────────────────────────────┐
                      │    Express API Security Proxy   │
                      │  (Helmet, Winston, Limiters)    │
                      └───────┬─────────────────┬───────┘
                              │                 │
              [Local Mode]    │                 │    [Cloud Mode]
                              ▼                 ▼
             ┌─────────────────────┐   ┌────────────────────────┐
             │ SQLite3 DB Engine   │   │ Supabase (PostgreSQL)  │
             │ + Local JWT / bcrypt│   │ + Clerk SSO & RLS      │
             └─────────────────────┘   └────────────────────────┘
```

| Deployment Mode | Trigger / Requirement | Database Backend | Authentication Layer |
| :--- | :--- | :--- | :--- |
| 🖥️ **Local / Self-Hosted** | Default (No external cloud keys required) | SQLite 3 (`database/database.sqlite`) | JWT (24h) + bcrypt (12 rounds) + SMTP Mailer |
| ☁️ **Cloud / Production** | Configured `VITE_CLERK_*` & `VITE_SUPABASE_*` | Supabase Cloud PostgreSQL | Clerk SSO + Database Row-Level Security (RLS) |

---

## ✨ Core Features

### 📖 Catalog & Circulation Management
- **Intelligent Catalog Search**: Real-time debounce autocomplete, ISBN scanning via device camera (`@zxing/browser`), and multi-attribute filtering (category, author, publication year, rating).
- **Physical & Digital Circulation**: Seamless tracking for print copies, overdue fine calculation ($5.00/day default), automated reservations fulfillment queue, and digital e-book PDF reading/downloading.
- **Teacher Request Workflow**: Dedicated digital circulation lifecycle (Borrow Request ➔ Librarian Review ➔ Renewal/Return Processing).
- **Digital Library Cards**: Instant QR-code-enabled printable student library cards.
- **Academic Exam Archive**: Departmental PDF paper repository categorized by branch, subject, and examination year.

### 📊 Analytics & Reporting
- **Real-Time Interactive Dashboards**: Visual charts powered by Chart.js (monthly checkout volumes, top 10 popular books, and 7x24 peak hourly traffic heatmaps).
- **Audit Trails & Exporting**: Instant CSV and PDF generation for circulation reports, fine collections, and activity logs.
- **In-App Announcements**: Administrator broadcast system with target audience filtering (`all`, `student`, `teacher`, `librarian`) and auto-expiration schedules.

---

## 🛡️ Security & Hardening

Smart Library is hardened with defense-in-depth security principles across all layers:

<div align="center">

```
┌────────────────────────────────────────────────────────────────────────┐
│                        DEFENSE-IN-DEPTH MATRIX                         │
├────────────────────────────────┬───────────────────────────────────────┤
│ 1. Rate Limiting & Anti-Scraping│ 17 Sliding-Window Limiters + Honeypots │
│ 2. Injection & XSS Prevention  │ Strict HTML stripping & Type Checkers │
│ 3. IDOR & Access Control       │ Parametric & token ownership checks   │
│ 4. Cryptographic Storage       │ bcrypt work factor 12 + SHA-256 tokens│
│ 5. Secure File Uploads         │ Whitelist MIME/ext + UUID file naming │
│ 6. Observability & Logging     │ Winston JSON structured logs + Alerts │
└────────────────────────────────┴───────────────────────────────────────┘
```

</div>

### 1. Sliding-Window Rate Limiting (17 Dedicated Limiters)
- **Auth & Brute-Force**: 5 login failures per 15 minutes per IP+email; 3 password reset requests per 15 minutes.
- **Catalog & Downloads**: 60 catalog searches per minute; 10 PDF downloads per minute per user.
- **Scraping & DoS Defense**: Global 120 req/min cap with automatic crawler detection and sequential ID probing flags.

### 2. Strict Input Validation & XSS Sanitization
- **HTML & Script Tag Stripping**: All user inputs (names, reviews, announcements, book descriptions) are stripped of `<script>`, `<iframe>`, `javascript:` protocols, and DOM event handlers (`onload=`, `onerror=`).
- **Strict Integer Validation**: All route IDs (`/:id`) and pagination bounds are strictly verified (`/^[1-9][0-9]*$/`), rejecting `NaN`, negative IDs, and SQL payloads with HTTP 400.

### 3. IDOR & Resource Ownership Guard
- Every borrow, reservation, review, wishlist item, and notification verifies that the authenticated user owns the referenced resource or possesses administrative privileges before read/modify/delete execution.

### 4. Secure File Upload Pipeline
- **Strict MIME & Extension Whitelist**: Only verified `.jpg`, `.jpeg`, `.png`, `.webp` (covers, max 5MB) and `.pdf` (ebooks/papers, max 50MB) are accepted.
- **Cryptographic Filename Obfuscation**: User-supplied filenames are replaced with cryptographic random hashes (`crypto.randomBytes(16)`), mitigating path traversal (`../../`) and double-extension exploits (`.php.png`).

---

## 👥 Role-Based Access Control

```
                      ┌───────────────────────────────┐
                      │    ACCESS CONTROL MATRIX      │
                      └──────────────┬────────────────┘
                                     │
         ┌───────────────┬───────────┴───┬───────────────┐
         ▼               ▼               ▼               ▼
   🛡️ Admin        📚 Librarian      🎓 Teacher      👤 Student
   Full Control    Catalog & Fines  Borrow Requests  Search & Borrow
   Audit Logs      Approve Requests Wishlist & Review Digital Cards
   User Management Exam Archive     Digital E-Books  E-Book Reader
```

| Permission / Action | 🛡️ Admin | 📚 Librarian | 🎓 Teacher | 👤 Student |
| :--- | :---: | :---: | :---: | :---: |
| Browse & Search Catalog | ✅ | ✅ | ✅ | ✅ |
| Download E-Books & Exam Papers | ✅ | ✅ | ✅ | ✅ |
| Rate & Review Books | ✅ | ✅ | ✅ | ✅ |
| Manage Personal Wishlist | ✅ | ✅ | ✅ | ✅ |
| Reserve Unavailable Books | ✅ | ✅ | ✅ | ✅ |
| Request Online Checkout / Renewal | — | — | ✅ | — |
| Issue / Return / Waive Fines | ✅ | ✅ | — | — |
| Add / Edit / Delete Books & Upload PDFs | ✅ | ✅ | — | — |
| Upload Exam Archive Papers | ✅ | ✅ | — | — |
| User Management & Role Assignment | ✅ | — | — | — |
| System Logs & Analytics Export | ✅ | — | — | — |
| Broadcast Announcements | ✅ | — | — | — |

---

## ⚡ Quick Start

### Prerequisites
- **Node.js**: v18.0.0 or higher
- **npm**: v9.0.0 or higher

### 1. Clone & Install Dependencies

```bash
# Clone the repository
git clone https://github.com/Srujanhariwal18/smart-library.git
cd smart-library

# Install root, backend, and frontend dependencies
npm install
cd server && npm install
cd ../client && npm install
cd ..
```

### 2. Initialize Database & Seed Sample Data

```bash
cd server
npm run db:setup
cd ..
```

### 3. Launch Development Environment

```bash
# Terminal 1: Start Express Backend (Port 5000)
cd server
npm run dev

# Terminal 2: Start Vite React Frontend (Port 5173)
cd client
npm run dev
```

Open your browser at **`http://localhost:5173`**.

---

## 🔑 Pre-Configured Demo Credentials

For local testing, pre-seeded accounts are readily available:

| Role | Email Address | Password |
| :--- | :--- | :--- |
| 🛡️ **Administrator** | `admin@library.com` | `adminpassword` |
| 📚 **Librarian** | `librarian@library.com` | `librarianpassword` |
| 🎓 **Teacher** | `teacher@library.com` | `teacherpassword` |
| 👤 **Student** | `student@library.com` | `studentpassword` |

---

## 📡 API Endpoints Reference

<details>
<summary><strong>🔐 Authentication Routes (<code>/api/auth</code>)</strong></summary>

| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Register new account with password validation | Public |
| `POST` | `/api/auth/login` | Sign in with email & password (rate-limited) | Public |
| `POST` | `/api/auth/verify-email` | Verify email with cryptographic token | Public |
| `POST` | `/api/auth/resend-verification` | Request a new email verification link | Public |
| `POST` | `/api/auth/forgot-password` | Request password reset token | Public |
| `POST` | `/api/auth/reset-password` | Set new password with reset token | Public |
| `GET` | `/api/auth/profile` | Retrieve profile of authenticated user | Bearer Token |
| `PUT` | `/api/auth/profile` | Update profile information and theme | Bearer Token |

</details>

<details>
<summary><strong>📚 Books & Catalog Routes (<code>/api/books</code>)</strong></summary>

| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/books` | Paginated search, category, and author filters | Public |
| `GET` | `/api/books/:id` | Get book details, availability, and reviews | Public |
| `POST` | `/api/books` | Add book with cover upload | Librarian / Admin |
| `PUT` | `/api/books/:id` | Update book information & copies | Librarian / Admin |
| `DELETE`| `/api/books/:id` | Remove book and associated files | Librarian / Admin |
| `POST` | `/api/books/:id/ebook` | Upload PDF e-book document | Librarian / Admin |
| `GET` | `/api/books/:id/ebook/download` | Secure PDF download with rate limiting | Bearer Token |

</details>

<details>
<summary><strong>🔄 Circulation & Borrows (<code>/api/borrows</code>)</strong></summary>

| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/borrows/issue` | Issue book copy to user | Librarian / Admin |
| `POST` | `/api/borrows/return/:id` | Return book and calculate fines | Librarian / Admin |
| `POST` | `/api/borrows/renew/:id` | Renew active borrow (max 2 renewals) | Librarian / Admin |
| `POST` | `/api/borrows/request-borrow` | Request book checkout | Teacher |
| `POST` | `/api/borrows/request-renewal/:id`| Request renewal approval | Teacher |
| `POST` | `/api/borrows/approve/:id` | Approve pending circulation request | Librarian / Admin |
| `POST` | `/api/borrows/reject/:id` | Reject circulation request | Librarian / Admin |
| `GET` | `/api/borrows/history` | View checkout history (own / all) | Bearer Token |

</details>

<details>
<summary><strong>📌 Reservations, Wishlists & Reviews</strong></summary>

| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/reservations/reserve` | Place book on waitlist | Student / Teacher |
| `POST` | `/api/reservations/cancel/:id` | Cancel pending reservation | Owner / Staff |
| `GET` | `/api/reservations` | View active reservations queue | Bearer Token |
| `POST` | `/api/reviews/books/:bookId/review` | Submit or update book review (1-5★) | Student / Teacher |
| `DELETE`| `/api/reviews/reviews/:id` | Delete review (IDOR guarded) | Owner / Staff |
| `POST` | `/api/reviews/wishlist/toggle` | Toggle book in personal wishlist | Student / Teacher |
| `GET` | `/api/reviews/wishlist` | Retrieve wishlist items | Student / Teacher |

</details>

<details>
<summary><strong>📑 Exam Archive & Announcements</strong></summary>

| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/exam-papers` | List examination papers | Bearer Token |
| `POST` | `/api/exam-papers` | Upload new exam paper PDF | Librarian / Admin |
| `DELETE`| `/api/exam-papers/:id` | Delete exam paper record | Librarian / Admin |
| `GET` | `/api/announcements` | Get active banner announcements | Bearer Token |
| `POST` | `/api/announcements` | Broadcast new announcement | Admin |
| `DELETE`| `/api/announcements/:id` | Delete announcement | Admin |

</details>

---

## 📁 Repository Structure

```
smart-library/
├── client/                               # ⚛️ React 19 SPA Frontend
│   ├── public/                           #    Static assets & branding
│   └── src/
│       ├── components/                   #    Navbar, Sidebar, Modals, Scanner, QR Pass
│       ├── context/                      #    AuthContext, ThemeContext, Notifications
│       ├── pages/                        #    Dashboard views by role, Catalog, Auth
│       ├── utils/                        #    API client & Supabase connector
│       └── main.jsx                      #    Application bootstrapping
│
├── server/                               # 🟢 Node.js & Express REST Backend
│   ├── config/                           #    Database, Auth policies & Environment
│   ├── middleware/                       #    Auth guards, 17x RateLimiters, RequestLogger
│   ├── routes/                           #    REST route handlers
│   ├── utils/                            #    Sanitizer, SecureUpload, Mailer, Winston Logger
│   ├── uploads/                          #    Local media storage (covers, ebooks, papers)
│   ├── test-input-validation.js          #    Input Sanitization & XSS Test Suite
│   ├── test-deployment-security.js       #    Deployment Headers & Security Test Suite
│   ├── test-idor.js                      #    IDOR & Resource Ownership Test Suite
│   ├── test-abuse-protection.js          #    Abuse Protection & Rate Limiting Test Suite
│   ├── test-security.js                  #    Authentication & Cryptography Test Suite
│   ├── nginx.conf.example                #    Production HTTPS Reverse Proxy Config
│   └── server.js                         #    Express server entrypoint
│
├── database/                             # 🗄️ Database Management
│   ├── schema.sql                        #    SQLite baseline schema
│   ├── supabase_schema.sql               #    Production Supabase PostgreSQL schema
│   ├── database.sqlite                   #    Local SQLite database (git-ignored)
│   └── fix_rls_policies.sql              #    Supabase Row-Level Security policies
│
├── DEPLOY.md                             # 🚀 Production Deployment Playbook
├── SECURITY.md                           # 🛡️ Security Policies & Vulnerability Reporting
└── README.md                             # 📖 Project Documentation
```

---

## 🧪 Automated Testing

Smart Library includes six specialized automated security test suites with comprehensive test coverage across critical infrastructure:

```bash
# Run all automated test suites from project root
npm test

# Or run individual security test suites
node server/test-input-validation.js
node server/test-deployment-security.js
node server/test-idor.js
node server/test-abuse-protection.js
node server/test-security.js
node server/test-auth-clerk.js
```

| Test Suite | Purpose | Test Cases | Status |
| :--- | :--- | :---: | :---: |
| **Input Validation & Sanitization** | XSS stripping, SQL injection resistance, Multer upload security, and bounds | 22 | ✅ Passed |
| **Deployment Security** | Security headers (Helmet, CSP, HSTS, Sniffing), TLS configs, anomaly logging | 17 | ✅ Passed |
| **IDOR & Ownership** | User authorization checks across all mutation and read endpoints | 25 | ✅ Passed |
| **Abuse Protection** | Sliding-window rate limiters, honeypot crawlers, and sequential scraping detection | 15 | ✅ Passed |
| **Authentication & Crypto** | Password complexity, bcrypt 12 rounds, token hashing, timing attack resistance | 12 | ✅ Passed |
| **Clerk Auth & RBAC Security** | Cryptographic session verification, account collision defense, privilege escalation prevention | 13 | ✅ Passed |

---

## 📄 License & Credits

Distributed under the **MIT License**. See [`LICENSE`](LICENSE) for detailed information.

<div align="center">

**Developed with precision by [Srujan Hariwal](https://github.com/Srujanhariwal18)**<br/>
*Built for educational institutions and modern libraries.*

</div>
