# Campus Operations

A campus complaint and service-desk system for one institution. Students report
maintenance, IT, hostel, network and academic issues; department staff work the
queue against an SLA; administrators manage routing, accounts and escalation.

The repository contains **two independent frontend applications** built on the
same Supabase project:

| Application | Stack | URL | Purpose |
| --- | --- | --- | --- |
| `apps/nextjs-app` | Next.js 16 App Router, React 19, Tailwind 4, `@supabase/ssr` | https://campus-grievance.vercel.app (local: http://localhost:3000) | Original full-stack implementation. Server components, server actions, cookie sessions, privileged account creation. |
| `apps/react-app` | Vite, React 19, React Router 7, Tailwind 4, `@supabase/supabase-js` | http://localhost:5173 | Client-side SPA reimplementation of the same product, for comparing frameworks. |

Both apps talk to the **same database, auth users and RLS policies**. A ticket
created in one application is visible in the other. Neither app imports code
from the other, and there is no shared frontend package.

## Repository layout

```
.
├── apps/
│   ├── nextjs-app/            # Next.js application (own package.json, env, build)
│   │   ├── app/               # App Router routes, layouts, server actions
│   │   ├── components/        # UI, tickets, admin, charts
│   │   ├── lib/               # Supabase clients, queries, domain, validation
│   │   ├── scripts/           # account seeding and QA scripts
│   │   ├── public/
│   │   └── proxy.ts           # session refresh + route protection
│   └── react-app/             # Vite SPA (own package.json, env, build)
│       └── src/
│           ├── components/    # layout, common UI, ticket widgets
│           ├── context/       # auth provider
│           ├── hooks/         # query hooks
│           ├── pages/         # route components, including admin/*
│           ├── services/      # Supabase reads and writes
│           └── utils/         # domain rules, formatting, validation
├── docs/
│   ├── DATABASE.md            # schema, triggers, RLS, RPC reference
│   ├── nextjs-course/         # course notes for the Next.js implementation
│   └── react-course/          # course notes for the Vite implementation
├── supabase/
│   ├── migrations/            # schema, RLS, functions, grants
│   ├── seed.sql               # reference data
│   └── tests/                 # SQL behaviour tests
└── README.md
```

## Prerequisites

- Node.js 20 or newer (npm is the only supported package manager here)
- A Supabase project with the migrations in `supabase/migrations` applied
- Two terminals, or two background processes, for the simultaneous dev servers

## Quick start

Each application installs and runs on its own. Do not run `npm install` at the
repository root; there is no root `package.json` by design.

### 1. Next.js application

```powershell
cd apps/nextjs-app
npm install
npm run dev          # http://localhost:3000
```

### 2. React application

```powershell
cd apps/react-app
npm install
npm run dev          # http://localhost:5173
```

Both can run at the same time. They use different ports, different cookie or
storage mechanisms and separate build output directories.

### 3. Environment files

Create `apps/nextjs-app/.env.local` from `apps/nextjs-app/.env.example`:

| Variable | Visibility | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | browser | Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | browser | Publishable/anon key, protected by RLS |
| `SUPABASE_SERVICE_ROLE_KEY` | server only | Required for account creation, deactivation bans and admin email listings. Never expose it. |
| `ALLOWED_EMAIL_DOMAIN` | server only | Optional self-registration domain restriction |

Create `apps/react-app/.env.local` from `apps/react-app/.env.example`:

| Variable | Visibility | Notes |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | browser | Same project URL |
| `VITE_SUPABASE_ANON_KEY` | browser | Same publishable/anon key |

The React app deliberately has **no service-role variable**. Every Vite
variable is inlined into the browser bundle, so a service-role key there would
be a full database compromise. Admin account creation is therefore done in the
Next.js app or with the seed script, not in the React app.

Vite reads env files at startup. Restart `npm run dev` after changing
`apps/react-app/.env.local`.

## Database setup

The migrations are ordered:

1. `20260101000000_schema.sql` — enums, tables, constraints, indexes, triggers
2. `20260101000100_rls.sql` — helper functions, grants and row level security
3. `20260101000200_functions.sql` — `admin_update_user` and network RPCs
4. `20260101000300_service_role_grants.sql` — server-only privileges

Apply them with the Supabase CLI against your own project, or paste them into
the SQL editor in order. Then load `supabase/seed.sql` for departments,
categories, locations and SLA policies.

See [docs/DATABASE.md](docs/DATABASE.md) for the full schema, policy matrix and
function reference.

## Accounts and roles

| Role | Sees | Can do |
| --- | --- | --- |
| Student | Own tickets, own network reports | Create tickets and network measurements, comment publicly, confirm resolution, reopen |
| Staff | Tickets in their department, department network data | Claim, start, resolve, assign within department, change priority, comment internally |
| Admin | Everything | Triage departments, manage users, departments, category routing and SLA policies, administrative status changes |

Students self-register from either app. Staff and administrator accounts are
created server-side:

```powershell
cd apps/nextjs-app
npm run seed:users
```

or through the Next.js admin console. The React admin screens can edit an
existing account's role, department and active status through the
`admin_update_user` RPC, but cannot create auth accounts.

## Security model

- RLS is enabled on every table and is the only authorization boundary. The
  frontend never decides access on its own.
- `tickets`, `ticket_comments`, `ticket_events` and `network_measurements`
  policies derive visibility from `auth.uid()`, the caller's role and department.
- Internal comments are filtered by policy; students cannot read or write them.
- `profiles_update_self` only grants `full_name` and `roll_number`, so a user
  cannot promote themselves or change their department.
- Inactive profiles fail `is_active_user()`, which every policy requires.
- Ticket numbers, routing, SLA snapshots, status transitions and the audit trail
  are written by database triggers, not by client code.
- The service-role key exists only in `apps/nextjs-app/.env.local` and server
  modules. React bundles are scanned to confirm it is absent.

## Scripts

Next.js (`apps/nextjs-app`):

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server on 3000 |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript, no emit |
| `npm run seed:users` | Create/refresh QA and staff accounts (service role) |
| `npm run qa:seed` | Seed QA tickets and measurements |
| `npm run qa:e2e` | End-to-end assertions against the live project |
| `npm run qa:cleanup` | Remove QA tickets and measurements |

React (`apps/react-app`):

| Command | Purpose |
| --- | --- |
| `npm run dev` | Vite dev server on 5173 |
| `npm run build` | Typecheck and production build to `dist/` |
| `npm run preview` | Preview the production build on 5173 |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript, no emit |

## Deployment

Both apps deploy to Vercel as **two separate projects** from the same
repository, each with its own root directory.

### Next.js project

- Live URL: <https://campus-grievance.vercel.app>
- Root directory: `apps/nextjs-app`
- Framework preset: Next.js
- Build command: `npm run build`
- Env: all four variables from the Next.js env table (set on **Production & Preview**)
- Auth URLs: set **Site URL** to `https://campus-grievance.vercel.app` and add `https://campus-grievance.vercel.app/auth/callback` (plus `http://localhost:3000` and `http://localhost:3000/auth/callback` for local development) in Supabase **Authentication → URL Configuration**

### React project

- Root directory: `apps/react-app`
- Framework preset: Vite
- Build command: `npm run build`
- Output directory: `dist`
- Env: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
- SPA routing: `apps/react-app/vercel.json` rewrites all paths to `/index.html`

Because the SPA uses hash-free routes, the host must serve `index.html` for
unknown paths. `apps/react-app/vercel.json` (alongside the Vite preset's SPA
handling) covers this on Vercel.

Both projects share one Supabase project, so a single set of migrations and one
set of users serve both deployments.

## Verification

The repository was verified with:

- `npm run typecheck`, `npm run lint` and `npm run build` in both apps
- SQL behaviour tests on a scratch PostgreSQL instance
- `npm run qa:e2e` against the live Supabase project (66 assertions)
- A bundle scan confirming the service-role key and the literal `service_role`
  never appear in the React production output
- Simultaneous dev servers on 3000 and 5173, with a ticket created in one app
  visible in the other

## Documentation

- [Database reference](docs/DATABASE.md)
- [React course](docs/react-course/README.md) — Vite, React Router, Supabase JS,
  hooks, forms and charts
- [Next.js course](docs/nextjs-course/README.md) — App Router, server
  components, server actions, cookie auth and caching
