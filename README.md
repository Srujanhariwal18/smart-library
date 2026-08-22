# Smart Library - College Management System

A state-of-the-art College Library Management System with rich analytics, customized dark theme styling (Deep Navy/Indigo), and dynamic user roles. The system features a robust **dual-mode architecture**: it runs automatically in local mock developer mode if database keys are unconfigured, and upgrades to live cloud serverless mode as soon as Clerk and Supabase environment variables are provided.

---

## 🔐 Security Architecture (August 2026 Hardening)

The authentication system has been reviewed and hardened by a senior security engineering audit. Every layer of the auth pipeline now meets production-grade security standards:

### ✅ Password Security
- **bcrypt (12 rounds)**: All passwords are hashed with bcrypt using a work factor of 12 (up from 10), making brute-force cracking significantly more expensive.
- **Password Complexity Policy**: Server-side and client-side validation enforces a minimum of 8 characters with at least one uppercase letter, one lowercase letter, one number, and one special character.
- **Real-Time Strength Indicator**: The registration form shows a live checklist of password requirements as you type.
- **Timing-Attack Resistance**: Login always performs a bcrypt comparison (even for non-existent accounts) to prevent user enumeration via response timing.

### ✅ Brute-Force & Abuse Protection (Rate Limiting)
A custom sliding-window in-memory rate limiter (`server/middleware/rateLimiter.js`) enforces limits on all sensitive auth endpoints:
- **Login**: Max 5 failed attempts per 15 minutes per IP + email. Returns `HTTP 429 Too Many Requests` with a `Retry-After` header.
- **Password Reset Requests**: Max 3 requests per 15 minutes per IP.
- **Verification Resend**: Max 3 resend attempts per 15 minutes per IP.
- **General Auth Routes**: Max 30 requests per minute per IP.

### ✅ Email Verification
- New user accounts require email verification before they are fully activated.
- Generates a cryptographically secure 32-byte hex token (`crypto.randomBytes(32)`) with a **24-hour expiration window**.
- Token is cleared from the database immediately after first successful verification (single-use).
- Dedicated UI pages: `/verify-email` and `/resend-verification`.

### ✅ Expiring Single-Use Password Reset Tokens
- `POST /api/auth/forgot-password` returns a **generic anti-enumeration response** regardless of whether the email exists.
- Raw random tokens are sent by email, but only a **SHA-256 hash** is stored in the database (protecting against token leakage from database dumps).
- Reset tokens expire in **15 minutes** and are invalidated immediately after use (single-use guarantee).
- Dedicated UI pages: `/forgot-password` and `/reset-password/:token`.

### ✅ JWT Session Expiry
- All local JWTs expire in **24 hours**.
- Every authenticated API request re-checks the user's existence and active status in the database.
- `TokenExpiredError` is detected separately and returns a `401 Session expired` message.

### ✅ Privilege Escalation Prevention
- Self-registration always defaults to `student` role. Attempting to pass `role: "admin"` in the request body is silently ignored.
- The profile update endpoint (`PUT /api/auth/profile`) no longer accepts a `role` field, eliminating role mutation through profile edits.
- Privileged roles (`admin`/`librarian`) can only be assigned via verified email whitelists.

### ✅ Secret Isolation
- Backend secrets (`JWT_SECRET`, `CLERK_SECRET_KEY`, SMTP credentials) are never accessible in client/frontend code or build bundles.
- Auth configuration is centralized in `server/config/auth.js` with startup validation that throws on missing production secrets.

---

## 🎨 Premium Dark UI/UX Redesign

The user interface has been completely overhauled with a modern, high-fidelity dark navy aesthetic designed for visual excellence:
- **Consistent Visual Language**: Deep indigo primaries coupled with custom slate/navy backgrounds.
- **Glassmorphism**: Headers, drop-down cards, modals, and input fields utilize translucent glass borders and background blur filters.
- **Micro-Animations**: Hover-scaling zoom effects, pulsing glow states, smooth transitions, and loading spinners.
- **Tailored Badges**: Distinct role badges (Admin, Librarian, Teacher, Student) and status badges rendered in curated pastel-like borders.

---

## 🏗️ Architecture & Dual-Mode System

Smart Library is engineered with a **hybrid architecture** that accommodates both sandboxed developer setups and fully integrated live serverless environments:

- **Local Mock Developer Mode (Default)**: Uses a local **SQLite** database and an Express.js backend. User authentication is managed locally with standard credential forms, and mock transactional emails are routed to an Ethereal SMTP server. Ideal for local coding and offline testing.
- **Live Cloud Serverless Mode**: Discovers Clerk and Supabase variables in the client environment, instantly shifting into a production-ready model. All transactions, books, and RLS (Row-Level Security) operations run against **Supabase (PostgreSQL)**, while login security is managed via **Clerk SSO**.

---

## 👥 Dynamic Roles & Permissions Whitelist

The application enforces fine-grained permissions and custom portals tailored to 4 academic personas:

### 1. 🛡️ Administrator
* **Access**: Full system permissions.
* **Key Capabilities**: Accesses security audit logs, manages user account statuses (active/suspended), oversees entire circulation transactions, and reviews library-wide performance analytics charts (borrow statistics, category distributions).

### 2. 📚 Librarian
* **Access**: Core library operations.
* **Key Capabilities**: Curates the catalog (adds, updates, and deletes books), uploads digital E-Books (PDFs), issues books physically to students at the circulation counter, receives and registers returns, processes overdue fines, and acts as the gatekeeper to approve/reject Teacher circulation requests (borrows, renewals, and returns).

### 3. 🎓 Teacher
* **Access**: Enhanced circulation rights.
* **Key Capabilities**: Accesses the online book catalog, rates and reviews titles, manages a personal wishlist, and borrows books by submitting online borrow, renewal, and return requests. These requests queue in the Librarian's dashboard for verification and approval.

### 4. 👤 Student
* **Access**: Standard circulation client.
* **Key Capabilities**: Searches and filters catalog books, downloads E-Book PDFs, and manages personal wishlists. If a book has 0 copies available, the student can reserve it to enter an automated waitlist queue.
* *Restriction*: Students cannot directly request or issue checkouts online; they must present themselves at the circulation counter to have a librarian issue the book.

### 🔐 Clerk SSO Whitelist & Role Picker Modal
When running in **Live Cloud Mode** with Clerk enabled, the system uses email whitelists for secure, automated role assignments during SSO sync:
- **`srujanhariwal464@gmail.com`**: Automatically flagged as administrative/library staff. Upon first login, they are greeted by a **Role Picker Modal** allowing them to select whether to enter the workspace as an **Admin** or a **Librarian** (saved permanently to the user account).
- **`srujanhariwal18@gmail.com`**: Automatically whitelisted and assigned the **Teacher** role.
- **All other emails**: Default to **Student** status.

---

## ⚙️ Key Technical Features

- 🔄 **Teacher Circulation Workflow**: Complete online requests lifecycle for borrows, returns, and renewals, with real-time approvals, automated due dates calculations, and manual librarian overrides.
- 📅 **Automated Reservation Queue**: When a checked-out book is returned, the system automatically fulfills the oldest pending reservation on that book and triggers a notification.
- 📊 **Dynamic Visual Analytics**: Custom-tailored dark mode charts powered by **Chart.js** displaying real-time borrow rates, catalog category breakdowns, and audit timelines.
- 🔔 **Instant Notification System**: Built-in notifications for overdue books, reservation fulfillment alerts, return approvals, and librarian decisions.
- 🎨 **Premium Aesthetic Shell**: Styled with glassmorphism, harmonious Tailwind palettes, custom micro-animations, loading spinners, and context-dependent sidebar options.

---

## 📁 Project Structure

```text
smart-library/
├── client/                 # React frontend application
│   ├── src/
│   │   ├── components/     # UI shell, layout, navbar, sidebar, and RolePickerModal
│   │   ├── context/        # Auth, notifications, theme, and toast providers
│   │   ├── pages/          # Admin, Librarian, Student, and Auth screens
│   │   │   ├── ForgotPassword.jsx   # Password reset request page
│   │   │   ├── ResetPassword.jsx    # New password form with strength meter
│   │   │   └── VerifyEmail.jsx      # Email verification & resend page
│   │   ├── utils/          # Supabase client setup and api.js translation layer
│   │   └── main.jsx        # Clerk provider wrapping & app mount
│   └── .env                # Client-side env variables
├── server/                 # Express backend server
│   ├── config/
│   │   ├── auth.js         # Centralized auth config & password policy
│   │   └── db.js           # SQLite connection & migrations
│   ├── middleware/
│   │   ├── auth.js         # JWT & Clerk token verification
│   │   └── rateLimiter.js  # Sliding-window brute-force protection
│   ├── routes/auth.js      # Secure auth endpoints (register, login, verify, reset)
│   ├── utils/mailer.js     # Email dispatch (verification & password reset)
│   └── test-security.js    # Automated security verification test suite
├── database/               # Local SQLite database files (fallback mode)
├── supabase_schema.sql     # Full SQL script to instantiate cloud tables and seed data
└── .gitignore              # Repository file exclusion configuration
```

---

## 🌐 Live Cloud Setup Guide

To run the application connected to your live **Clerk** and **Supabase** accounts:

### 1. Database Schema Initialization
1. Go to your **Supabase Dashboard**.
2. Open the **SQL Editor** on your project.
3. Copy the contents of the root [supabase_schema.sql](supabase_schema.sql) file and run it to create the tables, relationships, and populate seed data.

### 2. Configure Clerk JWT Template (For Row-Level Security)
1. Go to your **Clerk Dashboard** and choose your project.
2. Select **JWT Templates** in the sidebar.
3. Click **New Template** and choose **Supabase**.
4. Save the template with the name `supabase` (the client is configured to request this specific template).

### 3. Setup Environment Variables

**Client** (`client/.env`):
```env
VITE_CLERK_PUBLISHABLE_KEY=your_clerk_publishable_key
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

**Server** (`server/.env`) — required for local developer mode:
```env
JWT_SECRET=your_long_random_secret_here_minimum_32_chars
SMTP_HOST=smtp.yourmailprovider.com
SMTP_PORT=587
SMTP_USER=your_smtp_username
SMTP_PASS=your_smtp_password
SMTP_FROM=no-reply@yourdomain.com
CLIENT_URL=http://localhost:5173
CLERK_SECRET_KEY=sk_test_your_clerk_secret_key   # optional, enables Clerk token verification
```

> **Note**: If `SMTP_*` variables are not set, the server falls back to an Ethereal mock SMTP account and logs all email links to the console for local testing.

> **Note**: If the client `.env` variables are not found, the system automatically runs in Developer Mode, fetching data from the local SQLite/Express backend.

---

## 🛠️ Development Setup

To run the project locally:

### 1. Install Dependencies
```bash
# Install root dependencies
npm install

# Install client dependencies
cd client && npm install

# Install server dependencies
cd ../server && npm install
```

### 2. Initialize the Local Database
```bash
cd server
npm run db:setup
```

### 3. Start the Servers

```bash
# Terminal 1 — Backend
cd server && npm run dev

# Terminal 2 — Frontend
cd client && npm run dev
```

Open [http://localhost:5173/](http://localhost:5173/) in your browser.

### 🔑 Local Developer Demo Accounts
When running in **Local Mock Developer Mode**, you can use the following default credentials to test each portal role:

| Role | Email | Password |
| :--- | :--- | :--- |
| **Student** | `student@library.com` | `studentpassword` |
| **Teacher** | `teacher@library.com` | `teacherpassword` |
| **Librarian** | `librarian@library.com` | `librarianpassword` |
| **Admin** | `admin@library.com` | `adminpassword` |

---

## 🚀 Features

### Core Library Features
1. **Borrow History Timeline**: Review complete history of book checkouts, due dates, return timestamps, and overdue fines paid.
2. **Book Ratings & Reviews**: Students can submit 1-5 star ratings with comments for books they have previously borrowed and returned. Average ratings and review counts are rendered on each catalog card.
3. **Advanced Catalog Filters**: A client-side filter panel on the Home page allowing users to refine catalog books by availability status, publication year ranges, and minimum star ratings.
4. **Digital Library Card**: A custom printable/downloadable library pass containing a student's card details and a dynamically generated QR code.
5. **Past Exam Paper Archive**: A repository supporting PDF question paper upload (librarians) and download (students) filtered by academic branch, subject, and publication year.
6. **Reading Stats Dashboard**: Displays user-specific metrics on the profile page, including total books completed, favorite category, and aggregate fines.
7. **Camera Barcode Scanner**: Integrates a client-side camera reader utilizing `@zxing/browser` to scan ISBN book barcodes or student library card QR codes for circulation autofills.
8. **Circulation & Audit Export**: One-click **CSV** and **PDF** report extraction for active checkouts, overdue fines, and system audit records.
9. **ISBN Auto-Fill Tool**: Integrates OpenLibrary catalog API query within the Add Book modal; auto-populates book titles, publication years, descriptions, and cover image URLs upon providing a valid ISBN.
10. **Advanced Charts Section**: Renders monthly circulation trends, horizontal top-10 borrowed book lists, and a 7×24 weekly peak borrowing hours heatmap grid under the admin dashboard.
11. **In-App Announcements**: Allows administrators to publish announcements targeting specific roles (or all). Displayed as dismissible dashboard banners for active sessions.
12. **Theme Persistence**: Persists user dark/light mode preference inside a JSONB column (`preferences`) in Supabase (or TEXT in SQLite) so it remains synced across browser sessions and devices.

### Security Features (August 2026)
13. **Email Verification**: Cryptographically secure token-based verification with 24-hour expiry and single-use guarantee.
14. **Password Reset Flow**: Anti-enumeration forgot-password with SHA-256-hashed tokens expiring in 15 minutes.
15. **Brute-Force Rate Limiting**: Sliding-window per-IP+email limiter on login and sensitive auth endpoints.
16. **Password Complexity Enforcement**: Server-side strength validation with client-side real-time checklist.

---

## 📄 License
MIT License. Created by Srujan Hariwal.
