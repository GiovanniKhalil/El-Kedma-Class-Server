# Archangel Michael Sunday School Management Platform

A full-stack, Arabic-first (RTL) class management and pastoral care web application built for **Grade 1 & Grade 2 Primary Sunday School** service (**أسرة الملاك ميخائيل — أولى وثانية ابتدائي**). It unifies student evaluation, multi-session attendance tracking, reward points, grade-specific lesson scheduling, pastoral visitation workflows, Excel import/export, and role-based parent/student portals behind real-time multi-device synchronization.

---

## Executive Summary

Managing a large two-grade Sunday School ministry involves coordinating dozens of students, servant rosters, weekly liturgical/educational segments, home visitations, and parent communications. This platform replaces fragmented spreadsheets with a single role-projected system featuring:

- **Strict Role-Based Access Control (RBAC)** across four tiers (`head_servant`, `assistant_head`, `servant`, and `student`) enforced consistently at the UI projection layer, Express API middleware, and Firestore security rules.
- **Real-Time Multi-Device Sync** combining an Express/Node.js REST + Server-Sent Events (SSE) backend with bidirectional Google Cloud Firestore mirroring and automatic cold-start hydration.
- **Domain-Tailored Workflows** including dual-session attendance (Mass & Sunday School), grade-independent lesson topics and memory verses, automated schedule expiration, round-robin visitation assignment, birthday tracking, and audited profile/data change requests.

---

## Key Features & Functional Workflows

### 1. Authentication, Onboarding & Account Lifecycle
- **Case-Sensitive Login & Anti-Enumeration**: Exact (`===`) username matching against salted SHA-256 password hashes with no pre-login identity preview.
- **First-Time Bootstrap Flow**: Detects an empty database via `GET /api/auth/bootstrap-status` and guides initial creation of the primary Head Servant account.
- **Mandatory Password Rotation**: Accounts flagged with `mustChangePassword` (newly provisioned or temporary-password accounts) are gated behind a forced password-change modal before accessing the workspace.
- **Phone-Verified Password Recovery**: Self-service password reset verified against exact username and registered parent/servant phone number.
- **Account & Security Console** *(Leadership)*: Create standalone accounts, edit usernames, generate temporary credentials, filter by temporary-password status, and share onboarding credentials via formatted WhatsApp links.

### 2. Student & Parent Portal
- **Dashboard & Evaluations**: Displays student star points, progress toward the 300-point golden shield milestone, evaluation metrics (`memoryVerse`, `bibleQuiz`, `behavior`, `attendanceRate`), and recent attendance history tagged by session type (Mass vs. Sunday School).
- **Dynamic Grade-Specific Lesson & Verse Card**: Automatically resolves the upcoming scheduled week's lesson topic and memory verse for the student's specific grade (`first_primary` or `second_primary`), with graceful fallback for legacy schedules.
- **Supervised Data Change Requests**: Students/parents view their personal records read-only and submit structured change requests (phone numbers, address, birth date, academic grade, health notes) into a leadership approval queue rather than mutating records directly.
- **Announcements & Servant Directory**: Audience-filtered announcements feed (`all`, `students_only`) and quick-contact cards (`tel:` / WhatsApp) for class servants.

### 3. Servant & Leadership Operations
- **Servant Dashboard**: Live cohort counts (First Primary vs. Second Primary), quick-action shortcuts, and audience-segmented announcements (`all`, `servants_only`, or urgent notices).
- **Quick Attendance & Evaluation Tracking**: Bulk mark `present` / `absent` across Mass (`mass`) or Sunday School (`sunday_school`) sessions with automatic recalculation of per-student `attendanceRate`, plus manual per-date editing and removal in student profiles.
- **Points & Rewards Ledger**: Award bonus or apply penalty points (`1–1000`) with mandatory written reasons appended to each student's `pointsHistory`. Leadership can perform term-end point resets protected by typed confirmation keywords.
- **Excel / CSV Data Pipelines (`xlsx`)**:
  - **Bulk Student Import**: Client-side parsing of `.xlsx`/`.csv` rosters with duplicate-name detection, row-level selection, and automatic student account provisioning.
  - **Formatted Attendance Export**: Generates `.xlsx` workbooks filtered by grade and session type (`mass`, `sunday_school`, or both).
- **Batch Cohort Management** *(Leadership)*: Bulk-promote students between grades or archive/delete graduating cohorts with explicit confirmation safeguards.

### 4. Monthly Service & Visitation Scheduling
- **Monthly Sunday School Schedules**:
  - **Independent Grade Curriculum**: Each weekly item supports separate lesson topics (`firstPrimaryLessonTopic`, `secondPrimaryLessonTopic`), memory verses (`firstPrimaryVerse`, `secondPrimaryVerse`), and primary/backup teachers per grade while maintaining backward compatibility with legacy shared fields (`weekTheme`, `bibleVerse`).
  - **7 Optional Program Segments**: Toggleable assignments (`openingPrayer`, `hymns`, `coptic`, `rites`, `behavior`, `weeklyReadings`, `visitationReview`) with primary and backup servants and one-click role swapping.
  - **Automatic Date Expiration**: Expired weekly schedules are automatically pruned based on local calendar `isoDate`.
- **Permanent Weekly Visitation Board**:
  - Persistent student-to-servant tracking board featuring fair round-robin auto-distribution, manual assignment editing, and per-student visitation status tracking (`pending`, `called`, `visited`, `no_answer`, `special_care`) with notes.

### 5. Birthday Center & Pastoral Audit Trail
- **Birthday Center**: Highlights today's birthdays with the assigned visitation servant, lists current-month birthdays, provides a 12-month calendar view, and generates pre-filled WhatsApp birthday greetings.
- **Notifications & Approvals Inbox** *(Leadership)*: Two-tab review center for approving/rejecting student `DataChangeRequest` submissions (auto-applying approved edits to student & account records) and reviewing `ServantChangeLog` audit entries generated whenever servants update their own profiles.

---

## System Architecture & Data Security

### Architecture Overview
The codebase follows a hybrid client-server + cloud-sync architecture designed to run seamlessly in both persistent Node.js environments and stateless serverless runtimes:

```text
┌─────────────────────────────────────────────────────────────────────────┐
│ React 19 SPA (Vite + Tailwind CSS v4 + AppContext State Orchestrator)   │
├───────────────────────────────────┬─────────────────────────────────────┤
│ REST + SSE Client (apiClient.ts)  │ Firestore Real-Time SDK (db, auth)  │
│ • Bearer / Header / Cookie Auth   │ • Silent Anonymous Auth per device  │
│ • /api/events SSE live updates    │ • onSnapshot across 8 collections   │
└─────────────────┬─────────────────┴──────────────────┬──────────────────┘
                  │                                    │
                  ▼                                    ▼
┌─────────────────────────────────┐  ┌────────────────────────────────────┐
│ Express API Server (server.ts)  │  │ Cloud Firestore + Security Rules   │
│ • Role-projected state payloads │  │ • Schema & field-type validation   │
│ • File/tmp JSON store (dbStore) │  │ • Immutable ownerUid & timestamps  │
└─────────────────────────────────┘  └────────────────────────────────────┘
```

- **Frontend State & Sync (`src/context/AppContext.tsx`)**: Manages optimistic UI updates, revision-guarded server reconciliation (`lastRevisionRef`), SSE event handling, and automatic Firestore write-through/hydration (`src/database/firestoreSync.ts` & `src/database/collections.ts`).
- **Backend API (`server.ts` & `server/dbStore.ts`)**: Exports a modular `createApp()` factory wrapped for serverless execution (`api/index.ts`) and standalone local execution on port `3000`. All API responses project state according to the caller's authenticated role so sensitive records never leak to lower-privilege clients.

### Role-Based Access Control (RBAC)
| Role | Scope & Permissions |
| :--- | :--- |
| `head_servant` | Full administrative access: manage all students, servants, roles, schedules, announcements, accounts/passwords, batch operations, audit logs, and cloud admin sync. |
| `assistant_head` | Operational leadership access: manage students, servants, schedules, visitation distribution, announcements, change requests, accounts, and batch operations. |
| `servant` | Ministry execution: view all students, record Mass/Sunday School attendance, award/deduct points, import/export rosters, update visitation statuses, and edit own profile (audited). |
| `student` | Least-privilege self-service: view own grades, attendance, points, grade-specific weekly lesson/verse, public/student announcements, servant contact directory, and submit data change requests. |

### Authentication & Cryptographic Design
- **Password Hashing (`src/utils/cryptoHelper.ts` & `server/dbStore.ts`)**: Passwords are never stored or synced in plaintext to Firestore. Client and server compute salted `sha256:<salt>:<hex>` digests using Web Crypto API / Node `crypto` with constant-time comparison (`crypto.timingSafeEqual` on the server; constant-time XOR loop on the client).
- **Stateless Session Tokens**: Authenticated sessions issue HMAC-SHA256 signed base64url payloads (`data.signature`, 14-day TTL) accepted via `Authorization: Bearer <token>`, `x-session-token` header, `HttpOnly` cookie, or query parameter for SSE streams.
- **Firestore Security Rules (`firestore.rules`)**:
  - Default-deny catch-all rule (`allow read, write: if false;`).
  - Strict schema validation functions (`isValidStudent`, `isValidServant`, `isValidUserAccount`, `isValidMonthlySchedule`, etc.) enforcing exact allowed keys (`hasOnly`), bounded string lengths, enum checks, and ID regex patterns.
  - Immutable `ownerUid` and `createdAt` enforcement (`hasImmutableOwnerAndTimestamps()`) plus referential `exists()` checks for `changeRequests` and `servantLogs`.
  - Background **Firebase Anonymous Authentication** (`signInAnonymously`) enables multi-device Firestore listeners without requiring Google accounts on student/servant devices, while `admins` and `members` registries remain strictly restricted.

### Database Collections
All domain entities are defined in `src/types/index.ts` and validated by `firebase-blueprint.json`:
- `students` — Student profiles, parent contacts, grades (`StudentGrades`), `pointsHistory[]`, and `recentAttendance[]`.
- `servants` — Servant profiles, roles, titles, assigned grades, and pastoral metadata.
- `accounts` — 1:1 linked login credentials (`username`, `passwordHash`, temporary/forced-rotation flags, `registeredPhone`).
- `schedules` — Monthly Sunday School schedules containing dated `weeks[]` with grade-specific topics/verses and 7 optional segment assignments.
- `visitationSchedules` — Persistent weekly visitation boards mapping servant assignments and per-student visitation status records.
- `announcements` — Audience-scoped notices (`all`, `students_only`, `servants_only`).
- `changeRequests` — Student-submitted profile modification requests linked via `studentId`.
- `servantLogs` — Audit trail of servant self-profile edits linked via `servantId`.
- `admins` & `members` — Firebase privilege registries governing administrative cloud operations.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 8
- **Styling & UI**: Tailwind CSS v4 (`@tailwindcss/vite`, Autoprefixer), `lucide-react` icons, `motion` animations, Arabic RTL layout with Cairo typography
- **Backend & Server**: Node.js, Express 4, `tsx`, Server-Sent Events (SSE)
- **Database & Auth**: Firebase (`firebase/firestore`, `firebase/auth`), local/tmp JSON persistence (`server/dbStore.ts`)
- **Spreadsheets & Media**: `xlsx` (SheetJS) for Excel/CSV import and formatted attendance export; HTML5 Canvas client-side avatar compression (`src/utils/imageHelper.ts`)
- **Tooling & Security Validation**: ESLint 10, `@firebase/eslint-plugin-security-rules`, `dotenv`

---

## Project Structure

```text
├── api/                     # Serverless entry point wrapping Express createApp()
├── public/assets/           # Static visual assets & emblems
├── server/
│   ├── dbStore.ts           # JSON state store, password verification & role projection
│   └── initialSeed.json     # Baseline seed structure for empty local initialization
├── src/
│   ├── components/
│   │   ├── admin/           # AccountManagementModal, BatchManageModal, RequestsAndAlertsModal, ServantsTab, etc.
│   │   ├── auth/            # LoginPage, ChangePasswordModal
│   │   ├── common/          # Avatar & compressed local upload field
│   │   ├── servants/        # ServantHome, MakhdoumeenTab, MonthlyScheduleTab, WeeklyVisitationTab, Excel/Attendance modals
│   │   └── student/         # StudentHome, StudentProfile
│   ├── context/             # AppContext (centralized state, SSE sync & Firestore listeners)
│   ├── database/            # Firestore mappers (collections.ts) & sync engine (firestoreSync.ts)
│   ├── services/            # Typed REST & SSE API client (apiClient.ts)
│   ├── types/               # Shared TypeScript domain interfaces & segment definitions
│   ├── utils/               # Crypto, attendance, Excel, Arabic date, image & phone helpers
│   ├── App.tsx              # Role-aware shell & tab routing
│   └── firebase.ts          # Firebase app, Auth & Firestore initialization
├── firebase-blueprint.json  # Canonical Firestore entity & schema definitions
├── firestore.rules          # Production Firestore security & validation rules
├── server.ts                # Express server, API routes, SSE broadcaster & Vite middleware
└── .env.example             # Environment variable template
```

---

## Local Development Setup

### Prerequisites
- **Node.js** (v18+ recommended) and **npm**
- A Firebase project with **Firestore** and **Authentication** (Anonymous & Google providers) enabled if testing cloud sync locally

### Setup Steps

1. **Clone the repository and install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env` and fill in your local values:
   ```bash
   cp .env.example .env
   ```
   Variables defined in `.env.example`:
   - `PORT` — HTTP server port (defaults to `3000`).
   - `NODE_ENV` — Runtime mode (`development` or `production`).
   - `SESSION_SECRET` — Random secret string (at least 32 characters) for signing HMAC-SHA256 session tokens. If omitted locally, the server auto-generates a local secret file.
   - `GEMINI_API_KEY` — Optional placeholder for server-side AI helper routes if enabled.
   - `APP_URL` — Base URL where the local or hosted instance runs.

3. **Provide local Firebase web configuration:**
   Ensure `firebase-applet-config.json` in the project root contains your own Firebase Web SDK configuration (`apiKey`, `authDomain`, `projectId`, `firestoreDatabaseId`, etc.) matching your local/test Firebase project, and deploy `firestore.rules` to that project if using Firestore.

4. **Start the development server:**
   ```bash
   npm run dev
   ```
   This launches the Express backend with Vite middleware attached on `http://localhost:3000`.

5. **Type-check and build for production:**
   ```bash
   npm run lint
   npm run build
   ```
   To run the compiled production server locally:
   ```bash
   npm start
   ```