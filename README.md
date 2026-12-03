# Campus Operations

A campus complaint and service-desk system for one institution. Students report
maintenance, IT, hostel, network and academic issues; department staff work the
queue against an SLA; administrators manage routing, accounts and escalation.

- **Stack:** Next.js 16 App Router, React 19, plain JavaScript (`.js` + `.jsx`), Tailwind CSS 4, Zod, Recharts, `@supabase/ssr`
- **Live URL:** <https://campus-grievance.vercel.app> (local: <http://localhost:3000>)
- **Database:** Supabase PostgreSQL with triggers, RPCs, and Row-Level Security

## Repository layout

```text
.
├── apps/
│   └── nextjs-app/              # Single full-stack Next.js + React JS/JSX app
│       ├── app/                 # Next.js App Router pages, layouts, server actions (.js)
│       ├── react/
│       │   ├── views/           # Page-level React screen views (.jsx)
│       │   └── components/      # Reusable UI, layout shells, forms, charts (.jsx)
│       ├── lib/                 # Supabase clients, queries, domain rules, Zod validation (.js)
│       ├── scripts/             # Account seeding and QA scripts (.mjs)
│       ├── public/
│       ├── jsconfig.json        # Path alias (@/*)
│       ├── next.config.mjs      # Next.js config, headers, staleTimes
│       ├── eslint.config.mjs    # ESLint (eslint-config-next/core-web-vitals)
│       └── proxy.js             # Session refresh + route protection
├── docs/
│   └── DATABASE.md              # Schema, triggers, RLS, RPC reference
├── supabase/
│   ├── migrations/              # Schema, RLS, functions, grants
│   ├── seed.sql                 # Seed reference data
│   └── tests/                   # SQL behaviour tests
├── PROJECT_OVERVIEW.md          # Complete project workflow & React viva guide
└── README.md
```

## Prerequisites

- Node.js 20 or newer (`npm`)
- A Supabase project with the migrations in `supabase/migrations` and `supabase/seed.sql` applied

## Quick start

Do not run `npm install` at the repository root; `apps/nextjs-app` owns its own `package.json`.

```powershell
cd apps/nextjs-app
npm install
npm run dev          # http://localhost:3000
```

### Environment file

Create `apps/nextjs-app/.env.local` from `apps/nextjs-app/.env.example`:

| Variable | Visibility | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | browser | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | browser | Publishable/anon key, protected by RLS |
| `SUPABASE_SERVICE_ROLE_KEY` | server only | Required for admin account creation, deactivation bans, and admin email listings. Never expose it. |
| `ALLOWED_EMAIL_DOMAIN` | server only | Optional self-registration college email domain restriction |

## Database setup

Apply the migrations in order via Supabase CLI or SQL Editor:

1. `20260101000000_schema.sql` — enums, tables, constraints, indexes, triggers
2. `20260101000100_rls.sql` — helper functions, column grants, and Row-Level Security policies
3. `20260101000200_functions.sql` — `admin_update_user` and network analytics RPCs
4. `20260101000300_service_role_grants.sql` — service-role privileges

Then apply `supabase/seed.sql` for departments, categories, locations, and SLA policies. See [docs/DATABASE.md](docs/DATABASE.md) for details.

## Scripts (`apps/nextjs-app`)

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server on port 3000 |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm run lint` | Run ESLint (`core-web-vitals`) |
| `npm run seed:users` | Create/refresh staff or admin accounts (`SUPABASE_SERVICE_ROLE_KEY`) |
| `npm run qa:seed` | Create/reset temporary QA accounts |
| `npm run qa:e2e` | Run 66 end-to-end Supabase/RLS/trigger assertions |
| `npm run qa:cleanup` | Delete temporary QA accounts, tickets, and measurements |

## Deployment (Vercel)

- **Root directory:** `apps/nextjs-app`
- **Framework preset:** Next.js
- **Build command:** `npm run build`
- **Environment variables:** Set all required variables in Vercel (`Production & Preview`)
- **Supabase Auth URLs:** Set Site URL to `https://campus-grievance.vercel.app` and add `https://campus-grievance.vercel.app/auth/callback` (plus `http://localhost:3000` and `http://localhost:3000/auth/callback` for local development) in Supabase **Authentication -> URL Configuration**.
