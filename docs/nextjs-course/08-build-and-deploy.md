# 8. Build and deploy

The Next.js app runs a Node.js server runtime in production (or Vercel's
serverless/edge runtime) to execute `proxy.ts`, Server Components, and Server
Actions.

## Local checks

Run typechecking, linting, and the production build before deploying:

```powershell
cd apps/nextjs-app
npm run typecheck
npm run lint
npm run build
```

Unlike Vite, `next build` runs Next.js bundling and route analysis; running
`npm run typecheck` (`tsc --noEmit`) and `npm run lint` (`eslint`) separately
catches TypeScript and ESLint issues cleanly.

To test the production build locally:

```powershell
npm run start
```

This serves the compiled `.next` output on `http://localhost:3000`.

## Seeding and QA scripts

`apps/nextjs-app/scripts/` includes four Node scripts powered by
`--env-file=.env.local` and `SUPABASE_SERVICE_ROLE_KEY`:

| Script | Command | Purpose |
| --- | --- | --- |
| `create-users.mjs` | `npm run seed:users` | Create/refresh the initial admin, staff, and QA accounts |
| `qa-seed.mjs` | `npm run qa:seed` | Seed QA tickets and network measurements |
| `qa-e2e.mjs` | `npm run qa:e2e` | Run 66 end-to-end assertions against the live Supabase project |
| `qa-cleanup.mjs` | `npm run qa:cleanup` | Remove QA tickets and measurements |

To bootstrap the very first administrator on a fresh Supabase project:

```powershell
cd apps/nextjs-app
npm run seed:users -- --email admin@college.edu --password "ChangeMe123!" --name "Registrar" --role admin
```

## Deploying to Vercel

Create a dedicated Vercel project for the Next.js app (separate from
`apps/react-app`):

| Setting | Value |
| --- | --- |
| Root directory | `apps/nextjs-app` |
| Framework preset | Next.js |
| Build command | `npm run build` |
| Install command | `npm install` |
| Node version | 20 or newer |

Configure all environment variables in Vercel (select **Production & Preview** in
Vercel's Environment dropdown):

```
NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<publishable key>
SUPABASE_SERVICE_ROLE_KEY=<service-role key>
ALLOWED_EMAIL_DOMAIN=<optional domain, e.g. college.edu>
```

`SUPABASE_SERVICE_ROLE_KEY` and `ALLOWED_EMAIL_DOMAIN` stay server-only because
they do not have the `NEXT_PUBLIC_` prefix.

### Supabase auth settings

In the Supabase dashboard, under **Authentication → URL Configuration**:

- **Site URL**: the Next.js production URL (`https://campus-grievance.vercel.app`)
- **Redirect URLs**: add `https://campus-grievance.vercel.app`,
  `https://campus-grievance.vercel.app/auth/callback`,
  `https://campus-grievance-*.vercel.app/**` (optional for preview deploys),
  `http://localhost:3000`, `http://localhost:3000/auth/callback`, plus the React
  app origins if both apps share the Supabase project.

`signUp` passes `emailRedirectTo: "${origin}/auth/callback"`, so `/auth/callback`
must be allow-listed for email confirmation links to exchange the PKCE code.

## Running both apps together

From two terminals:

```powershell
# Terminal 1
cd apps/nextjs-app
npm run dev          # http://localhost:3000

# Terminal 2
cd apps/react-app
npm run dev          # http://localhost:5173
```

Because both apps point to the same Supabase project:

- you can sign in to both with the same account;
- a ticket created in Next.js appears in React (subject to RLS) and vice versa;
- internal staff notes written in either app remain hidden from students in both.

Sessions remain independent: Next.js stores auth tokens in HTTP cookies via
`@supabase/ssr`, while the React SPA stores its session in `localStorage`.

## Deployment checklist

- [ ] Migrations applied to the Supabase project (`20260101000000` through `20260101000300`)
- [ ] `supabase/seed.sql` loaded (departments, categories, locations, SLA policies)
- [ ] At least one admin account created via `npm run seed:users`
- [ ] Vercel project root directory set to `apps/nextjs-app`
- [ ] All four env variables configured (`SUPABASE_SERVICE_ROLE_KEY` without `NEXT_PUBLIC_`)
- [ ] Supabase Site URL and `/auth/callback` redirect URLs allow-listed
- [ ] `npm run typecheck`, `npm run lint`, and `npm run build` pass locally
- [ ] `npm run qa:e2e` passes against the target Supabase project

## What this app does not do

Being explicit about scope prevents surprises:

- No password reset or "forgot password" UI. Administrators reset passwords in
  the Supabase dashboard.
- No file attachments, email notifications, or realtime subscriptions.
- No offline mode or background sync.

These are deliberate boundaries of the MVP, not hidden failures.
