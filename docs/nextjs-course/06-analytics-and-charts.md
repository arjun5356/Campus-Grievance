# 6. Analytics and charts

The Next.js app provides the same two analytics surfaces as the React app,
computing aggregations on the server and passing pre-shaped arrays to `"use client"`
Recharts islands:

- **Ticket analytics** (`app/(app)/analytics/page.tsx`) — volume, status mix,
  priority mix, resolution time, and SLA compliance by category and department.
- **Network health** (`app/(app)/network/page.tsx`) — user-submitted speed
  tests, per-location averages via Postgres RPCs, and a documented quality score.

## URL-driven range selection

Both pages accept `?days=7`, `?days=30` (default), or `?days=90` via `searchParams`:

```tsx
function parseDays(value: string | undefined): number {
  const parsed = Number(value);
  return (ANALYTICS_RANGES as readonly number[]).includes(parsed) ? parsed : 30;
}
```

The range switcher renders plain `<Link href="/analytics?days=...">` buttons
inside a `role="group"` container with `aria-current`. Clicking a range triggers
a server navigation, re-runs the server query for that window, and preserves the
selection on refresh.

## Server-side ticket analytics

`app/(app)/analytics/page.tsx` guards access with `await requireStaffOrAdmin()`
and calls `getTicketAnalytics(days)` from `lib/queries/analytics.ts`.

`getTicketAnalytics(days)` issues **one** bounded query:

```ts
const { data, error } = await supabase
  .from("tickets")
  .select(
    `id, status, priority, category_id, department_id, created_at, resolved_at, closed_at, sla_due_at,
     category:categories(name),
     department:departments(name)`,
  )
  .or(`created_at.gte.${since},resolved_at.gte.${since}`)
  .limit(1000);
```

The `.or(...)` filter includes tickets created in the period **or** resolved in
it, so work completed during the window is counted even if it was opened
earlier. RLS scopes the query automatically: staff see only their department's
rows; administrators see the entire campus.

### Derived metrics and daily volume

In `lib/queries/analytics.ts`, TypeScript groups the rows on the server before
any HTML or RSC payload is sent to the browser:

- `statusBreakdown` and `priorityBreakdown` count tickets created in the period.
- `buildBreakdown(keyOf)` computes `count`, `sample`, `avgResolutionHours`, and
  `complianceRate` per category and per department (grouping null
  `department_id` as `"Awaiting triage"`).
- `volumeMap` pre-seeds every day in the `[days - 1 .. 0]` range using UTC
  `YYYY-MM-DD` keys so days with zero activity still appear as zero bars on the
  chart.

`AnalyticsPage` also hides the `"Performance by department"` table when
`profile.role !== "admin"`, because staff only ever see their own department.

## Client chart islands with Recharts

Recharts relies on browser DOM APIs (`ResizeObserver`, SVG measurement), so
`components/charts/charts.tsx` starts with `"use client"`. It exports four
components:

| Component | Used for |
| --- | --- |
| `TicketVolumeChart` | Created vs resolved per day (`BarChart`) |
| `CountBarChart` | Horizontal bars for status mix, priority mix, issue types |
| `SpeedComparisonChart` | Download and upload by location (grouped `BarChart`) |
| `LatencyLossChart` | Latency (left axis) and packet loss (right axis) in `ComposedChart` |

Each chart:

- wraps `<ResponsiveContainer width="100%" height="100%">` inside a fixed-height
  container (`h-[240px]`, `h-[260px]`, or `style={{ height }}`) so layout does
  not shift;
- renders `<EmptyState>` when all values are zero or empty;
- uses the app's design tokens (`#154c79` accent, `#7fa3c4` muted accent,
  `#94a3b8` neutral, `#e4e4e7` grid/border, `#71717a` axis labels).

Because the heavy aggregation happens in `lib/queries/analytics.ts` on the
server, the client component only receives small, flat arrays ready to plot.

## Network health and `SECURITY DEFINER` RPCs

`app/(app)/network/page.tsx` calls `requireUser()` (students, staff, and admins
can all view campus network health) and runs two queries in parallel:

```tsx
const [analytics, recent] = await Promise.all([
  getNetworkAnalytics(days),
  getRecentMeasurements(10),
]);
```

`getNetworkAnalytics(days)` in `lib/queries/network.ts` calls three Postgres
`SECURITY DEFINER` RPCs:

1. `network_location_stats({ p_days: days })`
2. `network_overview({ p_days: days })`
3. `network_issue_stats({ p_days: days })`

Using RPCs lets students view campus-wide location averages without relaxing
RLS on `network_measurements` (where students can only read their own rows).
`getRecentMeasurements(10)` reads from `network_measurements` directly, so
students see `"Your recent reports"` while staff and admins see `"Recent
submissions"`.

### Quality score and bands

Postgres calculates `quality_score` (0–100) via `network_quality_score()` as a
stored generated column:

- **Download**: up to 40 points (capped at 100 Mbps)
- **Upload**: up to 20 points (capped at 50 Mbps)
- **Latency**: up to 25 points (full marks ≤ 20 ms, zero ≥ 200 ms)
- **Packet loss**: up to 15 points (full marks at 0%, zero ≥ 10%)

`lib/domain/network.ts` maps scores to bands (`Good` ≥ 75, `Fair` 45–74,
`Poor` < 45) and withholds bands (`Insufficient data`) when a location has
fewer than `MIN_NETWORK_SAMPLES` (3) submissions in the selected window.

## Reporting a speed test

`app/(app)/network/report/page.tsx` renders `MeasurementForm`, which submits to
`submitMeasurement` in `app/(app)/network/actions.ts`. After validating with
`measurementSchema` and inserting into `network_measurements` (omitting the
generated `quality_score` and default `measured_at`), the action calls
`revalidatePath("/network")` and `redirect("/network?submitted=1")`.

`NetworkPage` reads `params.submitted === "1"` to display a success `<Alert>`
banner, and includes clear caveats that reports are self-selected and not
continuous monitoring.

Next: [Admin and security](07-admin-and-security.md).
