# 2. Routing and authentication

Two things must be true before a page renders: the user must have a session, and
that session must map to an active profile with the right role. In this app both
checks are explicit, which makes the flow easy to follow.

## Route table

All routes live in `src/App.tsx`. They are grouped by layout and by role.

```tsx
<Routes>
  <Route path="/login" element={<LoginPage />} />
  <Route path="/register" element={<RegisterPage />} />

  <Route element={<ProtectedRoute />}>
    <Route element={<AppShell />}>
      <Route index element={<Navigate to="/dashboard" replace />} />
      <Route path="/dashboard" element={<DashboardPage />} />
      <Route path="/tickets" element={<TicketsPage />} />
      <Route path="/tickets/:id" element={<TicketDetailPage />} />
      <Route path="/network" element={<NetworkPage />} />
      <Route path="/network/report" element={<NetworkReportPage />} />
      <Route path="/profile" element={<ProfilePage />} />

      <Route element={<ProtectedRoute roles={["student", "staff"]} />}>
        <Route path="/tickets/new" element={<NewTicketPage />} />
      </Route>

      <Route element={<ProtectedRoute roles={["staff", "admin"]} />}>
        <Route path="/escalations" element={<EscalationsPage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
      </Route>

      <Route element={<ProtectedRoute roles={["admin"]} />}>
        <Route path="/admin/users" element={<AdminUsersPage />} />
        <Route path="/admin/users/:id" element={<AdminUserDetailPage />} />
        <Route path="/admin/departments" element={<AdminDepartmentsPage />} />
        <Route path="/admin/departments/:id" element={<AdminDepartmentDetailPage />} />
        <Route path="/admin/sla" element={<AdminSlaPage />} />
      </Route>
    </Route>
  </Route>

  <Route path="*" element={<NotFoundPage />} />
</Routes>
```

### Why nested `<Route element>` works

`ProtectedRoute` and `AppShell` render `<Outlet />`. A route with no `path`
contributes no URL segment; it only wraps its children. That is how a single
guard protects a whole subtree without repeating it on every page.

Nesting also composes: the inner admin guard runs after the outer session guard,
so an unauthenticated visitor is sent to `/login` rather than to `/dashboard`.

### Layout routes

- `AppShell` provides the horizontal top navigation bar, global search, and mobile drawer.
- `AuthShell` centers the login and register cards and shows the product name.
- `ProtectedRoute` is not visual, apart from loading and error states.

The index route redirects to `/dashboard`, so `/` is never a blank page.

## The auth context

`src/context/auth-context.ts` defines the contract; `AuthContext.tsx` implements
it. Splitting them avoids a fast-refresh lint warning and keeps the hook
importable without pulling in the provider component.

```ts
export interface AuthContextValue {
  session: Session | null;
  user: Session["user"] | null;
  profile: Profile | null;
  loading: boolean;
  configured: boolean;
  signIn: (email: string, password: string) => Promise<Profile>;
  refreshProfile: () => Promise<Profile | null>;
  signOut: () => Promise<void>;
}
```

`configured` is true only when both env variables exist. `App.tsx` uses it to
render `SetupPage` instead of a login form that could never work.

## Bootstrapping the session

On mount, the provider does three things:

1. Reads the persisted session with `supabase.auth.getSession()`.
2. Loads the profile row for that user.
3. Subscribes to `onAuthStateChange` for later sign-in, sign-out and token
   refresh events.

The important detail is that `onAuthStateChange` must not `await` another
Supabase call inside its callback. The client warns about deadlocks. The app
defers the profile read to the next task:

```tsx
window.setTimeout(() => {
  if (!active) return;
  void loadProfile(nextSession.user.id).finally(() => {
    if (active) setLoading(false);
  });
}, 0);
```

`active` is a closure flag cleared by the effect cleanup. Without it, a fast
unmount (StrictMode, navigation) would set state on a dead component.

## Signing in without a redirect race

The obvious implementation is `signInWithPassword()` and let the auth listener
populate state. That creates a race: the login page navigates as soon as the
promise resolves, `ProtectedRoute` renders, `profile` is still null, and the user
sees "Profile unavailable" for a frame.

The app avoids the race by returning the profile from the service and setting
both pieces of state before navigating:

```tsx
const signIn = useCallback(async (email: string, password: string) => {
  const result = await signInWithPassword(email, password);
  setProfile(result.profile);
  const { data } = await requireClient().auth.getSession();
  setSession(data.session);
  return result.profile;
}, []);
```

`LoginPage` then navigates to the `from` location, or `/dashboard` by default.
The auth listener still fires, but it now only confirms state that is already
correct.

## Guards

`ProtectedRoute` handles five cases in order:

| Condition | Result |
| --- | --- |
| `loading` | "Checking your session" panel |
| no session | redirect to `/login`, remembering `state.from` |
| session but no profile | "Profile unavailable" panel |
| profile inactive | "Account inactive" panel |
| role not allowed | redirect to `/dashboard` |

Inactive accounts get a clear message instead of a redirect loop. Even if the
UI were bypassed, every database policy starts with `is_active_user()`, so the
account would still read nothing.

Role guards are a **navigation convenience**, not the security boundary. The
database decides what a staff member can read; the router only avoids showing
them a page full of errors.

## Navigation by role

`AppShell` declares one nav list per role:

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

The top navigation bar uses `NavLink`, so the active route is styled
automatically. On small screens it opens a mobile drawer with a backdrop button
that closes it. The drawer state is local; no global UI store is needed.

Signing out calls `supabase.auth.signOut()`, clears local state and replaces the
history entry with `/login`, so the back button does not return to a protected
page.

## Registration

Students self-register at `/register`. The service calls
`supabase.auth.signUp()` with `full_name` in user metadata. The database trigger
`handle_new_user()` creates the profile as a **student** regardless of what the
client sends.

If email confirmation is enabled on the Supabase project, `signUp` returns no
session. `RegisterPage` detects that and tells the user to confirm their email
instead of pretending they are signed in. If confirmation is disabled, it signs
in immediately.

Common setup problem: repeated test registrations can hit Supabase's built-in
email rate limit. That is a project setting (disable "Confirm email", configure
custom SMTP, or wait for the limit to reset), not an application bug.

## Titles

`usePageTitle(title)` sets `document.title` in an effect and restores nothing on
unmount, because the next page sets its own title immediately. Detail pages pass
loaded data (`ticket.data?.title`), so the title updates when the fetch resolves.

Next: [Data access](03-data-access.md).
