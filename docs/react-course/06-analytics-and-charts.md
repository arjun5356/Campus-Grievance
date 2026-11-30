# 6. Analytics and charts

The app has two analytics surfaces:

- **Ticket analytics** — volume, status mix, priority mix, resolution time and
  SLA compliance, by category and department.
- **Network health** — user-submitted speed tests, aggregated per location, with
  issue breakdowns and a documented quality score.

Both are built from real rows. There are no placeholder numbers, no random
sparklines and no "demo mode".

## Range selection

Analytics accept 7, 30 or 90 days. The range lives in the URL:

```tsx
const [params, setParams] = useSearchParams();
const days = parseDays(params.get("days"));
const analytics = useTicketAnalytics(days);
```

`RangeTabs` updates `?days=`. Changing the range changes the query key, which
triggers a new request. Reloading the page preserves the range.

## Ticket analytics pipeline

`getTicketAnalytics(days)` makes **one** query:

```ts
const { data } = await supabase
  .from("tickets")
  .select(`id, status, priority, category_id, department_id,
           created_at, resolved_at, closed_at, sla_due_at,
           category:categories(name),
           department:departments(name)`)
  .or(`created_at.gte.${since},resolved_at.gte.${since}`)
  .order("created_at", { ascending: false })
  .limit(1000);
```

Why one query instead of ten aggregates:

- The dashboard already uses count queries, but analytics needs grouping by
  category, department, status and priority, plus a daily time series. Expressing
  that as separate queries would mean four round trips and duplicate logic.
- The dataset for a campus helpdesk is small. A 1000-row cap is generous and
  keeps the payload bounded.
- The explicit `order` makes the cap deterministic. Without it, PostgREST may
  return an arbitrary subset when the cap is hit.

The `.or(...)` includes tickets created in the period **or** resolved in it, so
"resolved this month" includes work that started earlier.

### Derived metrics

After the fetch, plain TypeScript does the grouping:

```ts
const created = rows.filter((row) => new Date(row.created_at).getTime() >= sinceMs);
const resolved = rows.filter((row) => row.resolved_at !== null && …);

const compliance = complianceRate(resolved);
const resolutionSamples = resolved.map(resolutionHours).filter(v => v !== null);
```

`buildBreakdown(keyOf)` produces one row per category or department with:

| Field | Meaning |
| --- | --- |
| `count` | Tickets created in the period |
| `sample` | Tickets completed in the period |
| `avgResolutionHours` | Mean creation-to-resolution time |
| `complianceRate` | Share completed before the snapshotted deadline |

The same function is used for categories and departments; only the key
extractor changes. A ticket without a department is grouped as "Awaiting
triage", which makes the triage backlog visible in the same table.

### Daily volume

```ts
const volumeMap = new Map<string, { created: number; resolved: number }>();
for (let index = days - 1; index >= 0; index -= 1) {
  const key = new Date(now - index * 86400000).toISOString().slice(0, 10);
  volumeMap.set(key, { created: 0, resolved: 0 });
}
```

The map is pre-seeded with every day in the range, so days with no activity
render as zero instead of disappearing from the axis. A chart that silently
skips empty days misrepresents the trend.

Dates are sliced from ISO strings (`YYYY-MM-DD`). This is UTC bucketing, which
is acceptable for a daily overview and avoids timezone-dependent off-by-one
errors in the chart.

## Charts with Recharts

`components/common/Charts.tsx` exports four components:

| Component | Used for |
| --- | --- |
| `TicketVolumeChart` | Created vs resolved per day (line/area) |
| `CountBarChart` | Status mix, priority mix, issue types |
| `SpeedComparisonChart` | Download and upload by location (grouped bars) |
| `LatencyLossChart` | Latency (left axis) and packet loss (right axis) |

Design rules applied to all of them:

- Height is fixed by a prop (usually 200–280 px) so the page does not jump when
  data arrives.
- Axes use the same muted gray as the rest of the UI; grid lines are light and
  dashed or omitted.
- Tooltips use the surface color and a thin border, not a dark overlay.
- Empty data renders `EmptyState`, not an empty axis frame.
- Colors come from the accent, positive, warn and danger tokens.

Recharts is responsive by default inside a sized container. The panels provide
that container, so charts never overflow their card on narrow screens.

### Bar charts for categorical data

`CountBarChart` takes `{ label, value }[]`. Status and priority breakdowns are
mapped from enum keys to human labels before rendering:

```tsx
<CountBarChart
  data={analytics.data.statusBreakdown.map((row) => ({
    label: STATUS_LABELS[row.status],
    value: row.count,
  }))}
/>
```

Keeping labels out of the service means the same data can be rendered in a
table, a chart or a CSV later without translating enum values twice.

## Network analytics

Network data comes from three `SECURITY DEFINER` RPCs, not from table reads:

```ts
const [overview, locations, issues] = await Promise.all([
  supabase.rpc("network_overview", { p_days: days }),
  supabase.rpc("network_location_stats", { p_days: days }),
  supabase.rpc("network_issue_stats", { p_days: days }),
]);
```

Why RPCs:

- A student may not read other students' measurements. The RLS policy restricts
  them to their own rows.
- The campus still needs aggregate network health. A `SECURITY DEFINER` function
  can aggregate across all rows while returning only averages and counts.
- The aggregation happens in Postgres, so the browser never receives raw rows it
  is not allowed to see.

The functions clamp `p_days` to 1–365 and return one row per active location,
including locations with zero submissions. That is why the page can show
"locations reporting: 3 of 10" rather than only the locations that have data.

### Per-location table

The table lists every location with reports, download/upload/latency/loss
averages, a quality score and the last report time. Locations with no reports
are excluded from the chart data (an average of zero samples is not zero Mbps),
but the overview still counts them.

### Quality score

The score is computed in Postgres, and the UI only bands it:

```ts
export function qualityBand(score, samples = MIN_NETWORK_SAMPLES) {
  if (samples < MIN_NETWORK_SAMPLES) return { label: "Insufficient data", tone: "neutral" };
  if (score == null) return { label: "Insufficient data", tone: "neutral" };
  if (score >= 75) return { label: "Good", tone: "positive" };
  if (score >= 45) return { label: "Fair", tone: "warn" };
  return { label: "Poor", tone: "danger" };
}
```

Bands are withheld below three samples. One student on bad Wi-Fi should not
label an entire building "Poor"; three independent reports is a defensible
minimum.

The formula itself lives in `network_quality_score()` and is documented on the
page:

- download: 40 points, capped at 100 Mbps;
- upload: 20 points, capped at 50 Mbps;
- latency: 25 points, full marks at ≤ 20 ms, zero at ≥ 200 ms;
- packet loss: 15 points, full marks at 0%, zero at ≥ 10%.

Keeping the formula in SQL guarantees that the stored per-measurement score and
the averaged location score use the same definition.

## Reporting a measurement

`NetworkReportPage` collects location, connection type, issue type, four
measurements and a description. It validates with `measurementSchema`, then
inserts:

```ts
await supabase.from("network_measurements").insert({
  submitted_by: userId,
  location_id, location_detail, connection_type, issue_type,
  download_mbps, upload_mbps, latency_ms, packet_loss_pct, description,
});
```

`quality_score` is a generated column, so it is not sent. `measured_at`
defaults to `now()`; the database rejects values more than five minutes in the
future.

On success the page navigates to `/network?submitted=1`, and the network page
shows a success alert. The query string is then removed on the next range
change, so refreshing does not repeat the message forever.

## Honest presentation

Two caveats are shown in the UI rather than buried in documentation:

- Network figures are **self-reported**, not continuous monitoring. People are
  more likely to submit a test when something is wrong, so averages may
  understate typical performance.
- A single report is not a substitute for a maintenance ticket. If the
  connection is unusable, the user should also report a fault.

Stating limitations is part of the design. A dashboard that implies more
precision than the data supports is worse than one that is modest.

Next: [Admin and security](07-admin-and-security.md).
