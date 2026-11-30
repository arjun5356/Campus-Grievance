# 7. Admin and security

The admin area is where a client-side app is most tempting to get wrong. It
needs to change other people's roles, routing and deadlines, yet it runs entirely
in a browser. The design answer is simple: **the browser is never trusted**.

## What admins can do

| Screen | Operations |
| --- | --- |
| Users | List profiles, open one, change role, department and active status |
| Departments | Create and edit departments, map categories to default departments |
| SLA policies | Edit resolution hours per category and priority |
| Tickets | Triage department, assign, change priority, force a status |
| Analytics | Campus-wide performance by department |

What admins **cannot** do in the React app: create auth accounts or change email
addresses. Both require the service-role key, which is intentionally absent.

## Users

`AdminUsersPage` lists profiles:

```ts
const { data } = await supabase
  .from("profiles")
  .select("id, full_name, roll_number, role, department_id, is_active, created_at, updated_at, department:departments(name)")
  .order("full_name");
```

Every active user can read the profile directory (it is a campus directory), so
this query is not privileged. The page computes counts by role and active status
from the same rows, avoiding extra count queries.

**Email is not available.** The `profiles` table has no email column; email lives
in `auth.users`, readable only with the service role. The page says so instead of
showing a blank column. The Next.js app can show email because it has a server
runtime and the service key.

### Editing a user

The form submits to the `admin_update_user` RPC:

```ts
await supabase.rpc("admin_update_user", {
  p_profile_id: profileId,
  p_role: role,
  p_department_id: role === "staff" ? departmentId : null,
  p_is_active: isActive,
});
```

Why an RPC instead of an `update` on `profiles`:

- The column grant on `profiles` allows only `full_name` and `roll_number`. A
  direct update of `role` would be rejected — for admins too. That is
  deliberate: it means there is no code path where a crafted client request can
  promote an account by writing a column.
- The RPC is `SECURITY DEFINER` and re-checks `is_admin()` inside the database.
  Being able to call it is not enough; the caller must still be an active admin.
- It enforces invariants a single `UPDATE` cannot: staff need a department, you
  cannot demote or deactivate yourself, at least one active admin must remain,
  and a user who leaves a department releases their active tickets.

The last rule prevents stranded work:

```sql
update public.tickets
   set assigned_to = null
 where assigned_to = p_profile_id
   and status in ('assigned', 'in_progress')
   and (p_role <> 'staff' or not p_is_active
        or department_id is distinct from p_department_id);
```

Without it, a deactivated staff member's queue would remain "assigned" to
someone who can no longer sign in.

### Self-protection

The form disables role demotion and deactivation for the current user and shows
an info alert. The RPC rejects it regardless. The UI explains the rule so the
disabled control does not look like a bug.

## Departments and routing

`AdminDepartmentsPage` combines three datasets:

- departments with active staff counts;
- categories with their default department;
- a create form.

The staff count comes from a grouped profile read, not a per-department query:

```ts
const { data } = await supabase
  .from("profiles")
  .select("id, department_id, role, is_active")
  .eq("role", "staff")
  .eq("is_active", true);
```

Counting in JavaScript is fine here because the number of staff is small and the
rows are needed to build the department detail lists anyway.

### Creating a department

```ts
const { data: maxRow } = await supabase
  .from("departments")
  .select("sort_order")
  .order("sort_order", { ascending: false })
  .limit(1)
  .maybeSingle();

await supabase.from("departments").insert({
  ...values,
  sort_order: (maxRow?.sort_order ?? 0) + 10,
});
```

New departments go to the end of the list with a gap of ten, leaving room for
manual reordering later. The insert policy requires `is_admin()`, so a
non-admin's request fails even if the button were somehow rendered.

### Category routing

`RoutingRow` updates one category at a time:

```ts
await supabase
  .from("categories")
  .update({ default_department_id: departmentId || null, is_active: isActive })
  .eq("id", category.id);
```

The help text states the important consequence: changing a route affects **new**
tickets only. Existing tickets keep their department because the trigger copied
it at creation. Re-routing history would silently rewrite accountability.

## SLA policies

`AdminSlaPage` renders a grid: one row per category, four inputs per row. Saving
updates four `sla_policies` rows in parallel:

```ts
const results = await Promise.all(
  TICKET_PRIORITIES.map((priority) =>
    supabase
      .from("sla_policies")
      .update({ resolution_hours: hours[priority] })
      .eq("category_id", categoryId)
      .eq("priority", priority),
  ),
);
```

The grant is column-scoped: `grant update (resolution_hours) on sla_policies`.
An admin cannot rewrite `category_id` or `priority`, only the window.

A partial failure is possible because these are four statements, not a
transaction. The code reports the first error and the form can be resubmitted.
The comment in the service notes the upgrade path: move it into a
`SECURITY DEFINER` RPC if atomicity ever matters.

Changing a policy never changes an existing ticket's deadline. The ticket
snapshotted `sla_hours` and `sla_due_at` when it was created. This is the single
most important property of the SLA design: performance reports cannot be
retroactively improved by relaxing a policy.

## Security boundaries

### 1. Row level security

Every table has RLS enabled. The policies derive the caller from `auth.uid()`
and their profile row. Examples:

```sql
create policy tickets_select on public.tickets
  for select to authenticated
  using (
    public.is_active_user()
    and (
      created_by = auth.uid()
      or public.is_admin()
      or (public.is_staff_member() and department_id = public.current_department_id())
    )
  );
```

A student querying `tickets` without a filter still gets only their own rows. A
staff member querying another department's ticket by id gets zero rows, not an
error and not the data.

### 2. Column grants

RLS decides **which rows**; grants decide **which columns** can be written. The
migration revokes all table privileges from `anon` and `authenticated`, then
grants narrowly:

```sql
grant update (full_name, roll_number) on public.profiles to authenticated;
grant update (status, assigned_to, resolution_note, priority, department_id)
  on public.tickets to authenticated;
grant update (resolution_hours) on public.sla_policies to authenticated;
```

So even a valid admin session cannot update `profiles.role` directly. The only
path is the RPC, which applies the invariants.

### 3. Triggers

Ticket numbers, department routing, SLA snapshots, timestamps, reopen counts and
audit events are written by triggers. The client cannot set them, and the
database rejects inconsistent states such as `status = 'resolved'` without a
timestamp.

### 4. Active accounts

Every policy includes `is_active_user()`. Deactivating an account takes effect
on the next query, even if the browser still holds a valid JWT. The React
`ProtectedRoute` also blocks inactive profiles, but that is a courtesy, not the
boundary.

### 5. Internal notes

`ticket_comments_select` adds:

```sql
and (not is_internal or public.is_staff_member() or public.is_admin())
```

Students never receive internal notes. The UI does not need to filter them, and
a student cannot read them by crafting a query.

## The service-role rule

The Next.js app has a service-role key in a server-only env file. The React app
does not, and must not.

Why the distinction matters:

| Key | Bypasses RLS | Safe in browser |
| --- | --- | --- |
| Publishable / anon | No | Yes |
| Service role | Yes | **No** |

Vite inlines every `VITE_` variable into the bundle. A service-role key in
`apps/react-app/.env.local` would be visible to anyone who opens DevTools and
could read or modify every row in the database.

The build is checked for this:

```powershell
# Search the production bundle for the literal key and the role name.
Get-ChildItem -Recurse apps/react-app/dist -File |
  Select-String -Pattern 'service_role' -SimpleMatch
```

Both checks return nothing. The React app has no server routes, no API handlers
and no privileged scripts, so there is no place a secret could be used safely.

### Consequences for admin features

- Account creation stays in `apps/nextjs-app` (admin console or
  `npm run seed:users`).
- Password resets are done in the Supabase dashboard, not in either app.
- Email addresses are not shown in React admin listings.
- Banning a deactivated auth user (so they cannot even sign in) is a Next.js
  server operation; React only flips `profiles.is_active`, which already blocks
  all data access.

## Error handling for admin writes

`describeDbError()` turns database errors into readable text:

```ts
export function describeDbError(error: { message?: string; code?: string } | null): string {
  if (!error) return "Something went wrong. Please try again.";
  if (error.code === "42501") return "You do not have permission to perform that action.";
  if (error.code === "23505") return "That record already exists.";
  if (error.code === "23503") return "This change conflicts with a related record.";
  return error.message || "Something went wrong. Please try again.";
}
```

Without this, an admin sees `new row violates row-level security policy for
table "departments"` and has no idea what to change. The mapping is presentation
only; the database still refuses the write.

Next: [Build and deploy](08-build-and-deploy.md).
