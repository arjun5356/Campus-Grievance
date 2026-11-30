# 3. Data access

The app separates three concerns:

1. **Client** — one Supabase instance, created once.
2. **Services** — functions that talk to the database and return typed data.
3. **Hooks** — React state around those services (loading, error, refetch).

Pages never call `supabase.from(...)` directly. That keeps query strings,
casting and error handling in one place per feature.

## The client

`src/services/supabase.ts`:

```ts
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(url && anonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url!, anonKey!, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null;

export function requireSupabase(): SupabaseClient {
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }
  return supabase;
}
```

Why the nullable client: the app must boot without env vars and show a setup
page, not crash at import time. `requireSupabase()` gives services a non-null
client and a single, readable failure mode.

`persistSession` stores the session in `localStorage`; `autoRefreshToken` keeps
it alive; `detectSessionInUrl` handles the email-confirmation redirect. These
are the defaults, but stating them makes the behavior explicit.

## Services

A service is a plain async function. Example: reference data.

```ts
export async function getReferenceData(): Promise<ReferenceData> {
  const supabase = requireSupabase();
  const [departments, categories, locations] = await Promise.all([
    supabase.from("departments").select("id, code, name, …").order("sort_order"),
    supabase.from("categories").select("id, slug, name, …").order("sort_order"),
    supabase.from("locations").select("id, name, building_code, …").order("sort_order"),
  ]);

  if (departments.error || categories.error || locations.error) {
    throw new Error("Could not load reference data.");
  }

  return { departments: …, categories: …, locations: … };
}
```

Three independent reads run in parallel. A sequential `await` chain would triple
latency for no reason.

### Select strings and relations

Supabase's select syntax doubles as a join declaration. The ticket list uses
foreign-key hints because two relations point at `profiles`:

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

Without the `!constraint` hint PostgREST cannot tell which foreign key to use
for `creator` versus `assignee`. The aliases (`category:`) become nested objects
in the response.

The select is deliberately explicit. `select("*")` would fetch description and
resolution notes for every row in a list, which is wasted bandwidth.

### Filtering and pagination

`listTickets` builds a query conditionally:

```ts
if (filters.status) query = query.eq("status", filters.status);
if (filters.department === "unassigned") query = query.is("department_id", null);
else if (filters.department) query = query.eq("department_id", filters.department);
if (filters.mine && filters.userId) query = query.eq("assigned_to", filters.userId);

if (filters.search) {
  const term = filters.search.replace(/[%,()]/g, " ").trim();
  if (term) {
    query = query.or(`ticket_number.ilike.%${term}%,title.ilike.%${term}%`);
  }
}

if (filters.sla === "overdue") {
  query = query.lt("sla_due_at", now).in("status", ["open", "assigned", "in_progress"]);
}
```

Two details worth copying:

- The search term strips `%`, `,` and parentheses, which would otherwise break
  the `or` expression or act as wildcards.
- SLA filters always restrict to active statuses. A resolved ticket is not
  "overdue" even if its deadline has passed.

Pagination uses `count: "exact"` with `.range(from, from + PAGE_SIZE - 1)`.
The returned `total` drives the pagination footer and the "no results" message.

### Dashboard aggregation

The dashboard needs seven numbers. It issues seven head-only count queries in
one `Promise.all`, plus one small query for completed tickets (used to compute
average resolution time and compliance). Head requests return no rows, only the
count header.

The alternative — fetch all tickets and count in JavaScript — would be wrong:
it would hit the row limit, transfer data the browser must not see, and give
inconsistent totals as the dataset grows.

### Casts

Supabase's untyped client infers nested relations loosely. The app casts at the
service boundary:

```ts
return (data ?? []) as unknown as TicketListRow[];
```

This is intentional and contained. Pages receive properly typed values; the
`unknown` step prevents TypeScript from accepting an incompatible shape by
accident.

## The query hook

`src/hooks/useQuery.ts` is a 70-line data hook, not a caching library.

```ts
export function useQuery<T>(key: string, loader: () => Promise<T>, options?) {
  const enabled = options?.enabled ?? true;
  const loaderRef = useRef(loader);
  const [result, setResult] = useState<Result<T> | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => { loaderRef.current = loader; });

  const requestKey = `${key}:${version}`;

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;

    loaderRef.current()
      .then((data) => { if (!cancelled) setResult({ key: requestKey, data, error: null }); })
      .catch((error) => { if (!cancelled) setResult({ key: requestKey, data: null, error: message(error) }); });

    return () => { cancelled = true; };
  }, [requestKey, enabled]);

  const refetch = useCallback(() => setVersion((v) => v + 1), []);
  const current = result?.key === requestKey ? result : null;

  return {
    data: current?.data ?? null,
    error: current?.error ?? null,
    loading: enabled && !current,
    refetch,
  };
}
```

Design decisions:

- **Stable key.** The key encodes the query parameters, for example
  `tickets:{"page":2,"status":"open"}`. Changing filters produces a new key and
  a new request.
- **In-memory SWR cache.** Completed responses are stored in a module-level
  `Map` keyed by `key`. Revisiting a previously loaded screen renders cached data
  immediately while a background fetch updates it silently; `clearQueryCache()`
  wipes the cache on sign-in, sign-out, or user switch.
- **Keyed result.** Fresh results carry the `requestKey` (`${key}:${version}`)
  they belong to, preventing stale responses from overwriting newer filters.
- **Refetch counter.** `refetch()` increments `version`, which changes
  `requestKey` and re-runs the effect after a mutation.
- **Latest loader.** The loader is kept in a ref and updated every render, so
  the effect depends only on the key. Inline arrow functions do not cause
  infinite loops.
- **Cancellation flag.** Late responses after unmount or a key change are
  ignored.

This gives instant repeat navigations while keeping the implementation tiny and
transparent compared to TanStack Query.

## Query hooks

`src/hooks/queries.ts` wraps each service:

```ts
export function useTickets(filters: TicketFilters) {
  return useQuery(`tickets:${JSON.stringify(filters)}`, () => listTickets(filters));
}

export function useTicket(id: string | undefined) {
  return useQuery(
    `ticket:${id ?? "none"}`,
    () => (id ? getTicket(id) : Promise.resolve(null)),
    { enabled: Boolean(id) },
  );
}
```

`enabled` prevents requests for routes that have not resolved an id yet. It also
lets the ticket page skip admin-only reference data for non-admins:

```ts
const reference = useReferenceData(isAdmin);
```

## Error messages

Services throw `Error` with the database message. The UI catches it in the hook
and renders `ErrorBlock` with a retry button. For writes, `describeDbError()`
maps common Postgres codes and RLS failures to readable text instead of raw
`new row violates row-level security policy` strings.

## What the client must not decide

The browser query is always shaped by RLS. A student's `select * from tickets`
returns only their own rows, even if the UI forgot a `created_by` filter. The
service filters are for usability (paging, search, tabs), not authorization.

Next: [Tickets and workflow](04-tickets-and-workflow.md).
