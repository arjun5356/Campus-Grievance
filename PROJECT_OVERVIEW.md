# Campus Operations — Complete Project Master Guide & React Viva Reference

Live Deployment: https://campus-grievance.vercel.app/
Single Codebase: `apps/nextjs-app` (100% plain JavaScript `.js` + React `.jsx`, zero TypeScript)
Database & Security Migrations: `supabase/`

Campus Operations is a full-stack campus grievance management, department ticketing, SLA deadline tracking, and network health monitoring portal. Students submit campus issues (maintenance, electrical, plumbing, IT, network, hostel, or academic), department staff triage and fix complaints within priority-based SLA deadlines, and administrators manage user accounts, department routing, SLA targets, and campus-wide analytics.

The project is built using **React 19.3**, **Next.js 16.4 (App Router)**, **plain JavaScript (`.js` & `.jsx`)**, **Tailwind CSS 4**, **Zod**, **Recharts**, and **Supabase PostgreSQL**.

---

## Part 1: Architecture, Folder Separation & Screenshot Comparisons

### 1.1 How React and Next.js Are Separated Inside `apps/nextjs-app`

Inside `apps/nextjs-app/`, UI code and framework/server code live in distinct folders with zero TypeScript overhead:

- **React UI Layer (`apps/nextjs-app/react/` — 53 `.jsx` files):**
  - `react/views/` (**23 `.jsx` files**): Full page screens (`DashboardView`, `TicketsView`, `NewTicketView`, `TicketDetailView`, `EscalationsView`, `AnalyticsView`, `NetworkView`, `NetworkReportView`, `ProfileView`, `AdminUsersView`, `AdminUserDetailView`, `AdminDepartmentsView`, `AdminDepartmentDetailView`, `AdminSlaView`, `LoginView`, `RegisterView`, `ForgotPasswordView`, `ResetPasswordView`, `AccountDisabledView`, `SetupView`, `NotFoundView`, `LoadingView`, `GlobalErrorView`/`AppErrorView`).
  - `react/components/` (**30 `.jsx` files**): Shared design primitives (`ui/`), page frames (`AppShell`, `AuthShell`), auth forms, ticket components, charts, profile editor, network speed-test form, and admin editors.
- **Next.js App Router Layer (`apps/nextjs-app/app/` — 35 `.js` files + `globals.css` / `icon.svg`):**
  - Thin route entry files (`page.js`, `layout.js`, `loading.js`, `error.js`, `not-found.js`, `route.js`) plus Server Actions (`actions.js`). Each `page.js` handles route metadata, auth guards (`requireUser`/`requireAdmin`), URL `params`/`searchParams`, and Supabase queries, then passes plain props straight to `<XxxView ... />`.
- **Shared JavaScript Logic (`apps/nextjs-app/lib/` — 18 `.js` files):**
  - `lib/auth/session.js`: Session reader + route guards.
  - `lib/supabase/`: `server.js` (cookie SSR client cached per request via `React.cache()`), `proxy.js` (request session gatekeeper), `admin.js` (server-only service-role client), `client.js` (browser helper).
  - `lib/validation/`: Zod schemas (`schemas.js`) and `FormData` helpers (`form.js`).
  - `lib/domain/`: Pure business rules (`ticket-status.js`, `sla.js`, `network.js`).
  - `lib/queries/`: Read-only server query modules (`tickets.js`, `analytics.js`, `network.js`, `admin.js`).
  - `lib/server/errors.js`: PostgreSQL error translator (`describeDbError`).
  - `lib/constants.js`, `lib/format.js`, `lib/utils.js`: Shared constants (`PAGE_SIZE = 15`, `MIN_NETWORK_SAMPLES = 3`, `ANALYTICS_RANGES = [7, 30, 90]`), formatters, and Tailwind `cn()`.
- **Config & Edge Protection (`apps/nextjs-app/`):**
  - `jsconfig.json`: Defines `@/*` path alias cleanly without TypeScript.
  - `next.config.mjs`: Configures security headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`), `poweredByHeader: false`, `turbopack` Tailwind rule, and client `staleTimes` (`dynamic: 15`, `static: 180`).
  - `eslint.config.mjs`: Uses `eslint-config-next/core-web-vitals`.
  - `proxy.js`: Calls `updateSession(request)` before protected routes load.

### 1.2 Why Screenshot Items (`App.jsx`, `main.jsx`, `useQuery`, `useEffect` Fetch) Are Not Here

If you compare this project against your class Vite React project (Screenshot 1) or minimal Next.js template (Screenshot 2), several classic files or packages are absent by design. Here is **why** each one is missing and **what replaces it**:

1. **Why is there no `App.jsx`?**
   - In Vite/CRA, `App.jsx` holds both the persistent navbar/layout shell and `<Routes>`.
   - In Next.js App Router, there is **no `App.jsx`** (even your 2nd Next.js screenshot does not contain `App.jsx`). Its jobs live in three clean places:
     1. **`app/layout.js` (`RootLayout`):** Renders `<html>` and `<body>`, loads global Tailwind CSS 4 (`app/globals.css`) and self-hosted **Poppins** fonts (`@fontsource/poppins`), and configures shared page titles (`%s · Campus Operations`).
     2. **`app/(app)/layout.js` (`AppLayout`) + `react/components/layout/app-shell.jsx` (`AppShell`):** Runs around every signed-in page, fetches profile + ticket badge counts on the server, and renders `{children}` inside the persistent header, navbar, mobile drawer, `/` command search, overdue bell, profile link, and sign-out button.
     3. **`react/components/layout/auth-shell.jsx` (`AuthShell`):** Wraps unauthenticated login/register/forgot-password pages in the split-screen card layout.

2. **Why are there no `main.jsx`, `index.html`, or `vite.config.js`?**
   - Vite mounts React into `<div id="root">` in `index.html` using `ReactDOM.createRoot(...)` in `main.jsx`. Next.js manages HTML generation, server rendering, client hydration, and asset bundling internally through **`app/layout.js`**, **`app/page.js`**, and **`next.config.mjs`**.

3. **Why are there no `App.css` or `index.css`?**
   - Global CSS lives in one place: **`app/globals.css`**, declaring Tailwind CSS 4 theme tokens (`@theme { --color-canvas: ... }`) and base typography (`Poppins`).

4. **Why is there no `react-router-dom` (`<BrowserRouter>`, `<Routes>`, `<Route>`)?**
   - Folders inside `app/` ARE the router (`dashboard/page.js` -> `/dashboard`, `tickets/[id]/page.js` -> `/tickets/:id`), `<Link>` from `next/link` handles SPA transitions, `useRouter()` / `usePathname()` / `useSearchParams()` handle client navigation, and `proxy.js` protects routes on the server before pages render.

5. **Why are we NOT using `useEffect(() => fetch(...))` + `[loading, setLoading]` + `[error, setError]` or `@tanstack/react-query` (`useQuery`)?**
   Look at the commented code inside Screenshot 1 (`App.jsx`): a client-only Vite app downloads JS, renders a `"Loading students..."` fallback, starts `fetch(...)` inside `useEffect`, stores `students`, `loading`, and `error` manually in `useState`, or relies on `useQuery` (`@tanstack/react-query`) to manage caching and background refetching.
   **Why we intentionally skip `useEffect` fetching and React Query here:**
   - **Server Components Fetch Before Render:** Next.js `app/**/page.js` files fetch Supabase queries directly on the server via `await Promise.all(...)` *before* sending HTML—eliminating client fetch waterfalls and blank spinner flashes.
   - **Per-Request Deduplication (`React.cache()`):** Wrapping `createClient()`, `getSession()`, `getReferenceData()`, and `getTicket()` in `React.cache()` ensures layout, metadata, and page share a single database lookup.
   - **Built-In Loading & Error Boundaries:** `app/(app)/loading.js` (`LoadingView`) handles route transitions automatically, and `app/error.js` / `app/(app)/error.js` (`GlobalErrorView` / `AppErrorView`) handle failed loads with a `Retry` button (`reset()`).
   - **Mutations Without Client Cache Libraries:** Forms call Next.js Server Actions (`"use server"`) via React 19 **`useActionState`** and **`useFormStatus`**, then call `revalidatePath(...)` to refresh data—combined with `staleTimes` in `next.config.mjs` (`dynamic: 15`, `static: 180`).

6. **Why is there no `AuthContext` (`useContext`) or Redux?**
   - Instead of wrapping the client app in a context provider, `app/(app)/layout.js` reads the authenticated profile once per request and passes `profile`, `departmentName`, and `counts` down as plain props to `<AppShell>`, while pages read their required slices through cached `requireUser()`.

7. **Why did we use `react/` (`components/` + `views/` in `.jsx`) instead of `app/components/Navbar.js` from Screenshot 2?**
   - Moving all React UI out of `app/` into `react/components/*.jsx` and `react/views/*.jsx` keeps a strict visual and architectural boundary: `app/*.js` contains Next.js routing, auth checks, DB loading, and actions; `react/**/*.jsx` contains pure React UI.

---

## Part 2: Complete End-to-End Workflows (Click -> React -> Server -> PostgreSQL)

### 2.1 Authentication, Signup, Forgot Password & Change Password
1. **Student Self-Registration (`/register` -> `RegisterView` -> `RegisterForm` -> `signUp`):**
   - Student enters `full_name`, `email`, and `password` (`>= 8` chars).
   - `signUp` (`app/(auth)/actions.js`) validates with `registerSchema`. If `ALLOWED_EMAIL_DOMAIN` is configured, it checks the domain.
   - Inserting into `auth.users` fires PostgreSQL trigger **`on_auth_user_created`** (`handle_new_user()`), automatically inserting a `public.profiles` row with `role = 'student'`. Users cannot inject `staff` or `admin` via signup metadata.
   - When email confirmation is required, clicking the inbox link hits `app/auth/callback/route.js`, completes verification, and logs the student in.
2. **Sign In (`/login` -> `LoginView` -> `LoginForm` -> `signIn`):**
   - Validates credentials (`loginSchema`) and normalizes email to lowercase.
   - On failure: returns clear error banners (`"Email or password is incorrect."`, rate-limit warning, inactive account block) while keeping the entered email via `preservedEmail`.
   - On unconfirmed email (`email_not_confirmed`): reveals an inline **Resend link** box backed by `resendConfirmation`.
   - On valid auth: verifies `profiles.is_active === true`; if deactivated, calls `signOut()` immediately and blocks access.
3. **Forgot Password & Reset Password (`/forgot-password` -> `/auth/callback` -> `/reset-password`):**
   - User submits email in `ForgotPasswordForm` -> `requestPasswordReset` validates with `forgotPasswordSchema` and calls `supabase.auth.resetPasswordForEmail(email, { redirectTo: '${origin}/auth/callback?next=/reset-password' })`, returning a neutral success banner so attackers cannot probe registered accounts.
   - Clicking the email link hits `app/auth/callback/route.js`, which handles BOTH `?code=...` (`exchangeCodeForSession`) and `?token_hash=...&type=recovery` (`verifyOtp`). Expired/invalid links redirect cleanly back to `/forgot-password?message=...`, where `<UrlNotice />` reads `useSearchParams()` inside `<Suspense>` and displays the notice.
   - Valid links establish a recovery session cookie and land on `/reset-password`. Note that `lib/supabase/proxy.js` intentionally excludes `/reset-password` from the "redirect signed-in users to dashboard" rule used for `/login`, `/register`, and `/forgot-password`.
   - Submitting `ResetPasswordForm` invokes `updatePassword`, validates `resetPasswordSchema` (matching 8+ character `password` and `confirm_password`), checks `profiles.is_active`, calls `supabase.auth.updateUser({ password })`, and redirects to `/dashboard`.
4. **In-App Change Password (`/profile`):**
   - `ProfileView` renders `<ResetPasswordForm mode="profile" />`, sharing `updatePassword` while staying on `/profile` and rendering `"Password updated."` on success.

### 2.2 Complaint Submission (`/tickets/new` -> Auto-Numbering, Auto-Routing & SLA)
1. Accessible only to `student` and `staff` (`requireRole(["student", "staff"])`; administrators triage queues rather than opening tickets).
2. In `TicketForm`, selecting a category immediately runs `categories.find((item) => item.id === categoryId)` to preview `"Routed to: <Department>"`, and changing priority updates urgency guidance text.
3. Submitting sends `FormData` to `createTicket` (`app/(app)/tickets/actions.js`), validates `ticketSchema`, and inserts ONLY user-supplied fields (`title`, `description`, `category_id`, `location_id`, `location_detail`, `priority`, `created_by`).
4. PostgreSQL executes database triggers cleanly:
   - Generates unique sequential **`ticket_number`** (`GRV-YY-XXXX`, e.g., `GRV-26-0001`).
   - **`tickets_before_insert`** checks active category/location, sets `department_id = categories.default_department_id`, looks up matching `sla_policies.resolution_hours` (default `120` hours if none exists), snapshots `sla_hours` and `sla_policy_id`, computes `sla_due_at = created_at + sla_hours`, and enforces initial `status = 'open'` and `assigned_to = null`.
   - **`tickets_after_insert`** inserts the first `"created"` entry into `ticket_events`.
5. `createTicket` calls `revalidatePath("/tickets")` + `revalidatePath("/dashboard")` and redirects to `/tickets/[id]`.

### 2.3 Department Triage, Comments, Resolution, Confirmation & Reopen
1. Both `ticketActions()` (`lib/domain/ticket-status.js`) and PostgreSQL trigger `tickets_before_update` enforce the exact lifecycle state machine:
   - **Claim ticket:** Staff in the ticket's department claims an unassigned `open` ticket (`status -> 'assigned'`, sets `assigned_to` and `assigned_at`).
   - **Start work:** Department staff or Admin starts work (`open`/`assigned` -> `in_progress`).
   - **Mark resolved:** Staff or Admin writes a required `resolution_note` (`>= 10` characters) and resolves (`in_progress -> 'resolved'`, sets `resolved_at`).
   - **Confirm and close:** Only the original reporter (`created_by`) sees **Confirm and close** on a `resolved` ticket (`resolved -> 'closed'`, sets `closed_at`).
   - **Reopen ticket:** Original reporter, department staff, or Admin can reopen a `resolved` ticket (`resolved -> 'in_progress'`), automatically incrementing `reopen_count` and clearing `resolved_at`/`closed_at`.
   - **Admin Overrides (`TicketActionsPanel`):** Only Admins can reassign a ticket to another staff member in the team, transfer a ticket between departments (auto-clearing an incompatible assignee), or apply an administrative status fix (`adminStatusOptions`).
2. **Comments (`CommentForm` -> `addComment`):**
   - Anyone authorized to view the ticket can post public updates.
   - Staff and Admins also see an `"Internal note — hidden from students"` checkbox (`is_internal = true`). PostgreSQL RLS prevents students from reading or creating internal notes.
3. **Audit Timeline (`ActivityFeed`):**
   - `tickets_after_update` records immutable rows in `ticket_events` whenever status, assignee, department, priority, SLA deadline, or reopen count changes (denormalizing actor/assignee/department names so history stays readable even if accounts are renamed). `ActivityFeed` merges `events` and `comments` chronologically.

### 2.4 SLA Deadlines & Escalations (`/escalations`)
- `computeSla()` (`lib/domain/sla.js`) compares completion time (if resolved/closed) or current time against `sla_due_at`:
  - Completed: `"Met"` (`positive`) or `"Breached"` (`danger`).
  - Active: `"Overdue ..."` (`breached` / `danger`), `"due soon"` (within 4 hours or 25% of SLA window -> `warn`), or `"on track"` (`neutral`).
- `escalationLevel()` assigns **L1** (< 24h overdue), **L2** (24–72h overdue), and **L3** (72h+ overdue).
- Updating ticket priority recalculates `sla_due_at` from original `created_at` so teams cannot reset SLA clocks artificially.

### 2.5 Campus Network Health & Privacy (`/network` & `/network/report`)
- Signed-in users report Download (Mbps), Upload (Mbps), Latency (ms), Packet Loss (%), Building, Connection Type (`wifi`, `ethernet`, `mobile`), and Issue Type (`slow`, `intermittent`, `no_connection`, `high_latency`, `other`).
- PostgreSQL automatically computes stored generated column `quality_score` (`0–100`) using `network_quality_score()`: Download (`40` pts, capped at 100 Mbps), Upload (`20` pts, capped at 50 Mbps), Latency (`25` pts, best <= 20ms), Packet loss (`15` pts, best 0%).
- Students cannot query raw submissions submitted by other students; `/network` invokes `security definer` aggregate RPCs (`network_location_stats`, `network_overview`, `network_issue_stats`) and displays quality bands (`Good` >= 75, `Fair` >= 45, `Poor` < 45) only once a building reaches `MIN_NETWORK_SAMPLES` (`3`).

### 2.6 Administrator Provisioning, Routing & Policies (`/admin/*`)
- **Users (`/admin/users` & `/admin/users/[id]`):**
  - `createManagedUser` uses server-only `createAdminClient()` (`SUPABASE_SERVICE_ROLE_KEY`) to create pre-confirmed Staff/Admin auth accounts, then promotes role/department via `admin_update_user` SQL RPC (rolling back auth creation on RPC error).
  - `admin_update_user` prevents self-demotion, self-deactivation, and deactivating the last active admin, and automatically unassigns `assigned`/`in_progress` tickets whenever a staff member loses access or changes department.
  - `confirmManagedUserEmail` lets admins manually verify pending student signups.
- **Departments & Routing (`/admin/departments` & `/admin/departments/[id]`):** Manage department teams (`code`, `name`, `description`, `sort_order`, `is_active`) and category default departments (existing tickets keep history; changes affect new tickets).
- **SLA Policies (`/admin/sla`):** Configure resolution hours (`1–720`) per category × priority cell (`saveCategorySla`); historical tickets preserve their creation snapshot.

---

## Part 3: Complete Feature & Menu Inventory (Role by Role)

### Public Screens (Before Login)
- `/` (`app/page.js`): Redirects to `/setup`, `/login`, or `/dashboard`.
- `/login`: Email/password sign-in, email preservation on failure, unconfirmed email resend panel, forgot-password link, register link.
- `/register`: Student self-registration with password validation and optional college domain check.
- `/forgot-password`: Recovery email request form plus invalid/expired callback message notice.
- `/reset-password`: Password confirmation reset page for recovery sessions.
- `/auth/callback`: GET handler finishing email signup confirmation and password recovery verification.
- `/account-disabled` & `/setup`: Inactive account notice with sign-out button, and environment setup checklist.

### Authenticated Navbar Options (`AppShell`)
- **Dashboard (`/dashboard`):** Role-specific greeting, 5 KPI cards (Open, Assigned, In progress, Overdue, Resolved 30d), workload & SLA compliance summary cards, overdue attention queue, and 6 latest tickets.
- **My Tickets / Tickets (`/tickets`):**
  - Quick tabs: All Tickets, Open, In Progress, Resolved, Overdue.
  - Filter bar (`TicketFilters`): keyword search, Status, Category, Priority, SLA state, Department filter (Admin), Only mine checkbox (Staff), Clear link.
  - Global header shortcut: pressing `/` anywhere focuses `#global-command-search`; `Pagination` paginates `15` rows per page (`PAGE_SIZE`).
- **New Ticket (`/tickets/new`):** Student/Staff submission form with live department preview and priority guidance sidebar.
- **Ticket Detail (`/tickets/[id]`):** Full description, SLA badges, escalation alerts, reporter metadata, chronological `ActivityFeed`, `CommentForm`, and role-scoped `TicketActionsPanel`.
- **Escalations (`/escalations`, Staff & Admin):** L1/L2/L3 counts, longest delay KPI, overdue queue table sorted by delay, and tickets due within 4 hours (`due_soon`).
- **Analytics (`/analytics`, Staff & Admin):** 7d / 30d / 90d range selector, KPI strip, Recharts `TicketVolumeChart` & `CountBarChart`s (status + priority), and category/department SLA performance tables.
- **Network (`/network` & `/network/report`, All roles):** 7d / 30d / 90d campus summary stats, building quality table, Recharts speed comparison, reported issues, and latency/packet loss charts, recent reports, scoring breakdown, and speed-test form.
- **Profile (`/profile`, All roles):** Display name & roll number editor (`ProfileForm`), in-app password updater (`ResetPasswordForm mode="profile"`), and read-only account summary.

### Admin Menu & Sub-Bar (`/admin/*`, Admin Only)
- **Users (`/admin/users` & `/admin/users/[id]`):** Role summary stats, create Staff/Admin account form, accounts table with email & confirmation status badges, manual email confirmation button, and role/department/status editor.
- **Departments & Routing (`/admin/departments` & `/admin/departments/[id]`):** Team stats, add/edit department form, department staff roster, and category routing editor.
- **SLA Policies (`/admin/sla`):** Category × priority table updating 1–720 hour resolution targets.

---

## Part 4: Complete Inventory of Every React `.jsx` File (All 53 Files)

Out of **53 `.jsx` files** inside `apps/nextjs-app/react/`, **17** use `"use client"` for browser interactivity/hooks and **36** run as zero-client-JS Server React Components.

### 4.1 UI Primitives (`react/components/ui/` — 9 files)
1. `action-form.jsx` **[Client — `useActionState`, `useFormStatus`]**: `ActionForm` (manages Server Action state, hidden inputs, error/success messages) and `SubmitButton` (auto-disables and displays `pendingLabel` during submission).
2. `button.jsx` **[Server]**: `Button` (`variant`, `size`, `...props`) and `buttonClass()`.
3. `badge.jsx` **[Server]**: `Badge` (`tone`, `dot`, `children`).
4. `field.jsx` **[Server]**: `Input`, `Select`, `Textarea`, `controlClass`, and `Field` (`label`, `htmlFor`, `hint`, `error`, `required`).
5. `panel.jsx` **[Server]**: `Panel` (`title`, `description`, `action`, `flush`, `children`) and `DetailRow` (`<dt>`/`<dd>`).
6. `page-header.jsx` **[Server]**: `PageHeader` (`title`, `description`, `actions`, `meta`) and `StatStrip` (2–5 column KPI grid).
7. `table.jsx` **[Server]**: `Table`, `THead`, `TBody`, `TR`, `TH`, `TD`.
8. `pagination.jsx` **[Server]**: `Pagination` keeping active filter query parameters intact across page changes.
9. `empty-state.jsx` **[Server]**: `EmptyState` and `Alert` (`role="alert"` on errors, `role="status"` on info/success).

### 4.2 Shells, Navigation & Charts (`react/components/layout/` & `charts/` — 3 files)
1. `layout/app-shell.jsx` **[Client — `useState`, `useEffect`, `useRef`, `useSearchParams`, `usePathname`, `useRouter`]**: Persistent authenticated header, role-based links, live badges, Admin dropdown, `/` keyboard search, `Escape` / outside-click close, hover route pre-warming, mobile drawer, user avatar, sign-out form.
2. `layout/auth-shell.jsx` **[Server]**: Split-screen card shell for login/register/forgot/reset routes.
3. `charts/charts.jsx` **[Client — Recharts]**: `TicketVolumeChart`, `CountBarChart`, `SpeedComparisonChart`, and `LatencyLossChart` (code-split cleanly onto `/analytics` and `/network` only).

### 4.3 Feature Components (`react/components/` — 18 files)
- **Auth (`auth/`):**
  - `login-form.jsx` **[Client — `useActionState`]**: Sign-in form + inline confirmation-resend form + `"Forgot password?"` link.
  - `register-form.jsx` **[Client — `useActionState`]**: Student signup form with field preservation.
  - `forgot-password-form.jsx` **[Client — `useActionState`, `useSearchParams`, `Suspense`]**: Recovery email request form + `<UrlNotice />`.
  - `reset-password-form.jsx` **[Client — `useActionState`]**: Shared recovery & profile password updater (`mode="recovery" | "profile"`).
- **Tickets (`tickets/`):**
  - `ticket-form.jsx` **[Client — `useState`, `useActionState`]**: New complaint form with live routed-department preview and priority hints.
  - `comment-form.jsx` **[Client — `useActionState`]**: Ticket comment form with internal-note checkbox for staff/admins.
  - `ticket-actions.jsx` **[Server wrapping Client `ActionForm`s]**: Claim, Start work, Resolve, Confirm/Close, Reopen, Priority, Assignee, Department transfer, and Admin status override.
  - `ticket-filters.jsx` **[Server]**: Multi-filter GET `<form key={JSON.stringify(current)}>` with Clear button.
  - `ticket-table.jsx` **[Server]**: Ticket queue table with priority/status badges and SLA cell.
  - `activity-feed.jsx` **[Server]**: Chronological merged list of `ticket_events` and `ticket_comments`.
  - `badges.jsx` **[Server]**: `StatusBadge`, `PriorityBadge`, and `SlaCell`.
- **Network, Profile & Admin:**
  - `network/measurement-form.jsx` **[Client — `useActionState`]**: Speed/latency/loss submission form.
  - `profile/profile-form.jsx` **[Client — `useActionState`]**: Full name and roll number editor.
  - `admin/create-user-form.jsx` **[Client — `useState`, `useActionState`]**: Creates confirmed Staff/Admin accounts; conditionally shows Department when `role === "staff"`.
  - `admin/user-edit-form.jsx` **[Client — `useState`, `useActionState`]**: Edits role, department, and active flag with self-lock protection.
  - `admin/department-form.jsx` **[Client — `useActionState`]**: Add/update department form.
  - `admin/category-routing-form.jsx` **[Client — wraps `ActionForm`]**: Inline category default-department and active switcher.
  - `admin/sla-policy-form.jsx` **[Client — wraps `ActionForm`]**: Inline category priority SLA resolution-hour editor.

### 4.4 Page-Level React Views (`react/views/` — 23 files)
- `views/auth/`: `login-view.jsx`, `register-view.jsx`, `forgot-password-view.jsx`, `reset-password-view.jsx` **[Server]**
- `views/dashboard/dashboard-view.jsx` **[Server]**: Renders dashboard KPIs, workload cards, overdue queue, and recent tickets.
- `views/tickets/`: `tickets-view.jsx`, `new-ticket-view.jsx`, `ticket-detail-view.jsx` **[Server]**
- `views/escalations/escalations-view.jsx` **[Server]**: Overdue severity breakdown and approaching deadline table.
- `views/analytics/analytics-view.jsx` **[Server]**: Range controls, KPIs, Recharts charts, and SLA tables.
- `views/network/`: `network-view.jsx`, `network-report-view.jsx` **[Server]**
- `views/profile/profile-view.jsx` **[Server]**: Profile details, password updater, and account sidebar.
- `views/admin/`: `admin-users-view.jsx`, `admin-user-detail-view.jsx`, `admin-departments-view.jsx`, `admin-department-detail-view.jsx`, `admin-sla-view.jsx` **[Server]**
- `views/system/`: `account-disabled-view.jsx`, `setup-view.jsx`, `not-found-view.jsx`, `loading-view.jsx` **[Server]**, and `error-view.jsx` **[Client — `useEffect`]** (`GlobalErrorView` & `AppErrorView`).

---

## Part 5: Deep-Dive into All 10 React Syllabus Topics ("How Are We Doing X?")

### 5.1 Refreshing JavaScript
- **ES Modules & Arrow Functions:** Every component/helper uses ES `import`/`export` and arrow callbacks (`setMobileOpen((v) => !v)`).
- **Block Scoping (`const` / `let`):** Variables default to `const`, reserving `let` for dynamic query builders (`let query = supabase.from("tickets")...`) or pagination loops.
- **Destructuring, Rest & Spread:**
  - Props are destructured cleanly in signatures (`{ title, description, action, children, flush = false }`).
  - Form/button primitives (`Button`, `Input`, `Select`, `Textarea`) gather arbitrary native HTML attributes via rest (`...props`) and pass them with spread (`<input className={cn(controlClass, className)} {...props} />`).
  - Array spread conditionally builds nav items in `AppShell` (`...(profile.role !== "student" ? [...] : [])`) and merges ticket history + comments in `ActivityFeed`:
    ```js
    const items = [
      ...events.map((event) => ({ kind: "event", at: event.created_at, event })),
      ...comments.map((comment) => ({ kind: "comment", at: comment.created_at, comment })),
    ].sort((a, b) => a.at.localeCompare(b.at));
    ```
- **Array Methods & Immutability:** `.map()` renders rows, options, and chart series; `.filter()` hides inactive items (`TicketForm`, `CreateUserForm`) and computes filtered counts; `.find()` locates `selectedCategory` (`TicketForm`) and `department` (`AdminDepartmentDetailPage`); `.reduce()` sums active department staff and resolution samples; sorting clones props first (`[...reportingLocations].sort(...)`) instead of mutating props in place.

### 5.2 React Fundamentals & Tooling
- **SPA vs. MPA vs. Hybrid App Router:** First visit streams server-rendered HTML immediately; clicking `<Link>` performs soft client-side SPA navigation without reloading the page. Setting `prefetch={false}` on links + `onMouseEnter`/`onFocus` `warmRoute` (`router.prefetch`) in `AppShell` preloads next routes on intent without flooding slower connections on initial paint.
- **Declarative UI & JSX:** Screens declare markup from data/state (`profile.role`, `ticket.status`, `sla.state`, `state?.error`) instead of manual DOM manipulation.
- **Virtual DOM & Reconciliation:** Every `.map()` list supplies a unique stable `key` (`ticket.id`, `category.id`, `` `event-${event.id}` ``) so React updates only modified rows.
- **Tooling:** **React 19.3**, **Next.js 16.4**, **JavaScript + JSX (`.js`/`.jsx`)**, `jsconfig.json`, **Tailwind CSS 4**, and **ESLint 9** (`eslint-config-next/core-web-vitals`).

### 5.3 Component Design
- **Pure Functional Components:** Zero class components anywhere.
- **Props-Driven Abstractions:** `Button` uses `variant` & `size`; `Badge` uses `tone` & `dot`; `StatusBadge` and `PriorityBadge` compose `Badge` cleanly from `STATUS_TONES`/`PRIORITY_TONES`.
- **Composition via `children` & Slot Props:** `Panel`, `PageHeader`, `AuthShell`, and `Field` wrap arbitrary content via `children` plus explicit props (`action`, `actions`, `meta`, `footer`, `error`, `hint`).
- **Separation of Concerns:** Pure UI in `react/components/ui/`, domain logic in `lib/domain/`, page layout in `react/views/`, and server data loading/protection in `app/`.

### 5.4 Styling & Accessibility in React
- **Tailwind CSS 4 & `@theme` Tokens (`app/globals.css`):** Semantic CSS custom properties (`--color-canvas`, `--color-surface`, `--color-ink`, `--color-accent`, `--color-positive`, `--color-warn`, `--color-danger`, `--font-sans: "Poppins"`) keep visual styling consistent across all 23 views.
- **Class Merging (`cn()`):** `lib/utils.js` uses `clsx` + `tailwind-merge` so caller overrides cleanly win over base component utilities.
- **Responsive Breakpoints:** `sm:`, `md:`, `lg:`, `xl:` adapt grids and menus automatically (`md:hidden` mobile drawer vs. desktop top nav; `grid-cols-2 sm:grid-cols-3 lg:grid-cols-5` stat strip; `hidden lg:flex` auth sidebar).
- **Semantic HTML & Accessibility:** Structural tags (`<header>`, `<nav aria-label="...">`, `<main>`, `<aside>`, `<table>`, `<dl>/<dt>/<dd>`), paired `<label htmlFor>`, `sr-only` labels for icon inputs, `aria-current="page"`, `aria-expanded`, `aria-busy="true"`, `role="alert"` / `role="status"` on `Alert`, and keyboard shortcuts (`/` + `Escape`).

### 5.5 States, Events & Derived State
- **Minimal Local State (`useState`) & Batching:** Used only for UI toggles (`mobileOpen`, `adminMenuOpen` in `AppShell`) and live form choices (`categoryId`, `priority` in `TicketForm`; `role` in `CreateUserForm`/`UserEditForm`). Functional updates `(v) => !v` prevent stale toggles, and React 19 batches updates in a single render pass (pressing `Escape` closes both `adminMenuOpen` and `mobileOpen` together).
- **Derived State (Best Practice):** Computed values never duplicate state in `useState`:
  - `TicketForm`: `selectedCategory` computed directly via `categories.find((item) => item.id === categoryId)`.
  - `DashboardView`: `activeCount = stats.open + stats.assigned + stats.inProgress`.
  - `EscalationsView`: `L1`, `L2`, `L3` counts derived from `rows.filter(...)`.
  - `AppShell`: `isAdminRoute = pathname.startsWith("/admin")`.

### 5.6 Hooks & Side Effects
- **`useState`:** UI toggles and dynamic select hints (`app-shell.jsx`, `ticket-form.jsx`, `create-user-form.jsx`, `user-edit-form.jsx`).
- **`useEffect` & Cleanup:** `AppShell` registers `keydown` and `mousedown` listeners on `window` (`[]` deps) and returns a cleanup function calling `removeEventListener` so listeners never leak. `GlobalErrorView` logs boundary errors on `[error]`.
- **`useRef`:** `searchRef` focuses `#global-command-search` on `/` and reads `.value` on submit without per-keystroke re-renders; `adminMenuRef` checks `.contains(event.target)` for outside clicks.
- **React 19 `useActionState` & `useFormStatus`:** Drives form error/success states and disables submit buttons (`pendingLabel`) during async Server Actions.
- **`React.cache()`:** Deduplicates per-request DB reads across layouts, metadata, and pages.
- **Rules of Hooks & No Anti-Patterns:** All hooks run unconditionally at the top level of Client Components; shared form behavior lives in `<ActionForm>` + `<SubmitButton>`; `useEffect` fetch waterfalls and unnecessary `useCallback`/`useMemo` wrappers are avoided because heavy filtering/aggregations execute on PostgreSQL and Server Components.

### 5.7 Form Handling
- **Controlled Inputs (`value` + `onChange`):** Used strictly for live UI changes before submit (`TicketForm` category routing & priority hints; `CreateUserForm` / `UserEditForm` role-dependent Department field).
- **Uncontrolled Inputs (`defaultValue` + `FormData`):** Used in login, register, password reset, profile, comment, speed-test, and ticket-filter forms so typing stays fast with zero extra component re-renders.
- **Resetting/Syncing Uncontrolled Inputs with `key`:**
  - `TicketFilters`: `<form key={JSON.stringify(current)} method="get">` resets immediately when URL parameters change or Clear is clicked.
  - `TicketActionsPanel`: ``key={`priority-${ticket.priority}`}``, ``key={`assignee-${ticket.assigned_to ?? "none"}`}``, ``key={`department-${ticket.department_id ?? "none"}`}`` re-sync selects when server state updates.
  - `CommentForm` & `ResetPasswordForm`: `key` tied to `state?.success` clears inputs right after successful submit.
  - `LoginForm`, `ForgotPasswordForm`, `CreateUserForm`: `key` tied to preserved values restores typed email/name after validation errors.

### 5.8 Validation (Zod + Database Constraints)
- **Schema Validation (`lib/validation/schemas.js`):** All inputs parse through Zod schemas (`loginSchema`, `registerSchema`, `forgotPasswordSchema`, `resetPasswordSchema` with `.refine()` password-match check, `ticketSchema`, `commentSchema`, `resolutionSchema`, `profileSchema`, `measurementSchema`, `adminUserSchema`, `adminUserUpdateSchema`, `departmentSchema`, `categorySchema`, SLA `1–720` range) plus `z.preprocess` (`optionalUuid`) converting `""` to `null`.
- **Field Errors (`lib/validation/form.js`):** `fieldErrors(parsed.error)` converts Zod issues into `{ fieldName: message }`, rendered under each `<Field />`, reinforced by HTML constraints (`required`, `minLength`, `maxLength`, `min`, `max`, `step`) and PostgreSQL `CHECK` constraints.

### 5.9 Client-Server Communication & UI States
- **Communication:** Server routes (`app/`) read PostgreSQL via `@supabase/ssr`; forms call `"use server"` actions via `useActionState`.
- **Loading, Error & Empty States:** Skeletons (`app/(app)/loading.js` -> `LoadingView`) + `SubmitButton` `pendingLabel`; error boundaries (`error.js` -> `error-view.jsx` with `reset()`), `<Alert role="alert">`, and `describeDbError()` error banners; shared `<EmptyState />`.
- **Caching & Freshness:** `React.cache()` within one request, `staleTimes` (`dynamic: 15`, `static: 180`) on client router navigation, and `revalidatePath()` invalidation after every write.

### 5.10 Client-Side Routing & Navigation
- **Route Groups & Layouts:** `(auth)` and `(app)` share layouts without adding extra URL segments.
- **Dynamic Routes & Query Params:** `[id]` segments (`tickets/[id]`, `admin/users/[id]`, `admin/departments/[id]`) read `await params` and compute `generateMetadata`. Filters and day ranges use URL query parameters (`await searchParams` on server, `useSearchParams()` inside `<Suspense>` on client).
- **Protected Routes:** `proxy.js` (`updateSession`) fast-paths public unauthenticated hits, verifies `sb-*` sessions locally with `getClaims()`, redirects guests to `/login?next=...` (sanitized by `safeNext()`), server guards enforce roles (`requireUser`, `requireRole`, `requireStaffOrAdmin`, `requireAdmin`), and PostgreSQL RLS enforces data visibility.
- **Automatic Code Splitting:** Route chunks ensure `recharts` (`react/components/charts/charts.jsx`) loads only on `/analytics` and `/network`.

---

## Part 6: Database Schema, Security & Performance Architecture (`supabase/`)

### 6.1 Core PostgreSQL Tables (`20260101000000_schema.sql`)
1. `departments`: Operational teams (`code`, `name`, `description`, `is_active`, `sort_order`).
2. `profiles`: Linked 1:1 to `auth.users(id)` (`full_name`, `role` `student|staff|admin`, `department_id`, `roll_number`, `is_active`, constraint `staff_requires_department`).
3. `categories`: Issue types (`slug`, `name`, `default_department_id`, `is_active`).
4. `locations`: Campus buildings (`name`, `building_code`, `is_active`).
5. `sla_policies`: Resolution targets (`category_id`, `priority`, `resolution_hours` `1–720`).
6. `tickets`: `GRV-YY-XXXX` number sequence, immutable creator/number/timestamp triggers, `reopen_count`, SLA policy snapshot, constraints (`resolved_requires_timestamp`, `closed_requires_timestamp`, `assigned_requires_owner`).
7. `ticket_comments`: Public replies and `is_internal` staff/admin notes.
8. `ticket_events`: Append-only audit trail written only by triggers.
9. `network_measurements`: Bandwidth/latency/packet loss metrics plus generated column `quality_score`.

### 6.2 Security Model (`20260101000100_rls.sql`)
- Row-Level Security enabled on all 9 tables using non-recursive `SECURITY DEFINER` helpers (`is_active_user()`, `is_admin()`, `is_staff_member()`, `current_department_id()`, `can_view_ticket()`).
- Column-level SQL `GRANT` restricts profile self-updates strictly to `full_name` and `roll_number`. Clients have no `INSERT` grant on `ticket_events` and no `DELETE` grants on any table.
- Privileged user provisioning uses `createAdminClient()` (`SUPABASE_SERVICE_ROLE_KEY`), which throws immediately if accidentally imported in browser code (`typeof window !== "undefined"`).

### 6.3 Performance Optimizations
- Cookie fast-path in `lib/supabase/proxy.js` skips Supabase client creation on unauthenticated hits without `sb-*` cookies.
- `getClaims()` checks JWT signatures locally instead of remote auth user calls per navigation.
- Independent DB reads execute concurrently via `Promise.all(...)` and deduplicate via `React.cache()`.
- `prefetch={false}` + hover pre-warming (`warmRoute`) + `staleTimes` avoid prefetch storms on slower Indian/mobile networks while keeping transitions responsive.
- Composite PostgreSQL B-tree indexes optimize status, SLA deadline, department, creator, and network location queries.

---

## Part 7: Comprehensive 20-Question Viva Q&A Bank

**Q1. Where is `App.jsx` and `main.jsx` in this React project?**  
`main.jsx` + `index.html` are handled by Next.js via `app/layout.js` (`RootLayout`). Persistent layout framing (`App.jsx` UI wrapper) lives in `app/(app)/layout.js` + `react/components/layout/app-shell.jsx` (`AppShell`) and `react/components/layout/auth-shell.jsx` (`AuthShell`), while route switching uses file-system pages under `app/`.

**Q2. Why are `useEffect(() => fetch())`, `axios`, and `@tanstack/react-query` (`useQuery`) not used here?**  
In client-only SPAs, `useEffect` + `useQuery` fetch APIs after the browser mounts blank UI. Here, Next.js `app/**/page.js` Server Components fetch from Supabase directly on the server before streaming HTML, `React.cache()` deduplicates server reads, and Server Actions (`useActionState`) + `revalidatePath()` handle writes without client fetch boilerplate.

**Q3. How are React and Next.js cleanly separated in the repo?**  
All **53 `.jsx` files** live under `apps/nextjs-app/react/` (`react/views/*.jsx` for full page views and `react/components/*.jsx` for reusable components). All Next.js routing, auth guards, DB queries, and Server Actions live in `apps/nextjs-app/app/*.js` and `lib/*.js`.

**Q4. Did you use TypeScript or JavaScript?**  
100% plain JavaScript (`.js` + `.jsx`) with `jsconfig.json`, `next.config.mjs`, `eslint.config.mjs`, and **Zod** schema validation.

**Q5. What is the difference between Server Components and `"use client"` components here?**  
Server Components (36 `.jsx` files + Next.js pages) execute only on the server and ship zero extra JS bundle to the browser. Client Components (17 `.jsx` files marked `"use client"`) run in the browser solely where React hooks, events, or Recharts browser sizing are required.

**Q6. How do you prevent a student from inspecting network requests to become Admin or edit someone else's ticket?**  
PostgreSQL column grants restrict profile edits to `full_name` and `roll_number`; RLS isolates rows per creator/department/role; trigger `tickets_before_update` enforces allowed status transitions directly inside PostgreSQL.

**Q7. How are you handling forms — controlled vs. uncontrolled?**  
Controlled (`value` + `onChange`) where immediate pre-submit feedback is needed (`TicketForm` category/priority hints, `CreateUserForm` role toggle); uncontrolled (`defaultValue` + `FormData`) everywhere else so typing causes zero unnecessary re-renders.

**Q8. How do you sync or reset uncontrolled inputs cleanly?**  
By changing React's `key` prop (`key={JSON.stringify(current)}` on `TicketFilters`, ``key={`priority-${ticket.priority}`}`` on `TicketActionsPanel`, `key` tied to `state?.success` on `CommentForm`/`ResetPasswordForm`, `key` tied to preserved values on `LoginForm`).

**Q9. How do you validate forms?**  
Every form submits to a **Zod** schema in `lib/validation/schemas.js` (including `.refine()` confirm-password matching in `resetPasswordSchema`). `fieldErrors()` turns issues into `{ field: message }` shown under `<Field />`, reinforced by database `CHECK` constraints.

**Q10. How do you handle Loading, Error, and Empty states?**  
Loading uses `app/(app)/loading.js` (`<LoadingView />`) and `useFormStatus()` pending labels in `SubmitButton`. Errors use error boundaries (`app/error.js`, `app/(app)/error.js` with `reset()`), `<Alert role="alert">`, and inline field errors. Empty views share `<EmptyState />`.

**Q11. What is Derived State and where did you use it?**  
Computing values during render instead of storing duplicate `useState` copies—for example `selectedCategory` via `.find()` in `TicketForm`, `activeCount` in `DashboardView`, `L1`/`L2`/`L3` counts in `EscalationsView`, and `isAdminRoute` in `AppShell`.

**Q12. Why use `useRef` instead of `useState` in `AppShell`?**  
`searchRef` focuses `#global-command-search` on `/` and reads `.value` on submit without re-rendering on every keystroke; `adminMenuRef` checks `.contains(event.target)` to close the Admin dropdown on outside clicks.

**Q13. How does `useEffect` cleanup work in your code?**  
`AppShell` registers `keydown` and `mousedown` listeners on `window` and returns a cleanup callback calling `window.removeEventListener(...)`, preventing memory leaks when components unmount.

**Q14. How does Forgot Password & Profile Change Password work?**  
`/forgot-password` calls `requestPasswordReset` -> Supabase sends `/auth/callback?next=/reset-password` -> `app/auth/callback/route.js` exchanges PKCE `code` or verifies `token_hash` -> `/reset-password` renders `ResetPasswordForm` (`mode="recovery"`) -> updates password via `supabase.auth.updateUser()`. `/profile` reuses `<ResetPasswordForm mode="profile" />`.

**Q15. How do you reuse UI components and styling cleanly?**  
Shared primitives in `react/components/ui/` (`Panel`, `Button`, `Badge`, `Field`, `Table`, `ActionForm`, `EmptyState`, `Pagination`) use props, `children`, rest/spread attributes (`...props`), Tailwind CSS 4 semantic theme tokens in `app/globals.css`, and `cn()` (`clsx` + `tailwind-merge`).

**Q16. How did you implement accessibility (a11y)?**  
Semantic landmarks (`<header>`, `<nav>`, `<main>`, `<aside>`, `<table>`, `<dl>`), `<label htmlFor>`, `sr-only` labels, `aria-current="page"`, `aria-expanded`, `aria-busy="true"`, `role="alert"` / `role="status"`, and `/` + `Escape` keyboard shortcuts.

**Q17. How do Recharts analytics avoid slowing down login and ticket pages?**  
Next.js route-based code splitting bundles `react/components/charts/charts.jsx` (`recharts`) exclusively for `/analytics` and `/network`.

**Q18. How are SLA deadlines calculated and protected?**  
`tickets_before_insert` copies `resolution_hours` from `sla_policies` and sets `sla_due_at`. Priority changes recalculate from original `created_at` so deadlines cannot be reset.

**Q19. How is Campus Network Health scored without leaking individual user activity?**  
PostgreSQL calculates `quality_score` (`0–100`) as a generated column from speed, latency, and packet loss. Students see only their own rows plus anonymized building averages via `security definer` SQL RPCs (`>= 3` samples required for `Good`/`Fair`/`Poor`).

**Q20. Why don't we use `useContext` here?**  
`app/(app)/layout.js` fetches the user session via cached `requireUser()` and passes profile/counts straight down to `AppShell`, while `page.js` Server Components fetch page data independently—avoiding unnecessary client context providers and re-render cascades.
