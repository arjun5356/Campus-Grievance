# Campus Operations — Complete Project Master Guide & React Viva Reference

Live Deployment: https://campus-grievance.vercel.app/
Main Application Codebase: `apps/nextjs-app`
Database & Security Migrations: `supabase/`

Campus Operations is a full-stack campus grievance management, department ticketing, SLA monitoring, and network quality reporting portal built with React 19, Next.js 16 (App Router), TypeScript, Tailwind CSS 4, Zod, Recharts, and Supabase PostgreSQL. Students submit campus facility or academic complaints, department staff triage and resolve those complaints against priority-based SLA deadlines, and administrators manage user accounts, department routing, SLA policies, and campus analytics.

---

## Part 1: Architecture & "Where Is `App.jsx`?"

If you are coming from a standard Vite React project, the most important thing to explain clearly in a viva is how **Next.js App Router** replaces traditional entry files like `index.html`, `main.jsx`, `App.jsx`, and `react-router-dom`.

### 1.1 Vite React vs. This Project (`apps/nextjs-app`)

1. **Where is `index.html` and `main.jsx` (`ReactDOM.createRoot`)?**
   In Vite, `index.html` defines the `<html>` and `<div id="root">`, and `main.jsx` calls `createRoot(...)` to mount React.
   In this project, **`app/layout.tsx` (`RootLayout`)** replaces both. Next.js automatically mounts React on the server and hydrates it in the browser, while `RootLayout` renders the `<html>` and `<body>` tags, loads global styles (`app/globals.css`) and self-hosted fonts (`@fontsource/poppins`), and configures shared page titles (`%s · Campus Operations`).

2. **Where is `App.jsx`?**
   In a classic Vite SPA, `App.jsx` usually does two jobs: it holds the persistent layout (Navbar, Sidebar, User info) AND it defines `<Routes>` to switch between screens.
   In this project, those two responsibilities are split cleanly into nested layout files:
   - **Authenticated App Frame (`App.jsx` for signed-in users):** **`app/(app)/layout.tsx`** wraps every private screen inside the **`AppShell`** component (`components/layout/app-shell.tsx`), which renders the sticky top navigation bar, role-based links, live ticket count badges, global search bar, mobile navigation drawer, profile pill, and sign-out button.
   - **Public Auth Frame (`App.jsx` for guests):** Pages under `app/(auth)/` wrap their forms inside **`AuthShell`** (`components/layout/auth-shell.tsx`), which renders the two-column sign-in/register/password-reset frame.
   - **Root Entry Screen (`/`):** **`app/page.tsx`** replaces the default landing route: it checks the user's session via `getSession()` and automatically redirects to `/setup`, `/login`, or `/dashboard`.

3. **Where is React Router (`BrowserRouter`, `<Routes>`, `<Route>`)?**
   Next.js uses **file-system routing** inside `apps/nextjs-app/app/`. Every folder containing a `page.tsx` file automatically becomes a URL route. Dynamic URL segments use bracket folders like `tickets/[id]/page.tsx`, route protection happens in `proxy.ts` (`lib/supabase/proxy.ts`), and client navigation uses Next.js `<Link>` and `useRouter()`.

4. **Server Components vs. `"use client"` Components**
   By default, every file inside `app/` and `components/` is a **React Server Component**. Server Components run only on the server, talk securely to Supabase, and send rendered HTML to the browser without shipping extra JavaScript. Only components that need browser interactivity (`useState`, `useEffect`, `useRef`, `useActionState`, `onClick`, `onChange`, or Recharts browser SVG sizing) include `"use client"` on line 1.

### 1.2 Complete Folder Structure of `apps/nextjs-app`

- **`app/` — Routing, Screens, Layouts & Server Actions**
  - `layout.tsx`, `globals.css`, `page.tsx`, `error.tsx`, `not-found.tsx`, `icon.svg`: Global HTML wrapper, Tailwind CSS 4 theme tokens, root redirect, global crash fallback, 404 screen.
  - `auth/callback/route.ts`: Route handler (`GET`) that finishes Supabase email signup confirmations and password reset links (`code` PKCE exchange or `token_hash` OTP verification).
  - `account-disabled/page.tsx` & `setup/page.tsx`: Screens for deactivated accounts or unconfigured environment variables.
  - `(auth)/`: Route group for guest auth flows (`login/page.tsx`, `register/page.tsx`, `forgot-password/page.tsx`, `reset-password/page.tsx`) plus `actions.ts` (`signIn`, `signUp`, `resendConfirmation`, `requestPasswordReset`, `updatePassword`, `signOut`).
  - `(app)/`: Route group for signed-in portal pages wrapped by `(app)/layout.tsx`, `(app)/loading.tsx`, and `(app)/error.tsx`:
    - `dashboard/page.tsx`
    - `tickets/page.tsx`, `tickets/new/page.tsx`, `tickets/[id]/page.tsx`, `tickets/actions.ts`
    - `escalations/page.tsx`
    - `analytics/page.tsx`
    - `network/page.tsx`, `network/report/page.tsx`, `network/actions.ts`
    - `profile/page.tsx`, `profile/actions.ts`
    - `admin/users/page.tsx`, `admin/users/[id]/page.tsx`, `admin/users/actions.ts`
    - `admin/departments/page.tsx`, `admin/departments/[id]/page.tsx`, `admin/departments/actions.ts`
    - `admin/sla/page.tsx`, `admin/sla/actions.ts`

- **`components/` — Reusable & Feature React Components**
  - `components/ui/`: Pure UI design system primitives (`button.tsx`, `badge.tsx`, `panel.tsx`, `page-header.tsx`, `field.tsx`, `table.tsx`, `pagination.tsx`, `empty-state.tsx`, `action-form.tsx`).
  - `components/layout/`: Navigation & page frames (`app-shell.tsx`, `auth-shell.tsx`).
  - `components/auth/`: Auth forms (`login-form.tsx`, `register-form.tsx`, `forgot-password-form.tsx`, `reset-password-form.tsx`).
  - `components/tickets/`: Ticket UI (`ticket-table.tsx`, `ticket-filters.tsx`, `ticket-form.tsx`, `ticket-actions.tsx`, `activity-feed.tsx`, `comment-form.tsx`, `badges.tsx`).
  - `components/charts/charts.tsx`: Client-side Recharts wrappers (`TicketVolumeChart`, `CountBarChart`, `SpeedComparisonChart`, `LatencyLossChart`).
  - `components/network/measurement-form.tsx`: Network speed-test submission form.
  - `components/profile/profile-form.tsx`: User profile editor.
  - `components/admin/`: Admin forms (`create-user-form.tsx`, `user-edit-form.tsx`, `department-form.tsx`, `category-routing-form.tsx`, `sla-policy-form.tsx`).

- **`lib/` — Shared Logic, Validation, Auth, Queries & Database Clients**
  - `lib/auth/session.ts`: Cached `getSession()` plus server route guards (`requireUser`, `requireRole`, `requireAdmin`, `requireStaffOrAdmin`, `safeNext`).
  - `lib/supabase/`: Three separate clients (`server.ts` user-scoped cookie SSR client cached per request via `React.cache()`, `proxy.ts` edge/request session gatekeeper, `admin.ts` server-only service-role client, and `client.ts` browser client utility).
  - `lib/validation/`: Zod schemas (`schemas.ts`) and form parsing helpers (`form.ts`: `fieldErrors`, `formString`, `formBoolean`, `formNumber`).
  - `lib/domain/`: Pure business logic independent of React/DB (`ticket-status.ts`, `sla.ts`, `network.ts`).
  - `lib/queries/`: Read-only server database query modules (`tickets.ts`, `analytics.ts`, `network.ts`, `admin.ts`).
  - `lib/server/errors.ts`: PostgreSQL error translator (`describeDbError`).
  - `lib/constants.ts`, `lib/format.ts`, `lib/types.ts`, `lib/utils.ts`: Shared labels, enums, `PAGE_SIZE = 15`, date/number formatters, TypeScript interfaces, and Tailwind `cn()` helper.

- **`proxy.ts` & `next.config.ts`**
  - `proxy.ts`: Runs on page requests to call `updateSession(request)`, checking cookies and protecting private routes before pages render.
  - `next.config.ts`: Sets security headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`), disables `poweredByHeader`, and configures client router `staleTimes` (`dynamic: 15`, `static: 180`).

- **`supabase/` — PostgreSQL Schema, RLS & Seed Data**
  - `migrations/20260101000000_schema.sql`: Tables, enums, indexes, generated column `quality_score`, and enforcement triggers.
  - `migrations/20260101000100_rls.sql`: Security helper functions, column-level `GRANT` restrictions, and Row-Level Security policies.
  - `migrations/20260101000200_functions.sql`: `admin_update_user` RPC and network analytics aggregation RPCs.
  - `migrations/20260101000300_service_role_grants.sql`: Service-role grants for admin provisioning.
  - `seed.sql`: Pre-seeded departments (7), categories (8), campus buildings/locations (10), and SLA matrix (32 policies).

---

## Part 2: End-to-End Workflows (From Click to Database)

### 2.1 Authentication, Signup, Recovery & Password Changes
1. **Student Registration (`/register` -> `signUp`):**
   - Form fields (`full_name`, `email`, `password`) validate against `registerSchema`.
   - If `ALLOWED_EMAIL_DOMAIN` is configured in environment variables, `signUp` checks that the email domain matches before calling Supabase Auth.
   - When Supabase inserts a row in `auth.users`, the PostgreSQL trigger **`on_auth_user_created`** (`handle_new_user()`) automatically inserts a row into `public.profiles` with `role = 'student'`. Users can never inject `staff` or `admin` role in signup metadata.
   - If email confirmation is required, the student sees a success message; clicking the email link hits `/auth/callback`, verifies the code/OTP, and sets the session cookie.
2. **Sign In (`/login` -> `signIn`):**
   - Normalizes email to lowercase and verifies credentials with `supabase.auth.signInWithPassword()`.
   - Distinguishes friendly errors for `email_not_confirmed` (revealing an inline **Resend link** button backed by `resendConfirmation`), rate limits (`429`), banned accounts, or wrong passwords—while preserving the typed email so the user does not have to retype it.
   - Queries `public.profiles.is_active`; if inactive, immediately signs out and blocks entry.
3. **Forgot Password & Recovery (`/forgot-password` -> `/auth/callback` -> `/reset-password`):**
   - `requestPasswordReset` validates email (`forgotPasswordSchema`) and calls `supabase.auth.resetPasswordForEmail(email, { redirectTo: '${origin}/auth/callback?next=/reset-password' })`, always returning a neutral message so attackers cannot enumerate registered emails.
   - Clicking the email link hits `/auth/callback/route.ts`, which supports both PKCE (`?code=...`) via `exchangeCodeForSession` and Email OTP (`?token_hash=...&type=recovery`) via `verifyOtp`. If expired/invalid, it redirects back to `/forgot-password?message=...`, where `UrlNotice` displays the alert.
   - `/reset-password` checks `getSession()`. Note that `lib/supabase/proxy.ts` intentionally lets authenticated recovery sessions visit `/reset-password` (while redirecting signed-in users away from `/login`, `/register`, and `/forgot-password`).
   - Submitting `ResetPasswordForm` invokes `updatePassword`, validates `resetPasswordSchema` (8+ characters + matching confirmation), checks `is_active`, updates the password via `supabase.auth.updateUser()`, and redirects to `/dashboard`.
4. **In-App Change Password (`/profile`):**
   - Reuses the exact same `<ResetPasswordForm mode="profile" />` component and `updatePassword` action, staying on `/profile` and showing an inline `"Password updated."` confirmation alert.

### 2.2 Submitting a Complaint (`/tickets/new` -> Database Triggers)
1. Only `student` and `staff` accounts can create complaints (`requireRole(["student", "staff"])`; administrators triage tickets rather than submitting them).
2. In `TicketForm`, selecting a category immediately previews the receiving department using client-side `.find()`, and selecting priority displays an urgency explanation hint.
3. On submit, `createTicket` validates fields via `ticketSchema` and inserts only user-supplied columns (`title`, `description`, `category_id`, `location_id`, `location_detail`, `priority`, `created_by`) into `public.tickets`.
4. PostgreSQL automatically finishes the record inside triggers before and after insert:
   - **`ticket_number`** sequence generates a unique human-readable ID (`GRV-YY-XXXX`, e.g., `GRV-26-0001`).
   - **`tickets_before_insert`** verifies active category/location, assigns `department_id` from `categories.default_department_id`, looks up the matching `sla_policies` row (defaulting to 120 hours if none exists), snapshots `sla_hours`, sets `sla_due_at = created_at + sla_hours`, and forces `status = 'open'` and `assigned_to = null`.
   - **`tickets_after_insert`** writes the first `"created"` entry into `ticket_events`.
5. `createTicket` calls `revalidatePath("/tickets")` and `revalidatePath("/dashboard")` and redirects straight to `/tickets/[id]`.

### 2.3 Triage, Comments, Resolution & Reopen Lifecycle
1. **Ticket Permissions (`ticketActions` + `tickets_before_update`):**
   Both the UI (`lib/domain/ticket-status.ts`) and the PostgreSQL trigger (`tickets_before_update`) enforce the same state machine:
   - **Claim ticket:** Staff in the same department can claim an unassigned `open` ticket (moves to `assigned`, sets `assigned_to = user.id`).
   - **Start work:** Department staff or Admin moves `open`/`assigned` -> `in_progress`.
   - **Mark resolved:** Department staff or Admin resolves an `in_progress` ticket with a mandatory resolution note (minimum 10 characters; sets `resolved_at`).
   - **Confirm and close / Reopen ticket:** Only the original `created_by` reporter sees **Confirm and close** on a `resolved` ticket (`closed` + `closed_at`). The reporter, department staff, or Admin can reopen a `resolved` ticket back to `in_progress`, which automatically increments `reopen_count` and clears `resolved_at`/`closed_at`.
   - **Comments (`addComment`):** Anyone who can view the ticket can post public updates. Staff and Admins also see an **Internal note — hidden from students** checkbox; RLS blocks students from inserting or reading rows where `is_internal = true`.
   - **Audit Feed (`ActivityFeed`):** Whenever status, assignee, department, priority, SLA deadline, or reopen count changes, `tickets_after_update` inserts an append-only row into `ticket_events`. `ActivityFeed` merges `events` and `comments` chronologically.

### 2.4 SLA Deadlines & Escalation Monitoring
- `computeSla()` (`lib/domain/sla.ts`) compares `now` (or `resolved_at`/`closed_at` if already completed) against `sla_due_at`:
  - Active tickets: `breached` (past deadline), `due_soon` (within 4 hours or 25% of SLA window, whichever is smaller), or `on_track`.
  - Completed tickets: `met` or `breached_resolved`.
- `escalationLevel()` categorizes overdue active tickets into **L1** (under 24h overdue), **L2** (24–72h overdue), and **L3** (72h+ overdue).
- Changing priority recalculates `sla_due_at` from the ticket's original `created_at` (not from current time), preventing staff/admins from resetting deadlines artificially.

### 2.5 Campus Network Health Workflow
- Users submit Download (Mbps), Upload (Mbps), Latency (ms), Packet Loss (%), Building, Connection Type (`wifi`, `ethernet`, `mobile`), and Issue Type via `/network/report` (`measurementSchema` -> `submitMeasurement`).
- PostgreSQL calculates `quality_score` (0–100) as a stored generated column using `network_quality_score()`:
  - Download up to 40 pts (`min(down/100, 1) * 40`)
  - Upload up to 20 pts (`min(up/50, 1) * 20`)
  - Latency up to 25 pts (`clamp((200 - ms)/180, 0, 1) * 25`)
  - Packet loss up to 15 pts (`clamp((10 - pct)/10, 0, 1) * 15`)
- For privacy, raw submissions of other students are hidden from students by RLS; instead, `/network` calls `security definer` aggregate RPCs (`network_location_stats`, `network_overview`, `network_issue_stats`) to display campus building averages (`Good` >= 75, `Fair` >= 45, `Poor` < 45, or `Insufficient data` when fewer than 3 samples exist).

### 2.6 Administrator Provisioning & Routing
- **Creating Staff/Admin Accounts (`/admin/users` -> `createManagedUser`):** Uses the server-only `createAdminClient()` (`SUPABASE_SERVICE_ROLE_KEY`) to create a pre-confirmed Auth user, then runs the `admin_update_user` SQL function to promote them to `staff` or `admin` with a department. If `admin_update_user` fails, it rolls back the auth user.
- **Role / Department / Deactivation Safety:** In `admin_update_user`, administrators cannot demote or deactivate themselves, cannot deactivate the last active admin, and if a staff member changes department, moves to another role, or is deactivated, any `assigned` or `in_progress` tickets they held are automatically unassigned back to the queue so work is never stranded.
- **Manual Email Confirmation (`confirmManagedUserEmail`):** Admins can spot unconfirmed student accounts and manually verify their email with one click if college email delivery is delayed.

---

## Part 3: Feature & Menu Option Inventory (Route by Route)

### Public Routes
- `/` (`app/page.tsx`): Redirects to `/setup`, `/login`, or `/dashboard`.
- `/login`: Email/password sign-in, preserved email on error, unconfirmed email resend panel, link to `/register` and `/forgot-password`.
- `/register`: Student registration with minimum 8-character password validation.
- `/forgot-password`: Recovery email request with invalid/expired link notice support.
- `/reset-password`: New password form requiring confirmation match (`mode="recovery"`).
- `/auth/callback`: Server route exchanging confirmation/recovery codes or verifying OTP hashes.
- `/account-disabled` & `/setup`: Account locked notice and setup guidance.

### Signed-In Navigation Bar (`AppShell`)
- **Dashboard (`/dashboard`):** Role-tailored greeting, 5-card `StatStrip` (Open, Assigned, In progress, Overdue, Resolved 30d), 30-day SLA compliance & active workload panel, overdue attention list, and 6 most recent tickets.
- **My Tickets / Tickets (`/tickets`):**
  - Underline quick-view tabs: All Tickets, Open, In Progress, Resolved, Overdue.
  - GET filter bar (`TicketFilters`): keyword search (`q`), Status, Category, Priority, SLA State, Department (Admin), Only mine checkbox (Staff), Clear link, and `Pagination` (15 rows per page).
  - Global header shortcut: pressing `/` anywhere focuses `#global-command-search`.
- **New Ticket (`/tickets/new`):** Student/Staff complaint creation form with live routed department preview and priority guidance sidebar.
- **Ticket Detail (`/tickets/[id]`):** Complaint description, SLA countdown badge, escalation alert, detail metadata (`DetailRow`), merged `ActivityFeed`, `CommentForm`, and role-scoped `TicketActionsPanel` (Claim, Start work, Resolve, Confirm/Reopen, Priority, Admin Assignee, Admin Department transfer, Admin Status override).
- **Escalations (`/escalations`, Staff & Admin):** L1/L2/L3 stat strip, overdue ticket queue sorted by delay, plus tickets due within 4 hours (`sla=due_soon`).
- **Analytics (`/analytics`, Staff & Admin):** 7d / 30d / 90d toggle, KPI cards (Created, Completed, Average resolution time, SLA compliance), Recharts visualizations (Daily Created vs. Resolved, Status mix, Priority mix), and Category + Department SLA breakdown tables.
- **Network (`/network` & `/network/report`, All roles):** 7d / 30d / 90d averages, Recharts speed (download vs. upload), latency/packet loss, and issue breakdown charts, building health table, recent submissions, and measurement form.
- **Profile (`/profile`, All roles):** Update full name and roll number (`ProfileForm`), change password (`ResetPasswordForm mode="profile"`), and inspect email, role, department, status, and join date.

### Admin-Only Dropdown & Sub-Bar (`/admin/*`)
- **Users (`/admin/users` & `/admin/users/[id]`):** Summary stats, pre-confirmed Staff/Admin creator (`CreateUserForm`), directory of all users with email/confirmation status, confirm-email button, role/department/active status editor (`UserEditForm`).
- **Departments & Routing (`/admin/departments` & `/admin/departments/[id]`):** Department cards, create/edit department form, and category-to-default-department routing editor (`CategoryRoutingForm`).
- **SLA Policies (`/admin/sla`):** Full category × priority matrix letting admins update target resolution hours (`1` to `720` hours) per cell (`SlaPolicyForm`).

---

## Part 4: Deep-Dive into the React Codebase (Matched to Your 10 Syllabus Topics)

### 4.1 Refreshing JavaScript
- **ES Modules & Arrow Functions:** All files use standard `import`/`export` syntax and concise arrow callbacks across arrays, event handlers, and state updaters (e.g., `setMobileOpen((v) => !v)` in `AppShell`).
- **Block Scoping (`const` / `let`):** Variables default to `const` for immutable bindings (`const parsed = ticketSchema.safeParse(...)`), using `let` only when reassigning query builders or response cookies (`let query = supabase.from("tickets")...` in `lib/queries/tickets.ts`).
- **Destructuring, Rest & Spread Operators:**
  - Props are destructured cleanly in component signatures: `export function Panel({ title, description, action, children, flush = false, className, bodyClassName })`.
  - Input and button primitives (`Input`, `Select`, `Textarea` in `components/ui/field.tsx`; `Button` in `components/ui/button.tsx`) use **rest parameters** (`{ className, ...props }`) to capture standard HTML attributes (`type`, `required`, `minLength`, `placeholder`, `disabled`) and forward them via **JSX spread** (`<input className={cn(controlClass, className)} {...props} />`).
  - Array spread merges conditional navigation links in `AppShell` (`...(profile.role !== "student" ? [...] : [])`) and merges audit events with comments in `ActivityFeed`:
    ```ts
    const items: FeedItem[] = [
      ...events.map((event) => ({ kind: "event" as const, at: event.created_at, event })),
      ...comments.map((comment) => ({ kind: "comment" as const, at: comment.created_at, comment })),
    ].sort((a, b) => a.at.localeCompare(b.at));
    ```
- **Array Methods & Immutability:**
  - `.map()` renders navigation links, table rows (`TicketTable`), `<option>` lists, and chart datasets.
  - `.filter()` hides inactive categories/locations in `TicketForm`, inactive departments in `CreateUserForm`/`TicketActionsPanel`, and zero-submission buildings on `/network`.
  - `.find()` locates the selected category object in `TicketForm` (`categories.find((item) => item.id === categoryId)`).
  - `.reduce()` aggregates totals cleanly without mutating state—for example, `departments.reduce((sum, d) => sum + d.staff_count, 0)` on `/admin/departments` and average resolution time in `lib/queries/tickets.ts` & `analytics.ts`.
  - Sorting avoids in-place mutation of shared props by copying first: `[...reportingLocations].sort(...)` on `/network`.
- **Referential Equality & Reconciliation:** Rather than mutating objects or relying on deep comparisons, server refreshes return fresh immutable objects and React uses primitive string `key` props (`ticket.id`, `category.id`, `event-${event.id}`) to compare elements efficiently.

### 4.2 React Fundamentals and Tooling
- **SPA vs. MPA vs. Hybrid App Router:**
  - Traditional SPAs load an empty HTML shell and fetch everything via client JS (often causing slow blank spinners). Traditional MPAs reload the entire browser tab and re-download CSS/JS on every click.
  - Next.js gives us a **Hybrid SSR + SPA**: the first request renders HTML on the server for fast First Contentful Paint and SEO/title metadata, and subsequent clicks on `<Link>` perform soft client-side SPA transitions swapping only the changing page segment while keeping the top navbar mounted.
  - For fast clicks over slower networks (like mobile connections in India), navigation links use `prefetch={false}` plus `onMouseEnter={() => router.prefetch(href)}` and `onFocus={() => router.prefetch(href)}` in `AppShell` (`warmRoute`) so routes preload right as the user hovers or tabs onto a link without flooding the server on initial load.
- **Declarative UI Paradigm:** Components never manipulate the DOM imperatively to add/remove rows or toggle badges; they declare what the UI should look like given `profile.role`, `ticket.status`, `sla.state`, or `state?.error`, and React renders the matching tree.
- **Tooling Stack:** Built with **React 19.3**, **Next.js 16.4**, **TypeScript 5** (`npm run typecheck`), **Tailwind CSS 4**, and **ESLint 9** (`eslint-config-next`). Notice how JSX lets us embed TypeScript expressions (`{counts.open > 0 ? counts.open : counts.total}`) directly inside markup with compile-time type safety.
- **Virtual DOM & Reconciliation:** Every repeated element rendered with `.map()` carries a stable, unique `key` (such as `ticket.id`, `tab.label`, or `` `event-${event.id}` `` — never arbitrary unstable keys for dynamic rows). React compares the new Virtual DOM tree against the previous tree by element type and `key`, patching only changed DOM nodes instead of re-creating entire tables.

### 4.3 Component Design
- **Pure Functional Components:** 100% of UI code uses functional components (`export function ...`) rather than legacy class components.
- **Props-Driven Abstractions:**
  - `Button` (`components/ui/button.tsx`) adapts appearance via `variant` (`"primary" | "secondary" | "ghost" | "danger"`) and `size` (`"sm" | "md"`), plus shares `buttonClass()` so `<Link>` elements can look identical to buttons while remaining semantic anchor links.
  - `Badge` (`components/ui/badge.tsx`) accepts `tone` (`"neutral" | "accent" | "positive" | "warn" | "danger"`) and an optional boolean `dot`. Domain wrappers `StatusBadge` and `PriorityBadge` (`components/tickets/badges.tsx`) map domain values to `Badge` using `STATUS_TONES` / `PRIORITY_TONES`.
- **Component Composition & Slot Props:** Instead of giant monolithic files or rigid wrappers, layout primitives accept `children` alongside explicit slot props:
  - `Panel` accepts `title`, `description`, `action`, `flush`, and `children`.
  - `PageHeader` accepts `title`, `description`, `actions`, and `meta`.
  - `AuthShell` accepts `title`, `description`, `footer`, and `children`.
  - `Field` wraps any input/select/textarea passed via `children` with uniform `label`, `required` indicator, `hint`, and `error` message styling.
- **Conditional Rendering Strategies:**
  - Role visibility: `profile.role === "admin"` shows Admin menu + Administration sub-bar; `profile.role !== "student"` shows Escalations & Analytics; `profile.role !== "admin"` shows "+ New ticket".
  - Domain actions: `TicketActionsPanel` returns `null` early if `!hasAnyAction` (`canClaim`, `canStart`, `canResolve`, `canConfirm`, `canReopen`, `canAssign`, `canSetPriority`, `role === "admin"`).
  - Form sections: `CreateUserForm` renders the Department `<Field>` only when `role === "staff"`.
- **Responsibility Boundaries & Lifting State:**
  - Pure presentation stays in `components/ui/` (no database or domain imports).
  - Business logic stays in pure TypeScript helpers (`lib/domain/ticket-status.ts`, `sla.ts`, `network.ts`).
  - Rather than lifting all page state into giant client containers, Next.js fetches shared state (user session, sidebar counts, ticket data) at layout/page level and passes exact needed slices down as props to leaf interactive forms.

### 4.4 Styling in React & Accessibility
- **Tailwind CSS 4 Utility-First & Design Tokens:**
  `app/globals.css` uses Tailwind v4's `@theme` block to define semantic tokens (`--color-canvas`, `--color-surface`, `--color-ink`, `--color-accent`, `--color-positive`, `--color-warn`, `--color-danger`, `--font-sans: "Poppins"`). Every button, badge, border, and card pulls from those semantic tokens so the whole portal maintains consistent spacing and color contrast without ad-hoc inline CSS.
- **Class Merging with `cn()`:**
  `lib/utils.ts` combines `clsx` (conditional classes) and `tailwind-merge` (conflict resolution). If `Button` sets default `px-3` and a caller passes `className="px-6 w-full"`, `twMerge` cleanly replaces `px-3` with `px-6` instead of leaving conflicting CSS utilities.
- **Responsive Breakpoints:**
  Uses Tailwind mobile-first breakpoints (`sm:`, `md:`, `lg:`, `xl:`):
  - `AppShell` renders a collapsible hamburger drawer on mobile (`md:hidden`) and switches to a horizontal desktop navbar at `md:`.
  - `StatStrip` scales from `grid-cols-2` on phones -> `sm:grid-cols-3` on tablets -> `lg:grid-cols-5` on desktops.
  - `AuthShell` hides its left informational `<aside>` below `lg:` so phones focus cleanly on the login/register card.
- **Semantic HTML & Accessibility:**
  - Structural landmarks: `<header>`, `<nav aria-label="Primary">`, `<main>`, `<aside>`, `<table>`, `<ol>`, `<dl>/<dt>/<dd>`.
  - Inputs & labels: every `Field` links `<label htmlFor={htmlFor}>` to input `id`, and search controls without visible labels include `className="sr-only"` labels or `aria-label`.
  - ARIA states: active navigation items set `aria-current="page"`; dropdown/drawer toggles set `aria-expanded={mobileOpen}` / `aria-expanded={adminMenuOpen}`; loading skeletons set `aria-busy="true" aria-label="Loading"`; `Alert` automatically sets `role="alert"` on errors (screen-reader immediate announcement) and `role="status"` on success/info banners.

### 4.5 States and Events
- **Local State (`useState`) & Browser Events:**
  Only four components need client `useState`:
  - `AppShell`: `mobileOpen` and `adminMenuOpen` toggled via button `onClick`.
  - `TicketForm`: `categoryId` and `priority` updated via `onChange` to drive immediate helper text.
  - `CreateUserForm` & `UserEditForm`: `role` updated via `onChange` to conditionally display or hide the Department dropdown.
- **State Update Behavior & Batching:**
  React 19 batches multiple state updates in event handlers and `useEffect` callbacks into a single re-render—for example, pressing `Escape` in `AppShell` calls both `setAdminMenuOpen(false)` and `setMobileOpen(false)` and triggers only one render pass. Toggle handlers use **functional updates** (`setMobileOpen((v) => !v)`) so updates never rely on stale closure values.
- **Derived State (Key Best Practice):**
  Whenever a value can be calculated directly from existing state or props, **we never store a duplicate `useState` copy** (which causes sync bugs). Verified examples in this codebase:
  - In `TicketForm`: `const selectedCategory = categories.find((item) => item.id === categoryId);` computes `routing` text during render whenever `categoryId` changes.
  - In `DashboardPage`: `const activeCount = stats.open + stats.assigned + stats.inProgress;` derives workload directly from counts.
  - In `EscalationsPage`: `const counts = { L1: rows.filter(...).length, L2: ..., L3: ... };` derives level counts directly from the overdue ticket list.
  - In `AppShell`: `const isAdminRoute = pathname.startsWith("/admin");` derives active sub-bar visibility from router `pathname`.

### 4.6 Hooks and Side Effects
- **`useState`:** Used sparingly for pure local UI state (menus and dynamic select previews).
- **`useEffect` & Cleanup Functions:**
  Used ONLY where actual synchronization with external browser APIs is required:
  - In `AppShell` (`dependency array: []`): registers `keydown` (press `/` outside an input to focus `#global-command-search`; press `Escape` to close menus) and `mousedown` (close the Admin dropdown when clicking outside `adminMenuRef`) on `window`, and returns a cleanup function calling `window.removeEventListener(...)`. That cleanup guarantees listeners never stack or leak memory when components unmount or re-mount.
  - In `app/error.tsx` (`dependency array: [error]`): logs unexpected route errors cleanly via `console.error(error)`.
- **`useRef`:**
  In `AppShell`, `searchRef = useRef<HTMLInputElement>(null)` gives imperative DOM access to call `searchRef.current?.focus()` on `/` and read `.value` on form submit—without firing React re-renders on every keystroke like controlled state would. Similarly, `adminMenuRef = useRef<HTMLDivElement>(null)` inspects `!adminMenuRef.current.contains(event.target as Node)` for outside clicks.
- **`useActionState` & `useFormStatus` (React 19 Hooks):**
  - `const [state, action] = useActionState(serverAction, null)` powers every mutation form (`LoginForm`, `RegisterForm`, `ForgotPasswordForm`, `ResetPasswordForm`, `TicketForm`, `CommentForm`, `MeasurementForm`, `ProfileForm`, admin forms, and `ActionForm`), receiving validation errors, preserved values, and success messages returned from Server Actions.
  - `SubmitButton` reads `const { pending } = useFormStatus()` inside any `<form>`, automatically disabling the button (`disabled={pending}`) and swapping the text (`"Saving…"`, `"Signing in…"`), preventing accidental double submits.
- **`React.cache()` (Per-Request Server Memoization):**
  Wraps `createClient` (`lib/supabase/server.ts`), `getSession` (`lib/auth/session.ts`), and `getReferenceData` / `getTicket` (`lib/queries/tickets.ts`). If `generateMetadata`, `(app)/layout.tsx`, and `TicketDetailPage` all call `getSession()` or `getTicket(id)` during the same page load, the database query runs **only once**.
- **Hooks Principles & Common Anti-Patterns Avoided:**
  - **Rules of Hooks:** All hooks run unconditionally at the top level of client components (never inside `if` statements or `.map()` loops).
  - **Code Reuse without Custom Hook Bloat:** Instead of copying repetitive loading/error state hooks across 15 forms, reusable mutation behavior is encapsulated in `<ActionForm>` + `<SubmitButton>`.
  - **Why no `useContext` or manual `useMemo`/`useCallback` everywhere?** Because Server Components pass user profile props directly down from `(app)/layout.tsx` and PostgreSQL executes heavy filtering, sorting, and chart aggregations before rendering, avoiding client-side context prop-drilling waterfalls and unnecessary memoization overhead.
  - **No `useEffect` Data Fetching Anti-Pattern:** Data loading never happens inside `useEffect(() => fetch(...), [])` after mount, preventing loading flashes, waterfall delays, and race-condition cleanup bugs.

### 4.7 Form Handling
- **Controlled vs. Uncontrolled Strategy:**
  - **Controlled components (`value` + `onChange`)** are used strictly where UI must update live *before* submission: Category & Priority selects in `TicketForm`, and Role select in `CreateUserForm` / `UserEditForm`.
  - **Uncontrolled components (`defaultValue` + native `FormData`)** are used in text-heavy and filter forms (`LoginForm`, `RegisterForm`, `ForgotPasswordForm`, `ResetPasswordForm`, `ProfileForm`, `CommentForm`, `MeasurementForm`, `TicketFilters`). Because inputs keep their own DOM state until submit, typing stays fast with zero unnecessary component re-renders per keystroke.
- **Resetting or Syncing Uncontrolled Inputs with React `key`:**
  An uncontrolled `<input defaultValue={...} />` only reads `defaultValue` when mounted. We intentionally tie a dynamic `key` prop to sync uncontrolled fields cleanly when server/URL state changes:
  - `TicketFilters`: `<form key={JSON.stringify(current)} method="get">` resets inputs immediately whenever URL query parameters change or the user clicks Clear.
  - `TicketActionsPanel`: ``key={`priority-${ticket.priority}`}``, ``key={`assignee-${ticket.assigned_to ?? "none"}`}``, ``key={`department-${ticket.department_id ?? "none"}`}`` remount selects cleanly with updated server values.
  - `CommentForm` & `ResetPasswordForm`: `key` tied to `state?.success` clears the form cleanly right after a successful comment or password update.
  - `LoginForm`, `ForgotPasswordForm`, `CreateUserForm`: `key` tied to `preservedEmail` / `preservedName` populates preserved values after a validation error so users never lose what they typed.
- **Reusable Form Architecture & Error UX:**
  `ActionForm` handles `useActionState`, renders hidden `<input type="hidden" />` IDs (`ticket_id`), and shows inline `role="alert"` errors / `role="status"` success feedback. `Field` binds labels, hints, and field-level error text. Pending submissions disable submit buttons automatically via `useFormStatus()`.

### 4.8 Validation (Zod + Database Invariants)
- **Schema-Driven Validation (`lib/validation/schemas.ts`):**
  Every user input passes through strict **Zod** schemas before touching Supabase:
  - `loginSchema`, `registerSchema`, `forgotPasswordSchema`
  - `resetPasswordSchema` (uses `.refine((data) => data.password === data.confirm_password, { message: "Passwords do not match.", path: ["confirm_password"] })`)
  - `ticketSchema` (title 5–150 chars, description 15–5000 chars, valid category/location UUIDs, priority enum)
  - `commentSchema`, `resolutionSchema` (min 10 chars), `profileSchema`
  - `measurementSchema` (numeric bounds for Mbps, latency 0–60000ms, packet loss 0–100%)
  - `adminUserSchema`, `adminUserUpdateSchema`, `departmentSchema`, `categorySchema`, and SLA bounds (`1` to `720` hours)
  - Uses `z.preprocess` (`optionalUuid`) to convert empty `<select>` string `""` into `null` cleanly.
- **Field-Level Error Integration (`lib/validation/form.ts`):**
  Actions parse `FormData` with `schema.safeParse(...)`. If `!parsed.success`, `fieldErrors(parsed.error)` maps `error.issues` into `{ fieldName: message }`, which `<Field error={state?.fieldErrors?.fieldName} />` displays directly under the offending field, paired with browser HTML attributes (`required`, `minLength`, `maxLength`, `type="email"`, `min`, `max`, `step`).
- **Defense in Depth:** Client HTML checks help immediately, Zod Server Action validation rejects bad payloads before DB round-trips, and PostgreSQL `CHECK` constraints (`char_length`, numeric ranges) enforce data integrity even against forged HTTP calls.

### 4.9 Client-Server Communication & UI States
- **Communication Channels (No `useEffect` + Axios Boilerplate):**
  - **Reads:** Server Components call functions in `lib/queries/` which query Supabase PostgreSQL over HTTPS using cookie-authenticated sessions (`@supabase/ssr`).
  - **Writes (Mutations):** Forms trigger Next.js Server Actions (`"use server"`) wired via `useActionState` or `<form action={...}>`.
- **Handling Loading, Error, and Empty States:**
  - **Loading:** Route navigation shows skeleton placeholders defined in `app/(app)/loading.tsx` (`aria-busy="true"`). Button mutations show pending text (`"Signing in…"`, `"Posting…"`, `"Updating password…"`) and disable double clicks via `useFormStatus()`.
  - **Error:** Unhandled runtime/network errors bubble to React error boundaries (`app/error.tsx` and `app/(app)/error.tsx`) featuring a user-friendly recovery card and a **Retry** button calling `reset()`. Expected errors (bad credentials, validation failures, DB policy rejections translated by `describeDbError()`) show `<Alert>` banners and per-field errors.
  - **Empty:** Shared `<EmptyState />` (`components/ui/empty-state.tsx`) gracefully handles 0 tickets, 0 overdue escalations, empty analytics time ranges, or empty activity timelines.
- **Server State vs. Client State & Caching:**
  - **Client UI state** (`mobileOpen`, `adminMenuOpen`, live form hint selection) stays strictly inside client hooks.
  - **Server truth** (tickets, profiles, SLA stats, network aggregates) lives in PostgreSQL. After any mutation, Server Actions call `revalidatePath(...)` (e.g., `revalidateTicket(id)` refreshes `/tickets`, `/tickets/[id]`, `/dashboard`, `/escalations`, `/analytics`), and `next.config.ts` sets `staleTimes` (`dynamic: 15`, `static: 180`) so back/forward clicks reuse recently fetched payloads briefly without stale data after writes.

### 4.10 Client-Side Routing and Navigation
- **Nested & Route Group Layouts:**
  Folder names in parentheses—`(auth)` and `(app)`—organize routes and share layouts (`app/(app)/layout.tsx`) without appearing in the browser URL (`/dashboard`, `/login`, not `/app/dashboard`).
- **Dynamic Routes & Metadata:**
  Bracket folders create parameterized screens (`tickets/[id]`, `admin/users/[id]`, `admin/departments/[id]`). Pages read `const { id } = await params;` asynchronously, call `notFound()` if missing or unauthorized, and export dynamic browser tab titles via `generateMetadata`.
- **URL Query Parameter Handling (`searchParams` & `useSearchParams()`):**
  - Filterable lists and charts store state in the URL rather than hidden local state so views are shareable and survive refresh: `/tickets?status=open&priority=urgent&q=wifi&page=2`, `/analytics?days=90`, `/network?days=7`.
  - Server Pages inspect `await searchParams` to query PostgreSQL, while Client Components (`AppShell` search box, `ForgotPasswordForm`'s `UrlNotice` wrapped in `<Suspense>`) read URL parameters with `useSearchParams()`.
- **Multi-Layer Protected Routes:**
  1. **`proxy.ts` -> `updateSession()`:** Checks Supabase `sb-*` auth cookies, fast-paths public unauthenticated hits without wasting DB calls, verifies active sessions with `supabase.auth.getClaims()`, redirects unauthenticated guests from protected paths (`/dashboard`, `/tickets`, `/network`, `/analytics`, `/escalations`, `/profile`, `/admin`) to `/login?next=...`, and redirects signed-in users away from `/login`, `/register`, `/forgot-password` to `/dashboard`.
  2. **Page & Action Role Guards (`lib/auth/session.ts`):** `requireUser()` checks configured Supabase + authenticated session + `profile.is_active`; `requireRole`, `requireStaffOrAdmin`, and `requireAdmin` call `notFound()` for unauthorized roles so students never see staff/admin routes. `safeNext()` blocks open-redirect attacks (`//evil.com` or `\\`).
  3. **Database RLS:** Final enforcement inside PostgreSQL regardless of frontend code.
- **Automatic Route-Based Code Splitting:**
  Next.js splits JavaScript bundles per route segment automatically—heavy client bundles like **Recharts** (`components/charts/charts.tsx`) are downloaded only on `/analytics` and `/network`, keeping `/login`, `/tickets`, and `/dashboard` lightweight.

---

## Part 5: Database, Security & Performance Connection (`supabase/`)

### 5.1 Core PostgreSQL Tables (`20260101000000_schema.sql`)
1. `departments`: 7 operational teams (`code`, `name`, `description`, `is_active`, `sort_order`).
2. `profiles`: Linked 1:1 to `auth.users(id)` (`full_name`, `role` enum `student|staff|admin`, `department_id`, `roll_number`, `is_active`) with check constraint `staff_requires_department`.
3. `categories`: Issue categories (`slug`, `name`, `default_department_id`, `is_active`).
4. `locations`: Campus buildings (`name`, `building_code`, `is_active`).
5. `sla_policies`: Resolution hour rules (`category_id`, `priority`, `resolution_hours` between `1` and `720`).
6. `tickets`: Core records with auto sequence `GRV-YY-XXXX`, immutable creator/number/timestamp triggers, `reopen_count`, SLA snapshot columns, and status/timestamp constraints (`resolved_requires_timestamp`, `closed_requires_timestamp`, `assigned_requires_owner`).
7. `ticket_comments`: Append-only public/internal discussion (`is_internal` boolean).
8. `ticket_events`: Append-only audit trail populated exclusively by triggers.
9. `network_measurements`: Submitted bandwidth/latency/packet loss readings plus stored generated column `quality_score`.

### 5.2 Database Security Model (`20260101000100_rls.sql`)
- **Row-Level Security (RLS) Enabled Everywhere:** Students can read only their own `tickets`, `ticket_comments` (where `is_internal = false`), `ticket_events`, and raw `network_measurements`. Staff can read/update tickets in their own department (`department_id = current_department_id()`). Admins have campus-wide visibility.
- **Column-Level SQL `GRANT` Locks:** Authenticated users are **only** granted `UPDATE (full_name, roll_number)` on `public.profiles`—they cannot update their own `role`, `department_id`, or `is_active` even if they call Supabase REST APIs directly. Similarly, `ticket_events` has **zero `INSERT` grant** for clients, and **no table grants `DELETE`**, ensuring audit logs and complaints are never erased.
- **Isolated Privileged Operations:** Only `admin_update_user` (`SECURITY DEFINER`) mutates roles/active flags after re-checking `is_admin()`, and `createAdminClient()` (`SUPABASE_SERVICE_ROLE_KEY`) throws immediately if accidentally imported in browser code (`typeof window !== "undefined"`).

### 5.3 Performance Engineering (Why Navigation Is Fast)
- **Cookie Fast-Path & Local Claims Verification:** `proxy.ts` skips Supabase client instantiation entirely on public hits lacking `sb-*` cookies, and uses `supabase.auth.getClaims()` (local JWT signature verification) instead of slow remote Auth user round-trips on every single navigation.
- **Parallel Data Fetching (`Promise.all`) & `React.cache()`:** Pages like `DashboardPage`, `TicketsPage`, `TicketDetailPage`, and `AppLayout` fire independent queries concurrently via `Promise.all(...)` and deduplicate `createClient()` + `getSession()` + `getReferenceData()` within a request.
- **Hover Prefetching + Client Router Cache:** `<Link prefetch={false}>` prevents stampeding the server with background fetches on render while `onMouseEnter`/`onFocus` pre-warms clicked routes and `staleTimes` caches dynamic route payloads briefly (`15s`).
- **Database Indexes:** Composite B-tree indexes on `(status, sla_due_at)`, `(department_id, status)`, `(created_by, created_at desc)`, `(location_id, measured_at desc)`, etc. keep filtered queries fast.

---

## Part 6: Extended Viva Q&A Bank

**Q1. Where is `App.jsx` and `main.jsx` in your React project?**  
Because we use Next.js App Router, `main.jsx` + `index.html` are handled by `app/layout.tsx` (`RootLayout`), and what a traditional React app puts in `App.jsx` (global header/nav shell + route switching) is handled by `app/(app)/layout.tsx` rendering `<AppShell>`, `AuthShell` for login/register pages, and folder-based routing under `app/`.

**Q2. How are you doing routing, dynamic routes, and protected routes?**  
Each `page.tsx` file under `app/` maps to a URL. Dynamic pages use `[id]` folders like `/tickets/[id]`, lists filter via URL query parameters (`?status=open&q=wifi`), and route protection runs in three layers: `proxy.ts` session redirect -> server guards (`requireUser`, `requireAdmin`, `requireStaffOrAdmin`) -> PostgreSQL Row-Level Security.

**Q3. What is the difference between Server Components and Client Components in your project?**  
Server Components (default) fetch Supabase data on the server and stream HTML without adding JavaScript to the browser bundle. Client Components (`"use client"`) are used only on interactive islands like `AppShell`, `TicketForm`, forms using `useActionState`, and Recharts graphs.

**Q4. How do you prevent a student from inspecting network requests and promoting themselves to Admin or closing someone else's ticket?**  
Security does not rely on hiding UI buttons. PostgreSQL column grants allow students to edit only `full_name` and `roll_number` on `profiles`, RLS blocks reading/modifying other users' tickets, and `tickets_before_update` enforces the exact status transition matrix inside the database.

**Q5. How are you handling forms — controlled or uncontrolled?**  
We use **controlled** inputs (`value` + `onChange`) only where instant UI preview is needed before submit (Category/Priority hints in `TicketForm`, Role toggle in `CreateUserForm`) and **uncontrolled** inputs (`defaultValue` + `FormData`) everywhere else (`LoginForm`, `TicketFilters`, `ProfileForm`, `CommentForm`) so typing causes zero unnecessary re-renders.

**Q6. How do you reset or preserve uncontrolled inputs?**  
By binding a dynamic React `key` prop to `defaultValue`—for instance, `key={JSON.stringify(current)}` resets `TicketFilters` on URL change, ``key={`priority-${ticket.priority}`}`` keeps ticket selects synced after updates, and `key={`login-email-${preservedEmail}`}` preserves typed email when login returns an error.

**Q7. How are you doing form validation?**  
Every form submits to a **Zod** schema in `lib/validation/schemas.ts` (including `.refine()` for confirm-password matching on `/reset-password`). Our `fieldErrors()` helper converts Zod issues into `{ field: message }` shown under the matching `<Field />`, backed by PostgreSQL `CHECK` constraints.

**Q8. How does your React frontend talk to the database without `useEffect` + `axios`?**  
Data reads happen in Server Components calling `lib/queries/*.ts`, eliminating client `useEffect` fetch waterfalls and loading spinners. Form submissions invoke Next.js Server Actions (`"use server"`) connected via React 19's `useActionState`, which automatically refreshes views with `revalidatePath()`.

**Q9. How do you handle Loading, Error, and Empty states?**  
Loading uses route skeletons in `app/(app)/loading.tsx` plus `useFormStatus()` pending labels in `SubmitButton`. Errors use React error boundaries (`app/error.tsx` and `app/(app)/error.tsx` with `reset()`), `<Alert role="alert">`, and inline field errors. Empty lists and charts render `<EmptyState />`.

**Q10. What is Derived State and where do you use it?**  
Derived state means calculating values during render instead of storing redundant copies in `useState`. Examples: `TicketForm` derives `selectedCategory` with `categories.find(...)` directly from `categoryId`; `DashboardPage` derives `activeCount` from status totals; `EscalationsPage` derives L1/L2/L3 counts from `rows.filter(...)`.

**Q11. Why did you use `useRef` instead of `useState` in `AppShell`?**  
`searchRef` focuses the global search bar when pressing `/` and reads its value on submit without re-rendering the entire navbar on every keystroke. `adminMenuRef` checks `.contains(event.target)` to close the Admin dropdown on outside clicks.

**Q12. How does `useEffect` cleanup work in your app?**  
In `AppShell`, `useEffect` binds global `keydown` and `mousedown` listeners on `window` and returns `() => { window.removeEventListener(...); }`, preventing duplicate event handlers and memory leaks across mounts.

**Q13. How does Forgot Password & Reset Password work end to end?**  
User submits email on `/forgot-password` -> `requestPasswordReset` asks Supabase Auth to email a callback URL targeting `/auth/callback?next=/reset-password` -> `/auth/callback` exchanges PKCE `code` or verifies `token_hash` -> redirects cleanly to `/reset-password` (explicitly allowed while signed in by `proxy.ts`) -> `ResetPasswordForm` validates matching 8+ character passwords via `resetPasswordSchema` -> updates the user password via `supabase.auth.updateUser()`.

**Q14. How do you reuse UI and styling cleanly across the app?**  
Shared primitives in `components/ui/` (`Panel`, `Button`, `Badge`, `Field`, `Table`, `ActionForm`, `EmptyState`, `Pagination`) use typed props, `children`, rest/spread attributes, Tailwind CSS 4 semantic theme tokens in `globals.css`, and `cn()` (`clsx` + `tailwind-merge`).

**Q15. How are you handling accessibility (a11y)?**  
Pages use semantic tags (`<header>`, `<nav>`, `<main>`, `<aside>`, `<table>`, `<dl>`), paired `<label htmlFor>` labels, `sr-only` labels for icon inputs, `aria-current="page"`, `aria-expanded`, `role="alert"` on error messages, and keyboard shortcuts (`/` and `Escape`).

**Q16. How do Recharts analytics avoid slowing down the rest of the app?**  
Because Next.js splits bundles per route, `components/charts/charts.tsx` and the `recharts` library are only loaded on `/analytics` and `/network`—they are never shipped to `/login` or `/tickets`.

**Q17. How do you calculate SLA deadlines and prevent deadline tampering?**  
`tickets_before_insert` snapshots `sla_hours` from `sla_policies` (matched by category and priority) and sets `sla_due_at = created_at + sla_hours`. If priority changes later, `tickets_before_update` recalculates from the original `created_at` so deadlines cannot be reset to gain extra time.

**Q18. How is the Campus Network Health score calculated and kept private?**  
PostgreSQL computes a 0–100 `quality_score` generated column from download speed (40%), upload speed (20%), latency (25%), and packet loss (15%). Students cannot query other students' raw submissions; they view building-level averages (`Good`, `Fair`, `Poor`, or `Insufficient data` under 3 samples) through `security definer` SQL functions.

**Q19. Why doesn't the app use `useContext` or `React Query` inside `apps/nextjs-app`?**  
In classic React SPAs, `useContext` + `React Query` bridge missing server integration. Here, Next.js Server Components pass layout/user props straight down from `(app)/layout.tsx`, `React.cache()` deduplicates server reads per request, `staleTimes` handles short-term client navigation caching, and `revalidatePath()` refreshes views after mutations.

**Q20. How is JavaScript `...` (rest/spread) and `.reduce()` used in real features?**  
Rest/spread (`...props`) lets custom `<Input>`, `<Select>`, `<Textarea>`, and `<Button>` primitives accept every native HTML attribute, `[...events, ...comments]` merges the ticket timeline in `ActivityFeed`, and `.reduce()` computes department active staff totals (`departments.reduce(...)`) and average resolution times (`resolutionSamples.reduce(...)`).
