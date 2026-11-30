# 7. Admin and security

Because Next.js has a trusted server runtime, the Next.js admin console can
perform privileged operations that are intentionally impossible in the Vite SPA
— specifically **creating staff/admin accounts**, **reading email addresses from
`auth.users`**, and **banning deactivated auth accounts** — while still keeping
Postgres RLS as the primary data boundary.

## What admins can do

| Screen | Route | Operations |
| --- | --- | --- |
| Users | `/admin/users` | Create staff/admin accounts, view emails (when service key is set), view role counts |
| User detail | `/admin/users/[id]` | Change role, department, and active status; ban/unban auth user |
| Departments | `/admin/departments` | Create departments, view active staff counts, edit category default routing |
| Department detail | `/admin/departments/[id]` | Edit department details, view routed categories and department staff |
| SLA policies | `/admin/sla` | Edit resolution hours (1–720h) per category and priority |

Every admin page calls `await requireAdmin()`, and every admin Server Action
re-checks `await requireAdmin()` at the top of the function. Never rely on the
page guard alone: Server Actions are public HTTP POST endpoints and must
authorize every call themselves.

## Users and the service-role client

### Listing users with emails

`listProfiles()` in `lib/queries/admin.ts` reads `profiles` with the
cookie-scoped server client, then optionally uses `createAdminClient()` to
page through `admin.auth.admin.listUsers({ page, perPage: 1000 })` and attach
each user's email address.

If `SUPABASE_SERVICE_ROLE_KEY` is missing, `createAdminClient()` returns
`null`, `emailAvailable` is `false`, and `AdminUsersPage` informs the admin
that email addresses are hidden while keeping role and status edits functional.

### Creating staff and administrator accounts

Students self-register at `/register`, where the `handle_new_user()` trigger
always assigns `role = 'student'`. Staff and admin accounts are created by an
admin via `createManagedUser` in `app/(app)/admin/users/actions.ts`:

1. Validate with `adminUserSchema` and ensure `role === "staff"` has a
   `department_id`.
2. Require `createAdminClient()` (failing with a clear `.env.local` message if
   the service-role key is missing).
3. Create the auth user with `admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name } })`.
   The auth trigger creates the initial student `profiles` row.
4. Promote the new profile via `supabase.rpc("admin_update_user", ...)` using
   the signed-in admin's cookie-scoped client.
5. If step 4 fails, clean up by calling `admin.auth.admin.deleteUser(created.user.id)`
   so no orphaned auth account is left behind.
6. `revalidatePath("/admin/users")` and `redirect("/admin/users/${created.user.id}")`.

### Updating users and auth bans

`updateManagedUser` validates with `adminUserUpdateSchema`, prevents self-demotion
or self-deactivation, and calls the `admin_update_user` RPC:

```ts
const { error } = await supabase.rpc("admin_update_user", {
  p_profile_id: parsed.data.profile_id,
  p_role: parsed.data.role,
  p_department_id:
    parsed.data.role === "staff" ? parsed.data.department_id : null,
  p_is_active: parsed.data.is_active,
});
```

Inside Postgres, `admin_update_user` (`SECURITY DEFINER`) re-checks
`is_admin()`, guarantees at least one active admin remains, and releases active
tickets (`assigned_to = null`) if a staff member is deactivated, demoted, or
moved to a different department.

After the RPC succeeds, `updateManagedUser` also updates the auth user's ban
status when `createAdminClient()` is available:

```ts
await admin.auth.admin.updateUserById(parsed.data.profile_id, {
  ban_duration: parsed.data.is_active ? "none" : "876000h",
});
```

Deactivation is already enforced immediately on data queries by
`is_active_user()` in RLS and by `requireUser()` redirecting to
`/account-disabled`, and banning the auth user prevents new sessions from being
issued at all.

## Departments and category routing

`app/(app)/admin/departments/actions.ts` handles both `saveDepartment` (create
or update) and `saveCategoryRouting`:

- Creating a department queries the highest `sort_order` and inserts at
  `(maxRow?.sort_order ?? 0) + 10`.
- Updating category routing writes `default_department_id` and `is_active` on
  `categories`. Existing tickets keep the department snapshotted at creation so
  historical accountability is never rewritten.

## SLA policies

`app/(app)/admin/sla/actions.ts` validates all four priority windows
(`1–720` hours) and updates the four `sla_policies` rows for that category in
parallel with `Promise.all`. Because `authenticated` only holds
`grant update (resolution_hours) on public.sla_policies`, an admin cannot
accidentally mutate `category_id` or `priority`.

Just like department routing, editing an SLA policy only affects **new**
tickets; existing tickets keep their snapshotted `sla_hours` and `sla_due_at`.

## Security boundaries summary

1. **Row Level Security + Column Grants**: Every query in `lib/queries/` (except
   auth email lookups) uses the user's cookie-scoped client, so Postgres RLS
   and column-level grants (`profiles`, `tickets`, `sla_policies`) remain the
   hard boundary even if a Server Action had a bug.
2. **Service-role isolation**: `SUPABASE_SERVICE_ROLE_KEY` has no `NEXT_PUBLIC_`
   prefix, `lib/supabase/admin.ts` throws if `typeof window !== "undefined"`,
   and `createAdminClient()` is only imported in `lib/queries/admin.ts` and
   `app/(app)/admin/users/actions.ts`.
3. **Security headers & open-redirect protection**: `next.config.ts` sets
   `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`,
   `Referrer-Policy`, and `Permissions-Policy`, while `signIn` and
   `/auth/callback` validate `next` paths with `safeNext()`.

Next: [Build and deploy](08-build-and-deploy.md).
