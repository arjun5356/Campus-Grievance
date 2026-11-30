# 2. Routing and authentication

In Next.js App Router, routing and authentication happen across three layers:

1. **`proxy.ts`** refreshes the Supabase auth cookie and performs fast
   unauthenticated redirects.
2. **Server Components and `lib/auth/session.ts`** verify the user and their
   active profile before rendering any protected page.
3. **Database RLS** remains the true security boundary for every query.

## Route groups and layouts

`app/` uses route groups (parenthesized folders that do not appear in the URL)
to separate public auth pages from the authenticated application:

```
app/
├── page.tsx                  # / -> redirects to /setup, /login, or /dashboard
├── setup/page.tsx            # /setup -> instructions when env vars are missing
├── account-disabled/page.tsx # /account-disabled -> inactive profile screen
├── auth/callback/route.ts    # /auth/callback -> exchanges email confirmation code
├── (auth)/
│   ├── login/page.tsx        # /login
│   ├── register/page.tsx     # /register
│   └── actions.ts            # signIn, signUp, signOut
└── (app)/
    ├── layout.tsx            # force-dynamic + requireUser() + AppShell
    ├── loading.tsx           # route-level skeleton while server components fetch
    ├── error.tsx             # route-level error boundary with Retry button
    ├── dashboard/page.tsx
    ├── tickets/
    │   ├── page.tsx          # /tickets
    │   ├── new/page.tsx      # /tickets/new
    │   ├── [id]/page.tsx     # /tickets/[id]
    │   └── actions.ts
    ├── escalations/page.tsx
    ├── analytics/page.tsx
    ├── network/
    │   ├── page.tsx
    │   ├── report/page.tsx
    │   └── actions.ts
    ├── profile/
    │   ├── page.tsx
    │   └── actions.ts
    └── admin/
        ├── users/
        ├── departments/
        └── sla/
```

### Why `force-dynamic` is on `(app)/layout.tsx`

```tsx
// app/(app)/layout.tsx
export const dynamic = "force-dynamic";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { profile } = await requireUser();

  return (
    <AppShell
      profile={profile}
      departmentName={profile.department?.name ?? null}
    >
      {children}
    </AppShell>
  );
}
```

Every route under `(app)` depends on request cookies and RLS-scoped data.
Setting `export const dynamic = "force-dynamic"` at the layout level guarantees
Next.js never statically caches user-specific HTML at build time.

## Session refresh in `proxy.ts`

Server Components cannot write HTTP cookies during render. When a Supabase JWT
expires and needs refreshing, `@supabase/ssr` relies on `proxy.ts` (running
before the route renders) to read the request cookies, verify the JWT via
`getClaims()`, and write refreshed cookies onto both the forwarded request and
the outgoing response.

`lib/supabase/proxy.ts` also handles coarse route protection:

```ts
const PROTECTED_PREFIXES = [
  "/dashboard",
  "/tickets",
  "/network",
  "/analytics",
  "/escalations",
  "/profile",
  "/admin",
];
```

- If `!url || !anonKey`, it passes through immediately so `/setup` remains
  reachable.
- If `!isAuthenticated` (`!claimsData?.claims?.sub`) and the path matches
  `PROTECTED_PREFIXES`, it redirects to `/login?next=<pathname>`.
- If `isAuthenticated` and the path is `/login` or `/register`, it redirects to
  `/dashboard`.

`proxy.ts` only verifies the session via `supabase.auth.getClaims()` (verifying
asymmetric JWTs locally via JWKS and falling back to Auth server verification
only when needed); it does **not** query `profiles` or check roles. That keeps
every navigation fast and avoids duplicating database logic in the proxy layer.

## Server-side session helpers

`lib/auth/session.ts` provides the authoritative request-scoped session checks,
wrapped in `React.cache`:

```ts
export const getSession = cache(async (): Promise<SessionResult> => {
  if (!supabaseConfigured()) {
    return { configured: false, user: null, profile: null };
  }

  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;

  if (!claims?.sub) return { configured: true, user: null, profile: null };

  const { data } = await supabase
    .from("profiles")
    .select("*, department:departments(name)")
    .eq("id", claims.sub)
    .maybeSingle();

  return {
    configured: true,
    user: {
      id: claims.sub,
      email: typeof claims.email === "string" ? claims.email : null,
    },
    profile: (data as Profile | null) ?? null,
  };
});
```

Because `getSession` is wrapped in `cache()`, both `(app)/layout.tsx` and the
nested `page.tsx` can call `await requireUser()` in the same request while
executing only one `getClaims()` call and one `profiles` query.

### `requireUser` and `requireRole`

```ts
export async function requireUser() {
  const session = await getSession();

  if (!session.configured) redirect("/setup");
  if (!session.user) redirect("/login");
  if (!session.profile || !session.profile.is_active) {
    redirect("/account-disabled");
  }

  return { user: session.user, profile: session.profile };
}

export async function requireRole(roles: UserRole[]) {
  const context = await requireUser();
  if (!roles.includes(context.profile.role)) notFound();
  return context;
}
```

Two intentional details:

1. **Inactive accounts go to `/account-disabled`** instead of bouncing back to
   `/login` in a redirect loop. `/account-disabled` offers a `Sign out` button.
2. **Unauthorized roles get `notFound()` (404)** rather than a "403 Forbidden"
   or redirect. Returning 404 reveals nothing about whether an admin route or
   record exists, matching how RLS hides inaccessible rows.

Pages compose these guards cleanly:

- `NewTicketPage`: `await requireRole(["student", "staff"])`
- `AnalyticsPage` & `EscalationsPage`: `await requireStaffOrAdmin()`
- `Admin*Page` & admin server actions: `await requireAdmin()`

## Auth server actions and callback

`app/(auth)/actions.ts` implements `signIn`, `signUp`, and `signOut` as Server
Actions:

- **`signIn`**: validates with `loginSchema`, calls `signInWithPassword`, and
  checks `profiles.is_active` right away. If inactive, it signs out immediately
  and returns an error instead of letting the user hit `/account-disabled`. It
  then redirects to `safeNext(formData.get("next"))`, which rejects open
  redirects (`//evil.com`, backslashes, or non-`/` paths).
- **`signUp`**: validates with `registerSchema`, optionally checks
  `ALLOWED_EMAIL_DOMAIN`, passes `emailRedirectTo: "${origin}/auth/callback"`
  from the `Origin` request header, and either redirects to `/dashboard` (when
  email confirmation is disabled and a session is returned) or shows a
  confirmation notice.
- **`signOut`**: calls `supabase.auth.signOut()` and redirects to `/login`.

`app/auth/callback/route.ts` handles the PKCE `code` parameter from email
confirmation links via `supabase.auth.exchangeCodeForSession(code)` and
redirects safely to `next` or `/login?message=...` on failure.

## Navigation shell

`components/layout/app-shell.tsx` is a `"use client"` component only because it
uses `usePathname()` to highlight the active link and `useState` for the mobile
drawer. Its navigation items are keyed by `profile.role`:

| Student | Staff | Admin |
| --- | --- | --- |
| Dashboard | Dashboard | Dashboard |
| My tickets | Department tickets | All tickets |
| Network health | Escalations | Escalations |
| Profile | Department analytics | Analytics |
| | Network health | Network health |
| | Profile | *Administration* |
| | | Users |
| | | Departments |
| | | SLA policies |
| | | Profile |

Notice that `AppShell` receives `profile` and `departmentName` as props from
`(app)/layout.tsx` (a Server Component), so there is no client-side auth
bootstrapping spinner or redirect race.

Next: [Data access](03-data-access.md).
