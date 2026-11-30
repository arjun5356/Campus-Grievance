# 8. Build and deploy

The React app is a static bundle. There is no Node process in production, which
makes deployment simple — and makes bundle hygiene critical, because anything
included is public.

## Local checks

Run all three before deploying:

```powershell
cd apps/react-app
npm run typecheck
npm run lint
npm run build
```

`npm run build` already runs `tsc --noEmit`, so the typecheck step is redundant
locally, but CI often runs them separately for clearer failure output.

The build output:

```
dist/index.html                  0.62 kB │ gzip:   0.38 kB
dist/assets/index-*.css         24.52 kB │ gzip:   5.52 kB
dist/assets/index-*.js       1,163.71 kB │ gzip: 329.15 kB
```

The JavaScript bundle is large because Supabase, Recharts, Zod and the full
route tree are in one chunk. Vite warns about chunks over 500 kB. That warning
is a real optimization opportunity, not an error.

### Reducing the bundle

If this were a production concern, the first steps would be:

1. `React.lazy()` plus `Suspense` for the admin pages, analytics and network
   screens. Most sessions never open them.
2. Import Recharts modules individually, or replace the two or three chart types
   with a smaller library.
3. Split the vendor chunk with `build.rolldownOptions.output.codeSplitting`.

The app keeps a single chunk deliberately: for a course comparison, one file is
easier to inspect, and the gzip size (~329 kB) is acceptable for an internal
tool on a campus network. The warning is documented rather than hidden.

## Preview the production build

```powershell
npm run preview
```

This serves `dist/` on port 5173 with the same strict-port behavior. It is the
closest local equivalent to the deployed app, including the SPA fallback.

## SPA routing

React Router uses the History API, so `/tickets/abc` is a real URL with no file
behind it. The host must serve `index.html` for unknown paths, otherwise a
refresh on a deep link returns 404.

On Vercel, `apps/react-app/vercel.json` commits the SPA rewrite explicitly
alongside the Vite framework preset:

```json
{
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
}
```

Do not put this rewrite in front of `/assets/*` in a way that shadows real
files; Vercel checks the filesystem first, so the standard rewrite is safe.

## Deploying to Vercel

Create a **second** Vercel project from the same repository. Do not reuse the
Next.js project.

| Setting | Value |
| --- | --- |
| Root directory | `apps/react-app` |
| Framework preset | Vite |
| Build command | `npm run build` |
| Output directory | `dist` |
| Install command | `npm install` |
| Node version | 20 or newer |

Environment variables (Production, Preview and Development):

```
VITE_SUPABASE_URL=https://<project>.supabase.co
VITE_SUPABASE_ANON_KEY=<publishable key>
```

Never add `SUPABASE_SERVICE_ROLE_KEY`, `VITE_SUPABASE_SERVICE_ROLE_KEY` or any
secret to this project. Vercel exposes `VITE_` variables to the build, and the
build inlines them into public JavaScript.

### Supabase auth settings

In the Supabase dashboard, under **Authentication → URL Configuration**:

- **Site URL**: the primary production URL (for example,
  `https://campus-grievance.vercel.app` if Next.js is primary, or your React
  Vercel URL if deployed standalone)
- **Redirect URLs**: add your React origin, `http://localhost:5173` for local
  development, and `https://campus-grievance.vercel.app` (plus
  `/auth/callback` and `http://localhost:3000`) when sharing the Supabase
  project with the Next.js app.

Email confirmation links and password recovery redirects must be allow-listed,
or Supabase will refuse to send the user back to the app.

If both apps are deployed, list all four origins (two production, two local).
Supabase accepts multiple redirect URLs.

### Email confirmation

Self-registration depends on the project's email settings:

- **Confirm email disabled** — `signUp` returns a session immediately; the user
  lands on the dashboard.
- **Confirm email enabled** — `signUp` returns no session; the app tells the
  user to check their inbox. The link must point at an allow-listed URL.

Supabase's built-in SMTP has a low rate limit. Repeated test signups can produce
`email rate limit exceeded`. Fix it by configuring custom SMTP, disabling
confirmation for a demo, or waiting for the limit to reset. This is project
configuration, not application code.

## Verifying the deployed bundle

After deploying, confirm the secret rule still holds:

```powershell
# 1. Build locally.
npm run build

# 2. Search for the service-role key value (do not print it).
$service = (Get-Content ..\nextjs-app\.env.local |
  Select-String '^SUPABASE_SERVICE_ROLE_KEY=').Line.Split('=', 2)[1].Trim()

Get-ChildItem -Recurse dist -File |
  ForEach-Object {
    if ((Get-Content -Raw $_.FullName) -like "*$service*") { "LEAK: $($_.Name)" }
  }

# 3. Search for the role name.
Get-ChildItem -Recurse dist -File | Select-String 'service_role' -SimpleMatch
```

Both should produce no output. Repeat the check against the deployed assets by
searching the browser's loaded JavaScript for `service_role`; it should not
appear.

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

They share the Supabase project, so:

- sign in to both with the same account;
- create a ticket in React, see it in Next.js (subject to role visibility);
- resolve it in Next.js, see the new status in React after a refresh;
- internal notes written in either app are hidden from students in both.

Sessions are independent: Next.js stores cookies through `@supabase/ssr`, React
stores a session in `localStorage`. Signing out of one does not sign out of the
other. That is expected for two separate applications.

## Deployment checklist

- [ ] Migrations applied to the Supabase project
- [ ] `supabase/seed.sql` loaded (departments, categories, locations, SLA)
- [ ] At least one admin account exists
- [ ] Vercel project root is `apps/react-app`
- [ ] Only the two `VITE_` variables are set
- [ ] Output directory is `dist`
- [ ] SPA rewrite serves `index.html`
- [ ] Supabase Site URL and redirect URLs include the deployment
- [ ] `npm run build` passes locally
- [ ] Bundle scan finds no service-role key and no `service_role` literal
- [ ] Login, ticket creation, ticket detail and network report work in production

## What this app does not do

Being explicit about scope prevents surprises:

- No password reset UI. Administrators reset passwords in Supabase.
- No account creation in the admin area. Use Next.js or the seed script.
- No file attachments, email notifications or realtime subscriptions.
- No offline mode or background sync.
- No server-side rendering, so link previews and first paint are limited to the
  static shell.

These are deliberate boundaries of the MVP, not hidden failures.
