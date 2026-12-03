# Campus Operations — Project Overview & React Viva Guide

Live App: https://campus-grievance.vercel.app/
Main Codebase: apps/nextjs-app (connected to Supabase PostgreSQL)

Campus Operations is a web portal where students report campus issues (maintenance, electrical, plumbing, IT, network, hostel, or academic), department staff resolve them before deadlines, and administrators manage routing, accounts, and performance.

---

## 1. End-to-End Project Workflow

Here is the complete journey of a user and a complaint from start to finish:

1. **Account Creation & Login**
   - Students create an account on the Register page. When they sign up, the database automatically creates their profile with the Student role (students cannot assign themselves Staff or Admin access).
   - Staff and Admin accounts are created only by an existing Administrator from the Users page so unauthorized users cannot gain privileged access.
   - During Login, the app checks email, password, email confirmation status, and whether the account is active. Deactivated accounts are blocked immediately.

2. **Submitting a Complaint (New Ticket)**
   - A Student or Staff member opens New Ticket and enters a title, description, category, building location, room details, and priority.
   - As soon as the ticket is saved, the database automatically generates a unique ticket number, routes the ticket to the default department for that category, calculates the SLA resolution deadline from the priority policy, and records a "Ticket created" entry in the history log.

3. **Department Triage & Work**
   - Department Staff open their Tickets queue and see only complaints belonging to their own department.
   - A staff member clicks **Claim ticket** (status changes from Open to Assigned), then clicks **Start work** (status changes to In progress).
   - While working, staff can add public replies for the student or private internal notes visible only to staff and admins.

4. **Resolution & Student Confirmation**
   - Once fixed, the staff member writes a required resolution note and clicks **Mark resolved**.
   - Only the original reporter sees two final options: **Confirm and close** (closes the ticket) or **Reopen ticket** (sends it back to In progress and increases the reopen counter).

5. **Monitoring, Escalations & Network Health**
   - If an active ticket crosses its SLA deadline, it appears on the Escalations page grouped by delay (Level 1 under 24h, Level 2 for 24–72h, Level 3 over 72h).
   - Staff and Admins review trends on the Analytics page.
   - All signed-in users can also submit campus Wi-Fi/Ethernet speed tests and view building-level network quality averages on the Network page.

---

## 2. Features & Menu Options (Role by Role)

### Public Pages (Before Login)
- **Sign In (/login):** Email/password login with preserved email on errors, detection of unconfirmed emails, one-click **Resend link**, and a **Forgot password?** link.
- **Create Account (/register):** Student self-registration with password length checks and optional college email domain restriction.
- **Forgot Password & Set New Password (/forgot-password & /reset-password):** Sends a recovery email link via Supabase Auth (`/auth/callback?next=/reset-password`) and lets users set a new password cleanly.

### Navigation Bar Options (After Login)
- **Dashboard (/dashboard):** Shows 5 summary cards (Open, Assigned, In progress, Overdue, Resolved in last 30 days), active workload, 30-day SLA compliance percentage, overdue attention list, and recent tickets.
- **My Tickets / Tickets (/tickets):**
  - Quick tabs: All Tickets, Open, In Progress, Resolved, and Overdue.
  - Filter bar: keyword search, status, category, priority, SLA state, department filter (Admins), Only mine checkbox (Staff), Clear button, and 20-per-page pagination.
  - Global header search: pressing `/` anywhere jumps straight to the search box.
- **New Ticket (/tickets/new):** Visible to Students and Staff. Automatically previews which department receives the selected category.
- **Ticket Detail (/tickets/[id]):** Displays full complaint text, SLA countdown/breach status, escalation level, chronological timeline of events and comments, comment box, and role-based action panel (Claim, Start work, Resolve, Confirm/Reopen, Priority, Assignee, Department transfer, Admin override).
- **Escalations (/escalations):** Visible to Staff and Admins. Lists all overdue tickets by severity level plus tickets due within 4 hours.
- **Analytics (/analytics):** Visible to Staff and Admins. Provides 7-day, 30-day, and 90-day views with charts for daily created vs. resolved volume, status mix, priority mix, and SLA compliance tables by category and department.
- **Network (/network & /network/report):** Visible to everyone. Lets users submit download, upload, latency, and packet loss test results. Computes a 0–100 quality score and displays building health badges (Good, Fair, Poor) and comparison charts.
- **Profile (/profile):** Lets any user update their display name, roll number, and password, and view their role, department, and account status.

### Admin-Only Pages (Under the Admin Menu)
- **Users (/admin/users & /admin/users/[id]):** Create confirmed Staff/Admin accounts, view user emails and unconfirmed badges, manually confirm pending student emails, change roles or departments (automatically releasing active tickets), and activate/deactivate accounts.
- **Departments & Routing (/admin/departments & /admin/departments/[id]):** Add or edit departments, inspect active staff per team, and set which default department handles each complaint category.
- **SLA Policies (/admin/sla):** Adjust target resolution hours (1 to 720 hours) for every category and priority combination.

---

## 3. Tech Stack Summary

- **Frontend UI & Interactivity:** React 19
- **Full-Stack Framework & Routing:** Next.js 16 (App Router)
- **Language:** TypeScript
- **Styling & Icons:** Tailwind CSS 4, Poppins font, Lucide icons
- **Charts:** Recharts
- **Validation:** Zod
- **Database, Auth & Security:** Supabase (PostgreSQL tables, triggers, RPC functions, Row-Level Security)
- **Hosting:** Vercel (https://campus-grievance.vercel.app/)

---

## 4. The React Part Explained (For Viva Preparation)

Inside `apps/nextjs-app`, **React 19** renders the entire interface and drives all user interaction. Components are divided cleanly into **Server Components** and **Client Components**.

### Where the React Code Lives
1. **Pages and Layouts (`apps/nextjs-app/app/`)**
   - Every `page.tsx` and `layout.tsx` is a React Server Component by default. It fetches data securely on the server and passes props down to UI components without shipping extra JavaScript to the browser.
2. **Reusable UI Components (`apps/nextjs-app/components/`)**
   - **Static / Display Components** (run on the server): `Panel`, `PageHeader`, `StatStrip`, `Badge`, `Button`, `Table`, `TicketTable`, `ActivityFeed`, `TicketActionsPanel`.
   - **Interactive Client Components** (marked `"use client"` at the top because they use React hooks or browser events):
     - `components/layout/app-shell.tsx` (navigation menus, keyboard shortcut, search)
     - `components/ui/action-form.tsx` (`ActionForm` and `SubmitButton`)
     - `components/auth/login-form.tsx` and `register-form.tsx`
     - `components/tickets/ticket-form.tsx` and `comment-form.tsx`
     - `components/network/measurement-form.tsx` and `components/profile/profile-form.tsx`
     - `components/admin/` forms (`create-user-form.tsx`, `user-edit-form.tsx`, `department-form.tsx`, `category-routing-form.tsx`, `sla-policy-form.tsx`)
     - `components/charts/charts.tsx` (Recharts charts)

### React Hooks & Patterns Used in Our Code

#### 1. `useState` — Local UI & Form State
Used for toggle menus and dynamic form selections that change before submitting:
- In `app-shell.tsx`: `mobileOpen` controls the mobile drawer and `adminMenuOpen` opens/closes the Admin dropdown.
- In `ticket-form.tsx`: `categoryId` and `priority` track dropdown choices to immediately display the routed department name and priority hint.
- In `create-user-form.tsx` & `user-edit-form.tsx`: `role` controls whether the Department dropdown appears (only needed when Role is Staff).

```tsx
const [role, setRole] = useState<"staff" | "admin">("staff");
```

#### 2. `useEffect` — Browser Listeners & Cleanup
Used in `app-shell.tsx` to attach global keyboard and mouse listeners:
- Pressing `/` focuses the search box; pressing `Escape` closes open menus.
- Clicking outside the Admin menu closes it.
- Always returns a cleanup function calling `removeEventListener` so old listeners do not pile up on unmount.

```tsx
useEffect(() => {
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("mousedown", onPointerDown);
  return () => {
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("mousedown", onPointerDown);
  };
}, []);
```

#### 3. `useRef` — Direct DOM Access Without Re-Renders
Used in `app-shell.tsx` for two purposes:
- `searchRef` points to the search `<input>` so we can call `searchRef.current?.focus()` on `/` and read its value on form submit without re-rendering on every typed letter.
- `adminMenuRef` points to the Admin dropdown container so `adminMenuRef.current.contains(event.target)` detects clicks outside the menu.

#### 4. `useActionState` (React 19) & `useFormStatus` — Form Handling
Used across every form (`action-form.tsx`, `login-form.tsx`, `register-form.tsx`, `ticket-form.tsx`, `comment-form.tsx`, `profile-form.tsx`, `measurement-form.tsx`, and admin forms):
- `useActionState(serverAction, null)` connects a React `<form>` directly to a backend Server Action and returns `{ error, success, fieldErrors, values }` automatically.
- `useFormStatus()` (inside `SubmitButton` in `action-form.tsx`) checks `{ pending }` from the parent form, disables the button while saving, and switches the text to `"Saving…"` or `"Signing in…"` to prevent double clicks.

```tsx
const [state, formAction] = useActionState(action, null);
// Inside SubmitButton:
const { pending } = useFormStatus();
```

#### 5. `React.cache()` — Request Deduplication
Used in `lib/auth/session.ts`, `lib/queries/tickets.ts`, and `lib/supabase/server.ts` so if both the layout, metadata generator, and page ask for the current user or ticket during the same page load, React runs the database query only once.

#### 6. Reusable Component Composition (`Props` & `children`)
Shared UI blocks (`Panel`, `PageHeader`, `Field`, `ActionForm`, `Table`) accept `children` and named `ReactNode` props (`action`, `meta`, `footer`, `error`, `hint`). This guarantees consistent layout and styling across every screen without duplicating HTML/CSS.

#### 7. Resetting Inputs with the `key` Prop
In `ticket-filters.tsx`, `ticket-actions.tsx`, `comment-form.tsx`, and `app-shell.tsx`, uncontrolled inputs use `defaultValue` paired with a `key` (such as `key={JSON.stringify(current)}` or `key={ticket.priority}`). Whenever filters are cleared or a ticket status updates on the server, changing `key` instructs React to mount a fresh input with the updated default value.

---

## 5. Likely React Viva Questions & Crisp Answers

**1. Where is React in this project if you built it with Next.js?**  
Next.js is built on top of React 19. Every route page, layout, form, table, badge, and chart in `apps/nextjs-app` is a React component written in TSX.

**2. What is the difference between Server Components and `"use client"` Client Components in your app?**  
Server Components (default) run on the server, fetch database rows directly, and send clean HTML with zero component JavaScript to the browser. Client Components (`"use client"`) run in the browser and are used only where interactivity, React hooks (`useState`, `useEffect`, `useRef`, `useActionState`), or browser chart libraries (Recharts) are needed.

**3. Why did you use `useActionState` and `useFormStatus` instead of writing `fetch()` inside `useEffect` or `onSubmit`?**  
`useActionState` binds forms straight to Server Actions and automatically manages error/success responses and field validation errors. `useFormStatus` lets child submit buttons read the form's `pending` state to disable clicks during submission with very little boilerplate.

**4. Why use `useRef` instead of `useState` for the top search input in `AppShell`?**  
We only need the search value when the user presses Enter or presses `/` to focus the box. Using `useRef` avoids re-rendering the entire navigation bar on every single keystroke.

**5. What happens if you forget the cleanup function inside `useEffect`?**  
In `AppShell`, `useEffect` attaches `keydown` and `mousedown` events to `window`. Without returning `removeEventListener` in the cleanup function, navigating or re-rendering in React Strict Mode would attach duplicate listeners and leak memory.

**6. How does React reuse code across so many pages without copying UI?**  
Common layout shells (`AuthShell`, `AppShell`), structural primitives (`Panel`, `PageHeader`, `StatStrip`, `Table`, `Badge`), and form wrappers (`ActionForm`, `Field`, `SubmitButton`) are built as small typed React components accepting props and `children`.

**7. Why didn't you install Redux or Zustand?**  
Database state is fetched on the server per request and refreshed via `revalidatePath()` after mutations. Client-side state is small and local (menu toggles, selected dropdowns, form responses), so React's built-in `useState`, `useRef`, and `useActionState` handle everything cleanly.
