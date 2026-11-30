# React course: building the Vite application

This course walks through `apps/react-app`, a complete single-page
implementation of the campus operations product. It is written for someone who
knows React basics and wants to see how routing, authentication, data access,
forms and charts fit together **without a framework**.

Every chapter maps to real files in the repository. Read them alongside the code.

## Why a second app?

The repository deliberately contains two frontends for one backend:

- `apps/nextjs-app` shows the server-first approach: server components, server
  actions, cookie sessions and privileged operations.
- `apps/react-app` shows the client-first approach: a Vite bundle, React Router,
  a Supabase JS client and explicit loading/error states.

There is no shared component package. The duplication is intentional: each app
is a self-contained example of its framework, and neither can break the other.

## Chapters

1. [Project setup](01-project-setup.md) — Vite, TypeScript, Tailwind 4, env vars
2. [Routing and authentication](02-routing-and-auth.md) — React Router, guards,
   `AuthContext`, session persistence
3. [Data access](03-data-access.md) — Supabase client, services, `useQuery`
4. [Tickets and workflow](04-tickets-and-workflow.md) — list, detail, actions,
   SLA calculation
5. [Forms and validation](05-forms-and-validation.md) — Zod, field errors,
   pending states
6. [Analytics and charts](06-analytics-and-charts.md) — Recharts, network
   reporting, quality bands
7. [Admin and security](07-admin-and-security.md) — admin screens, RPCs, RLS and
   the service-role rule
8. [Build and deploy](08-build-and-deploy.md) — production build, bundle checks,
   Vercel

## The application at a glance

```
src/
├── main.tsx                 # createRoot, BrowserRouter, AuthProvider
├── App.tsx                  # route table and role guards
├── index.css                # Tailwind import and design tokens
├── components/
│   ├── common/              # Button, Badge, Panel, Table, Charts, Pagination
│   ├── layout/              # AppShell, AuthShell
│   ├── tickets/             # TicketTable, TicketFilters, ActivityFeed, CommentForm
│   └── ProtectedRoute.tsx
├── context/
│   ├── auth-context.ts      # context object + useAuth hook
│   └── AuthContext.tsx      # provider implementation
├── hooks/
│   ├── useQuery.ts          # small fetch/refetch hook
│   ├── queries.ts           # typed query hooks per screen
│   └── usePageTitle.ts
├── pages/                   # one component per route, admin/ subfolder
├── services/                # all Supabase reads and writes
├── types/index.ts           # database-shaped TypeScript types
└── utils/                   # domain rules, formatting, validation
```

## Running it

```powershell
cd apps/react-app
npm install
npm run dev
```

Open http://localhost:5173. The app needs `VITE_SUPABASE_URL` and
`VITE_SUPABASE_ANON_KEY` in `.env.local`; without them it renders a setup screen
instead of a broken login form.

## What you should be able to do afterwards

- Scaffold a typed Vite app with path aliases and Tailwind 4
- Protect routes by authentication and role
- Keep a Supabase session in sync with React state
- Separate data access (services) from UI (pages) and caching (hooks)
- Implement optimistic-feeling forms with validation and pending states
- Render accessible charts and data tables
- Explain why a service-role key must never appear in a Vite env file

Start with [Project setup](01-project-setup.md).
