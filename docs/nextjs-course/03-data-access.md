# 3. Data access

In the Next.js app, **pages and Server Actions own data fetching**. There is no
client-side `useQuery` hook and no client-side fetch waterfall on initial load.
Instead:

1. **Supabase clients** (`lib/supabase/`) match the execution context (server,
   proxy, browser, or admin).
2. **Query modules** (`lib/queries/`) are plain async functions called directly
   by Server Components.
3. **Server Actions** mutate data and call `revalidatePath()` so Next.js
   re-renders the affected Server Components with fresh data.

## Four Supabase clients

| File | Function | Key used | Where it runs |
| --- | --- | --- | --- |
| `lib/supabase/server.ts` | `createClient()` | Anon key + request cookies | Server Components, Server Actions, Route Handlers |
| `lib/supabase/proxy.ts` | `updateSession()` | Anon key + `NextRequest` cookies | `proxy.ts` |
| `lib/supabase/client.ts` | `createClient()` | Anon key (browser cookies) | Available for browser code if needed |
| `lib/supabase/admin.ts` | `createAdminClient()` | `SUPABASE_SERVICE_ROLE_KEY` | Server-only admin queries & actions |

`lib/supabase/server.ts` reads cookies from `next/headers`:

```ts
export async function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  // …
  const cookieStore = await cookies();

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Called from a Server Component render: the proxy refreshes
          // cookies instead, so this can be safely ignored.
        }
      },
    },
  });
}
```

The `try/catch` inside `setAll` is standard for `@supabase/ssr` with Next.js
Server Components: Next.js forbids mutating cookies during a Server Component
render, so `proxy.ts` handles token refresh before rendering, while Server
Actions can write cookies freely.

### Why `createAdminClient()` is separate

`lib/supabase/admin.ts` uses `createClient` from `@supabase/supabase-js` (not
`@supabase/ssr`) with `autoRefreshToken: false` and `persistSession: false`. It
is nullable: if `SUPABASE_SERVICE_ROLE_KEY` is not set, it returns `null` so
non-privileged pages keep working and admin pages degrade gracefully (for
example, hiding the Email column in `AdminUsersPage` instead of crashing).

## Server queries

`lib/queries/` contains four modules:

- `lib/queries/tickets.ts` — `getReferenceData`, `listTickets`, `getTicket`,
  `getTicketComments`, `getTicketEvents`, `getDepartmentStaff`,
  `getRecentTickets`, `getOverdueTickets`, `getDashboardStats`
- `lib/queries/analytics.ts` — `getTicketAnalytics`
- `lib/queries/network.ts` — `getNetworkAnalytics`, `getRecentMeasurements`
- `lib/queries/admin.ts` — `listProfiles`, `getProfileById`,
  `listDepartmentsWithCounts`, `listSlaPolicies`, `listCategoriesForAdmin`

Every query runs on the server using the user's cookie-scoped client, which
means **RLS applies automatically** to every `select()`.

### Parallel reads in Server Components

Pages kick off independent queries together with `Promise.all`:

```tsx
// app/(app)/tickets/[id]/page.tsx
const [comments, events] = await Promise.all([
  getTicketComments(id),
  getTicketEvents(id),
]);

const [reference, departmentStaff] = await Promise.all([
  profile.role === "admin" ? getReferenceData() : Promise.resolve(null),
  profile.role === "admin" && ticket.department_id
    ? getDepartmentStaff(ticket.department_id)
    : Promise.resolve([]),
]);
```

Just like in the React app, non-admin users never trigger queries for admin
reference data or department staff rosters.

### Request-level deduplication with `React.cache`

Next.js calls `generateMetadata` and the page component separately for the same
route. `getTicket` in `lib/queries/tickets.ts` is wrapped in `cache()`:

```ts
export const getTicket = cache(async function getTicket(
  id: string,
): Promise<TicketDetail | null> {
  // Called from generateMetadata before route guards run, so it must not throw
  // while Supabase is still unconfigured.
  if (!supabaseConfigured()) return null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tickets")
    .select(/* … */)
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return (data as unknown as TicketDetail | null) ?? null;
});
```

Two important details here:

1. `generateMetadata` runs alongside the route, potentially before `requireUser()`
   redirects on an unconfigured project, so `if (!supabaseConfigured()) return null`
   prevents a crash.
2. Wrapping `getTicket` in `cache()` ensures `generateMetadata` and
   `TicketDetailPage` share one database round trip per request.

### Select strings, foreign-key hints, and casts

Because two foreign keys on `tickets` point to `profiles`, PostgREST requires
explicit constraint hints:

```ts
const TICKET_LIST_SELECT = `
  id, ticket_number, title, status, priority, category_id, department_id, location_id,
  created_by, assigned_to, sla_hours, sla_due_at, created_at, updated_at, resolved_at, closed_at,
  category:categories(name),
  department:departments(name),
  location:locations(name),
  creator:profiles!tickets_created_by_fkey(full_name),
  assignee:profiles!tickets_assigned_to_fkey(full_name)
`;
```

Untyped Supabase queries infer nested relations loosely, so queries cast at the
module boundary (`(data ?? []) as unknown as TicketListRow[]`). Pages and
components receive strict TypeScript interfaces from `lib/types.ts`.

### Dashboard aggregation

`getDashboardStats()` issues seven head-only count queries (`{ count: "exact", head: true }`)
plus one bounded read of completed tickets in `Promise.all`. Head queries return
only the count header from Postgres, avoiding row limits and keeping payload
sizes tiny.

## Error handling and boundaries

- Queries throw `new Error(...)` on database errors. Next.js catches these in
  `app/(app)/error.tsx` (or `app/error.tsx` at the root), showing a clean
  "Retry" UI (`reset()`) and optional error `digest` instead of leaking raw
  stack traces.
- While a route's Server Components are awaiting queries, `app/(app)/loading.tsx`
  automatically streams a matching skeleton layout.
- Mutations in Server Actions do **not** throw for expected errors; they use
  `describeDbError()` in `lib/server/errors.ts` to map Postgres codes (`42501`,
  `23505`, `23503`) into `{ error: "..." }` `ActionState` objects rendered
  inline.

Next: [Tickets and workflow](04-tickets-and-workflow.md).
