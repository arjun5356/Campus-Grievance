# Campus Operations — Complete Project Explanation & Architecture Guide

Campus Operations is a role-based **campus grievance, maintenance, and network-health management system** built for one institution. Students report issues across campus buildings, department staff resolve assigned tickets within SLA deadlines, and administrators manage routing, escalations, and user accounts.

The repository contains **two independent frontend applications** connected to **one shared Supabase (PostgreSQL + Auth + RLS) backend**:

- **`apps/nextjs-app`** — Full-stack Next.js 16 App Router implementation (deployed live at **<https://campus-grievance.vercel.app>**).
- **`apps/react-app`** — Client-side React 19 + Vite Single-Page Application (SPA) reimplementation of the same product (`http://localhost:5173`).
 
---

## 1. How Everything Connects (Big Picture)

```text
                        ┌──────────────────────────────────────────────┐
                        │                 USERS (Browser)              │
                        │    Student   │    Dept Staff    │   Admin    │
                        └──────┬───────────────────────────────┬───────┘
                               │                               │
              HTTP + Cookies   │                               │  Direct Browser HTTPS + JWT
              (SSR + Actions)  │                               │  (localStorage session)
                               ▼                               ▼
     ┌───────────────────────────────────┐       ┌───────────────────────────────────┐
     │     apps/nextjs-app (Vercel)      │       │      apps/react-app (Vite)        │
     │  • Next.js 16 App Router          │       │  • React Router 7 SPA             │
     │  • proxy.ts (JWT claims refresh)  │       │  • ProtectedRoute role guards     │
     │  • Server Components + Actions    │       │  • AuthContext + useQuery cache   │
     │  • Admin Client (service_role)    │       │  • Browser Supabase JS client     │
     └─────────────────┬─────────────────┘       └─────────────────┬─────────────────┘
                       │                                           │
                       └─────────────────────┬─────────────────────┘
                                             │
                                             ▼
              ┌─────────────────────────────────────────────────────────────┐
              │                SUPABASE BACKEND (PostgreSQL)                │
              │  • Auth (auth.users, JWTs, PKCE / email verification)       │
              │  • PostgREST Auto-API (queries + SECURITY DEFINER RPCs)     │
              │  • 9 Public Tables + Constraints + Generated Columns        │
              │  • PL/pgSQL Triggers (ticket #, routing, SLA, audit trail)  │
              │  • Row-Level Security (RLS enforcement on every row)        │
              └─────────────────────────────────────────────────────────────┘
```

### Key Architectural Principles
1. **One database owns all business rules:** Ticket numbers, default department routing, SLA deadlines, legal status transitions, and the audit history (`ticket_events`) are enforced inside PostgreSQL triggers and Row-Level Security (RLS) policies—not only in UI code.
2. **Same data across both apps:** Because both `apps/nextjs-app` and `apps/react-app` point to the same Supabase project, a ticket created or updated in one app appears immediately in the other.
3. **Zero shared frontend code:** Neither app imports files from the other. Each has its own `package.json`, environment variables, components, validation, and build pipeline so each framework approach stands cleanly on its own.

---

## 2. Tech Stack

### Shared Backend (`supabase/`)
- **PostgreSQL + Supabase:** Primary database, authentication (`auth.users`), and auto-generated REST endpoints (PostgREST).
- **PL/pgSQL Triggers & Functions:** Enforces workflow invariants, snapshots SLA hours, calculates network quality scores, and writes immutable audit events.
- **Row-Level Security (RLS):** Controls row/column access per user role (`student`, `staff`, `admin`) and active account status (`is_active_user()`).

### Next.js Application (`apps/nextjs-app`)
- **Framework:** Next.js `16.4.6` (App Router, Server Components, Server Actions, `proxy.ts`) + React `19.3.0` + TypeScript `5`.
- **Styling & Typography:** Tailwind CSS `4` (`@tailwindcss/turbopack`), self-hosted `@fontsource/poppins`, `lucide-react` icons, `clsx` + `tailwind-merge`.
- **Supabase Integration:** `@supabase/ssr` (`^0.7.0`) for cookie-based SSR sessions + `@supabase/supabase-js` (`^2.58.0`) for browser/admin clients.
- **Validation & Charts:** `zod` (`^4.1.12`) for server/client form schemas, `recharts` (`^3.2.1`) for client-side chart islands.
- **Hosting:** Vercel (`https://campus-grievance.vercel.app`).

### React SPA (`apps/react-app`)
- **Build Tool & Router:** Vite `8.4.0` + React `19.3.0` + React Router `7` (`react-router-dom`) + TypeScript `5`.
- **Styling & Typography:** Tailwind CSS `4` (`@tailwindcss/vite`), self-hosted `@fontsource/poppins`, `lucide-react` icons, `clsx` + `tailwind-merge`.
- **Supabase Integration:** `@supabase/supabase-js` (`^2.58.0`) running entirely in the browser (`localStorage` session).
- **Validation & Charts:** `zod` (`^4.1.12`) + `recharts` (`^3.2.1`).
- **SPA Rewrite Config:** `apps/react-app/vercel.json` rewrites all routes to `/index.html` for History API deep linking.

---

## 3. Part-by-Part Breakdown: How Each Layer Works

### Part A: Database & Security Layer (`supabase/`)
Migrations live in `supabase/migrations/` and seed reference data lives in `supabase/seed.sql`.

#### Core Tables (9 public tables)
| Table | Purpose |
| --- | --- |
| `departments` | 7 seeded teams (`EST`, `ELE`, `PLB`, `ITS`, `NET`, `HOS`, `ACA`) that own ticket queues. |
| `categories` | 8 issue categories (`maintenance`, `electrical`, `plumbing`, `it_support`, `network`, `hostel`, `academic_administration`, `other`), each mapped to a `default_department_id`. |
| `locations` | 10 campus buildings/areas (`MAB`, `LIB`, `CC`, `ADM`, `BH`, `GH`, `SPT`, `CAF`, `WSH`, `AUD`). |
| `sla_policies` | Target `resolution_hours` per `(category_id, priority)` pair. |
| `profiles` | 1:1 with `auth.users`; stores `full_name`, `role` (`student`, `staff`, `admin`), `department_id`, `roll_number`, `is_active`. |
| `tickets` | Core complaint record with generated `ticket_number` (`GRV-YY-0000`), `status`, `priority`, `sla_hours`, `sla_due_at`, `reopen_count`. |
| `ticket_comments` | Conversation thread (`is_internal = true` marks staff/admin-only notes hidden from students). Immutable (no update/delete). |
| `ticket_events` | Immutable audit log written exclusively by triggers (`created`, `assigned`, `unassigned`, `status_changed`, `priority_changed`, `department_changed`, `sla_recalculated`, `reopened`). |
| `network_measurements` | User-submitted speed/latency/packet-loss reports with a stored generated `quality_score` column. |

#### Triggers & Automated Invariants
- **`on_auth_user_created` (`auth.users`):** Automatically creates a `profiles` row with `role = 'student'`. Client signup metadata cannot grant `staff` or `admin`.
- **`tickets_before_insert` (`tickets`):** Assigns `department_id` from the chosen category's default department, snapshots `sla_hours` and `sla_due_at` from `sla_policies`, forces initial `status = 'open'` and `assigned_to = null`.
- **`tickets_after_insert` (`tickets`):** Inserts the initial `created` audit row into `ticket_events`.
- **`tickets_before_update` & `tickets_after_update` (`tickets`):** Enforces legal state transitions, updates `resolved_at` / `closed_at` / `reopen_count`, recalculates `sla_due_at` if priority changes, clears `assigned_to` when moving departments, and appends every transition to `ticket_events`.

#### Row-Level Security (RLS) & RPCs
- `anon` has **zero table privileges**. Every RLS policy checks `is_active_user()`, cutting off deactivated accounts immediately.
- **Visibility rules:** Students read/update only their own tickets (and can only reopen or confirm/close `resolved` tickets). Staff read/work tickets belonging to their own department. Admins can see and manage across all departments. No table allows `DELETE`.
- **Database RPCs (`SECURITY DEFINER`):**
  - `admin_update_user(...)`: Verifies `is_admin()`, blocks self-demotion/deactivation, guarantees at least one active admin remains, requires a department for staff, and unassigns active tickets if a staff member leaves their department.
  - `network_overview(p_days)`, `network_location_stats(p_days)`, `network_issue_stats(p_days)`: Return aggregated campus network health metrics without exposing individual user rows.

---

### Part B: Next.js Application (`apps/nextjs-app`)
The Next.js app uses a **server-first** model where HTML renders on the server, database reads run close to the server, and secrets stay strictly off the client.

1. **Request Interception (`proxy.ts` & `lib/supabase/proxy.ts`)**
   - Runs before route rendering to refresh Supabase session cookies and perform coarse auth redirects.
   - Uses `supabase.auth.getClaims()` (verifies asymmetric JWTs locally via JWKS and falls back to `getUser()` when needed) without extra `profiles` queries.
   - Protects `/dashboard`, `/tickets`, `/network`, `/analytics`, `/escalations`, `/profile`, and `/admin` routes, redirecting unauthenticated users to `/login?next=...` (or `/setup` if Supabase env vars are missing).

2. **Server Session Helpers (`lib/auth/session.ts`)**
   - `getSession()` is wrapped in `React.cache`, verifying JWT claims via `getClaims()` and fetching the user's `profiles` row + department name once per HTTP request.
   - `requireUser()`, `requireRole()`, `requireStaffOrAdmin()`, and `requireAdmin()` guard layouts, pages, and Server Actions. Inactive profiles redirect to `/account-disabled`.

3. **Route Structure (`app/`)**
   - `app/(auth)/`: `/login` and `/register` (handled via Server Actions in `app/(auth)/actions.ts`). `signUp` enforces optional `ALLOWED_EMAIL_DOMAIN` and uses `/auth/callback` for PKCE code exchange.
   - `app/(app)/`: Authenticated shell marked `export const dynamic = "force-dynamic"`. Renders `AppShell` (`components/layout/app-shell.tsx`) with horizontal navigation, live badge counts (`open`, `total`, `overdue`), keyboard-shortcut search (`/`), and role-aware links.
   - `app/setup/` & `app/account-disabled/`: Graceful fallback pages when env vars are missing or an account is deactivated.

4. **Data Fetching & Mutations**
   - **Reads (`lib/queries/`):** Server Components fetch filtered ticket lists, ticket details (`getTicket` cached with `React.cache`), `getReferenceData` (`React.cache`), dashboard/analytics metrics, and admin directories in parallel with `Promise.all()`.
   - **Writes (`actions.ts`):** Client forms submit to Server Actions via `ActionForm` + `useActionState`, validate inputs with Zod (`lib/validation/schemas.ts`), mutate Supabase under the user's cookie session, translate Postgres error codes via `lib/server/errors.ts`, call `revalidatePath()`, and redirect or return typed field errors.
   - **Privileged Admin Client (`lib/supabase/admin.ts`):** Uses `SUPABASE_SERVICE_ROLE_KEY` exclusively on the server to create staff/admin accounts (`admin.auth.admin.createUser` + `admin_update_user` RPC), list user emails (`auth.users`), and ban/unban deactivated accounts.

5. **Security Headers (`next.config.ts`)**
   - Disables `X-Powered-By` and adds `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy`.

---

### Part C: React Single-Page Application (`apps/react-app`)
The React app implements the exact same product entirely in the browser with no Node server layer.

1. **Client Routing & Role Guards (`src/App.tsx` & `src/components/ProtectedRoute.tsx`)**
   - Uses React Router `<Routes>` with nested layout routes: `<ProtectedRoute />` (requires active session + active profile) → `<AppShell />` → role-restricted sub-routes (`student`/`staff` for `/tickets/new`, `staff`/`admin` for `/escalations` and `/analytics`, `admin` for `/admin/*`).
   - If `VITE_SUPABASE_URL` or `VITE_SUPABASE_ANON_KEY` is missing, `App.tsx` renders `<SetupPage />`.

2. **Authentication State (`src/context/AuthContext.tsx`)**
   - Reads the initial session via `supabase.auth.getSession()`, loads the matching `profiles` row, and subscribes to `onAuthStateChange` (skipping redundant `INITIAL_SESSION` profile fetches while deferring profile reloads cleanly).
   - Clears in-memory query caches on `signIn`, `signOut`, and user changes so another user's cached views can never bleed across sessions.

3. **Service Layer & Caching (`src/services/`, `src/hooks/useQuery.ts`, `src/hooks/queries.ts`)**
   - `services/` encapsulates all PostgREST reads, mutations, RPC calls (`admin_update_user`, network RPCs), and Postgres error mapping (`services/errors.ts`).
   - `useQuery` maintains a module-level in-memory `Map` cache (stale-while-revalidate): revisiting already-visited pages displays cached results immediately while silently refreshing in the background, and `refetch()` updates the view after mutations.

4. **Strict Client Secret Isolation**
   - Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` exist in `.env.local`.
   - `SUPABASE_SERVICE_ROLE_KEY` is never present in `apps/react-app`, so browser admin screens edit roles, departments, active flags, routing, and SLA policies via RLS/RPCs, while creating new accounts or reading `auth.users` emails stays reserved for the Next.js server app / CLI seed scripts.

---

## 4. End-to-End Application Workflows

### Workflow 1: User Onboarding & Login
1. **Student Self-Registration (`/register`):** User submits name, email, and password → Supabase creates `auth.users` row → `on_auth_user_created` trigger automatically creates a `profiles` row with `role = 'student'`.
2. **Staff / Admin Creation (Next.js `/admin/users` or `npm run seed:users`):** Admin uses the server-side `createAdminClient()` (`service_role`) to create a pre-confirmed user in `auth.users`, then invokes `admin_update_user` RPC to assign `role = 'staff' | 'admin'` and `department_id`.
3. **Login (`/login`):** Verifies credentials via Supabase Auth, verifies `profiles.is_active === true`, and redirects to `/dashboard` (or the requested `next` path).

### Workflow 2: Ticket Lifecycle & SLA Handling
```text
  Student / Staff submits ticket
               │
               ▼ (Trigger: assigns default dept, snapshots SLA, sets GRV-YY-XXXX)
           [ OPEN ] ──── Staff claims or Admin assigns ────► [ ASSIGNED ]
                                                                  │
                                                    Staff starts  │
                                                                  ▼
           [ CLOSED ] ◄── Reporter confirms fix ─────── [ RESOLVED ] ◄── Staff resolves (with note) ── [ IN_PROGRESS ]
               ▲                                              │
               │                                 Reporter     │
               └─────────────(reopen_count++)──── reopens ────┘
```
1. **Creation (`/tickets/new`):** Reporter enters title, description, category, location, optional room detail, and priority. Database automatically sets `department_id` and calculates `sla_due_at`.
2. **Triage & Work (`/tickets` & `/tickets/[id]`):**
   - Department staff can **Claim** (`open` → `assigned`), **Start work** (`assigned` → `in_progress`), or **Resolve** (`in_progress` → `resolved` with a required resolution note).
   - Admins (and staff where permitted) can assign/unassign department staff, change priority (recalculating `sla_due_at` from `created_at`), reassign departments (clearing cross-department assignees), or apply administrative status overrides.
3. **Confirmation or Reopening:** Only the original reporter can **Confirm & Close** a `resolved` ticket or **Reopen** it back to `in_progress` (incrementing `reopen_count`).
4. **Escalations (`/escalations`) & Analytics (`/analytics`):** Staff and admins monitor active tickets approaching or past `sla_due_at`, track SLA compliance rates, average resolution hours, and category/department/priority breakdowns via Recharts visualizations.

### Workflow 3: Campus Network Health (`/network` & `/network/report`)
1. Any signed-in user can submit a measurement (campus location, connection type `wifi | ethernet | mobile`, issue type, download Mbps, upload Mbps, latency ms, packet loss %).
2. PostgreSQL computes `quality_score` (0–100 weighted: 40% download, 20% upload, 25% latency, 15% packet loss) as a stored generated column.
3. All users view anonymized campus-wide averages, location bands (**Good** ≥ 75, **Fair** 45–74, **Poor** < 45 once ≥ 3 samples exist), and issue breakdowns returned by `SECURITY DEFINER` RPCs—while raw measurements remain private to the submitter, staff, and admins.

---

## 5. Comparison: `apps/nextjs-app` vs `apps/react-app`

| Aspect | `apps/nextjs-app` (Production) | `apps/react-app` (Vite SPA) |
| --- | --- | --- |
| **Rendering** | Server Components + selective Client Components | 100% Client-Side Rendering (SPA) |
| **Routing** | Next.js App Router (`app/`) + `proxy.ts` | React Router 7 (`BrowserRouter`) + `<ProtectedRoute />` |
| **Auth Storage** | HTTP cookies (`@supabase/ssr`) | Browser `localStorage` (`@supabase/supabase-js`) |
| **Session Verification** | `getClaims()` in proxy & `React.cache` session helper | `getSession()` + `onAuthStateChange` in `AuthContext` |
| **Mutations** | Next.js Server Actions (`FormData` + `useActionState`) | Direct async Supabase JS service calls |
| **Caching** | `React.cache()` per request + `revalidatePath()` | Module-level `Map` SWR cache (`useQuery`) |
| **Service-Role Features** | Yes: create staff/admin users, read user emails, ban users | Intentionally excluded (cannot ship secret key in browser JS) |

---

## 6. Deployment & Local Development Setup

### Environment Variables
- **Next.js (`apps/nextjs-app/.env.local` & Vercel Production/Preview):**
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  - `SUPABASE_SERVICE_ROLE_KEY` *(server-only)*
  - `ALLOWED_EMAIL_DOMAIN` *(optional, server-only)*
- **React SPA (`apps/react-app/.env.local`):**
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_ANON_KEY`

### Running Locally
Each app installs and runs from its own folder (there is no root `package.json`):

```powershell
# Next.js app (http://localhost:3000)
cd apps/nextjs-app
npm install
npm run dev

# React SPA (http://localhost:5173)
cd apps/react-app
npm install
npm run dev
```

### Live Production Deployment
- **Vercel URL:** <https://campus-grievance.vercel.app> (Root Directory: `apps/nextjs-app`, auto-deploys from GitHub `main`).
- **Supabase Auth URL Configuration:** Configure **Site URL** as `https://campus-grievance.vercel.app` and allow-list `https://campus-grievance.vercel.app/auth/callback` (plus `http://localhost:3000/**` and `http://localhost:5173/**` for local development).
