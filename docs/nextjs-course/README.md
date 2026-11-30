# Next.js course: building the App Router application

This course walks through `apps/nextjs-app`, the original full-stack
implementation of the campus operations product. It is written for someone who
knows React basics and wants to see how server components, server actions,
cookie-based authentication, caching and privileged server operations fit
together in **Next.js 16**.

Every chapter maps to real files in the repository. Read them alongside the code.

## Why two apps?

The repository deliberately contains two frontends for one backend:

- `apps/nextjs-app` shows the server-first approach: App Router server
  components, server actions, cookie sessions via `@supabase/ssr`, and
  privileged operations using the service-role key.
- `apps/react-app` shows the client-first approach: a Vite bundle, React Router,
  a Supabase JS client, and explicit loading/error states.

There is no shared component package. The duplication is intentional: each app
is a self-contained example of its framework, and neither can break the other.

## Chapters

1. [Project setup](01-project-setup.md) — Next.js 16, TypeScript, Tailwind 4,
   `proxy.ts`, security headers, env vars
2. [Routing and authentication](02-routing-and-auth.md) — App Router groups,
   `proxy.ts`, cookie sessions, `requireUser`, `requireRole`
3. [Data access](03-data-access.md) — server/browser/admin Supabase clients,
   `React.cache`, parallel server queries
4. [Tickets and workflow](04-tickets-and-workflow.md) — URL search params,
   `generateMetadata`, server actions, SLA calculation
5. [Forms and validation](05-forms-and-validation.md) — `useActionState`,
   `useFormStatus`, Zod, `ActionForm`, field errors
6. [Analytics and charts](06-analytics-and-charts.md) — server aggregation,
   Recharts client islands, network RPCs, quality bands
7. [Admin and security](07-admin-and-security.md) — service-role account
   creation, banning, `admin_update_user` RPC, RLS
8. [Build and deploy](08-build-and-deploy.md) — typecheck, lint, production
   build, QA scripts, Vercel deployment

## The application at a glance

```
apps/nextjs-app/
├── proxy.ts                 # session refresh + route protection
├── next.config.ts           # security headers + Tailwind Turbopack loader
├── app/
│   ├── layout.tsx           # root HTML shell + metadata template
│   ├── globals.css          # Tailwind 4 import and design tokens
│   ├── page.tsx             # root redirect (/setup, /login, or /dashboard)
│   ├── (auth)/              # login, register, auth server actions
│   ├── (app)/               # authenticated routes, loading/error boundaries
│   │   ├── layout.tsx       # force-dynamic + requireUser + AppShell
│   │   ├── dashboard/
│   │   ├── tickets/         # list, [id], new, actions.ts
│   │   ├── escalations/
│   │   ├── analytics/
│   │   ├── network/         # overview, report, actions.ts
│   │   ├── profile/
│   │   └── admin/           # users, departments, sla
│   ├── auth/callback/       # OAuth / email confirmation code exchange
│   ├── account-disabled/    # inactive profile landing page
│   └── setup/               # unconfigured Supabase instructions
├── components/
│   ├── admin/               # client forms for users, departments, routing, SLA
│   ├── auth/                # login and registration forms
│   ├── charts/              # "use client" Recharts wrappers
│   ├── layout/              # AppShell, AuthShell
│   ├── network/             # MeasurementForm
│   ├── profile/             # ProfileForm
│   ├── tickets/             # TicketTable, TicketFilters, ActivityFeed, forms
│   └── ui/                  # Button, Badge, Panel, Table, Field, ActionForm
├── lib/
│   ├── auth/session.ts      # getSession (React.cache), requireUser, requireRole
│   ├── domain/              # SLA, ticket status, network quality bands
│   ├── queries/             # server-only database reads
│   ├── server/errors.ts     # Postgres error code mapping
│   ├── supabase/            # server, client, proxy, and admin clients
│   └── validation/          # Zod schemas and FormData helpers
└── scripts/                 # user seeding and live QA assertions
```

## Running it

```powershell
cd apps/nextjs-app
npm install
npm run dev
```

Open http://localhost:3000. The app needs `NEXT_PUBLIC_SUPABASE_URL` and
`NEXT_PUBLIC_SUPABASE_ANON_KEY` in `.env.local`; without them it redirects to
`/setup` instead of a broken login form. `SUPABASE_SERVICE_ROLE_KEY` enables
admin account creation, email listings, and auth bans.

## What you should be able to do afterwards

- Structure a Next.js 16 App Router project with route groups and `proxy.ts`
- Keep cookie-based Supabase sessions refreshed across proxy, server
  components, and server actions
- Deduplicate per-request auth and database reads with `React.cache`
- Build progressive-enhancement-friendly mutations with `useActionState`,
  `ActionForm`, and `revalidatePath`
- Keep client components minimal (forms, interactive drawers, and Recharts)
  while rendering data-heavy pages on the server
- Safely isolate `SUPABASE_SERVICE_ROLE_KEY` to server actions, server queries,
  and CLI scripts

Start with [Project setup](01-project-setup.md).
