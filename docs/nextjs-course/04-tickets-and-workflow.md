# 4. Tickets and workflow

Tickets are the core of the product. In the Next.js app, the list, detail view,
and workflow mutations are driven by Server Components, URL search params, and
Server Actions, while sharing the exact same domain rules as the React app.

## Status model

```
open ──claim──▶ assigned ──start──▶ in_progress ──resolve──▶ resolved ──confirm──▶ closed
  │                                    ▲                        │
  └──────────start (admin/staff)───────┘                        └──reopen──▶ in_progress
```

All transition invariants live in the `tickets_before_update` database trigger.
`lib/domain/ticket-status.ts` mirrors those rules on the server and UI so users
only see valid actions.

## List page and URL-driven filtering

`app/(app)/tickets/page.tsx` receives `searchParams` as a `Promise` (the
Next.js 15/16 async dynamic API convention):

```tsx
export default async function TicketsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { profile } = await requireUser();
  const params = await searchParams;
  const value = (key: string) =>
    typeof params[key] === "string" ? (params[key] as string) : undefined;

  const page = Number(value("page") ?? "1") || 1;
  const filters = {
    page,
    status: value("status"),
    category: value("category"),
    priority: value("priority"),
    department: value("department"),
    search: value("q"),
    sla: value("sla"),
    mine: value("mine") === "1",
    userId: profile.id,
  };

  const [result, reference] = await Promise.all([
    listTickets(filters),
    getReferenceData(),
  ]);
  // …
}
```

### Zero-JS filter toolbar and pagination

Notice that `components/tickets/ticket-filters.tsx` is a **Server Component**
with no `"use client"` directive. It renders a standard `<form method="get">`
with `defaultValue` inputs and a submit button:

- Submitting the form navigates to `/tickets?q=...&status=...` and drops `page`
  automatically (because the page input is not inside the filter form).
- `Clear` is a plain `<Link href={basePath}>`.
- `components/ui/pagination.tsx` is also a Server Component that builds
  `<Link>` hrefs preserving all active filter params while updating `page`.

### Search and SLA filtering in `listTickets`

`lib/queries/tickets.ts` sanitizes the search term (`replace(/[%,()]/g, " ").trim()`)
before building the PostgREST `.or()` filter, and restricts `sla=overdue` and
`sla=due_soon` to active statuses (`open`, `assigned`, `in_progress`).

### Table

`components/tickets/ticket-table.tsx` renders a responsive table with
`min-w-[840px]` and uses a full-cell link overlay (`after:absolute after:inset-0`)
inside a `relative` `<TR>` so the entire row navigates to `/tickets/[id]`.
Empty states differentiate between "no tickets match these filters" and "no
tickets yet".

## Detail page

`app/(app)/tickets/[id]/page.tsx` awaits `params` (`Promise<{ id: string }>`),
calls `requireUser()`, and fetches the ticket via the `React.cache`-wrapped
`getTicket(id)`. If `ticket` is `null` (either missing or blocked by RLS), it
calls `notFound()`.

### Dynamic page title

```tsx
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const ticket = await getTicket(id);
  return { title: ticket ? `${ticket.ticket_number} · ${ticket.title}` : "Ticket" };
}
```

Because `getTicket` is cached per request, `generateMetadata` and
`TicketDetailPage` share the same database call.

### Permission-derived actions

`lib/domain/ticket-status.ts` computes booleans for every workflow action:

```ts
export function ticketActions(
  ticket: ActionTicket,
  role: UserRole,
  userId: string,
  departmentId: string | null,
): TicketActionSet {
  const sameDepartment =
    role === "staff" &&
    departmentId !== null &&
    ticket.department_id === departmentId;

  return {
    canClaim: sameDepartment && isOpen && ticket.assigned_to === null,
    canStart: (sameDepartment || role === "admin") && (isOpen || isAssigned),
    canResolve: role === "admin" ? isInProgress : sameDepartment && isInProgress,
    canConfirm: isCreator && isResolved,
    canReopen: isResolved && (isCreator || sameDepartment || role === "admin"),
    canClose: role === "admin" && ticket.status !== "closed",
    canAssign: role === "admin",
    canSetPriority: role === "admin" || sameDepartment,
    canComment: true,
    canCommentInternally: role === "staff" || role === "admin",
  };
}
```

`adminStatusOptions(status)` excludes `"assigned"` (since assignment requires an
assignee) and the ticket's current status.

### Ticket Server Actions

`app/(app)/tickets/actions.ts` defines ten Server Actions:

- `createTicket` — validates with `ticketSchema`, inserts only user-owned
  columns (`title`, `description`, `category_id`, `location_id`,
  `location_detail`, `priority`, `created_by`), and redirects to `/tickets/${data.id}`.
- `addComment` — validates with `commentSchema`, blocks students from setting
  `is_internal`, and inserts into `ticket_comments`.
- `claimTicket`, `startWork`, `resolveTicket`, `confirmResolution`,
  `reopenTicket`, `assignTicket`, `reassignDepartment`, `setPriority`,
  `adminSetStatus` — each re-checks `requireUser()` and role/state preconditions,
  updates `tickets` with `.select("id")` to detect zero-row RLS/race misses,
  and calls `revalidateTicket(ticketId)`.

```ts
function revalidateTicket(ticketId: string) {
  revalidatePath("/tickets");
  revalidatePath(`/tickets/${ticketId}`);
  revalidatePath("/dashboard");
  revalidatePath("/escalations");
  revalidatePath("/analytics");
}
```

Revalidating all five paths ensures that navigating back to `/tickets`,
`/dashboard`, `/escalations`, or `/analytics` immediately reflects the updated
status, assignee, or SLA deadline.

### Select `key` reset on detail forms

In `TicketDetailPage`, the priority, assignee, department, and status `<Select>`
controls use `key={`priority-${ticket.priority}`}` with `defaultValue`. When a
Server Action updates the ticket and `revalidatePath` streams the new server
render, React remounts the `<Select>` with the fresh `defaultValue`.

### Activity feed and comments

`components/tickets/activity-feed.tsx` is a Server Component that merges
`ticket_events` and `ticket_comments` chronologically. Students never receive
internal comments because `ticket_comments_select` filters them out in Postgres.

`components/tickets/comment-form.tsx` wraps `addComment` in `<ActionForm>` and
conditionally renders the `is_internal` checkbox when `canInternal` is true.

## SLA calculation and escalations

`lib/domain/sla.ts` implements `computeSla()`, `escalationLevel()`,
`resolutionHours()`, and `complianceRate()`:

- Completed tickets (`resolved` or `closed`) are judged by `resolved_at` (or
  `closed_at` fallback) against `sla_due_at`.
- Active tickets enter `due_soon` at `Math.min(4 hours, 25% of sla_hours)`.
- Overdue active tickets are grouped into `L1` (> 0h), `L2` (≥ 24h), and `L3`
  (≥ 72h) on `app/(app)/escalations/page.tsx`.
- Changing priority updates `priority` only; the `tickets_before_update` trigger
  recalculates `sla_due_at` from the original `created_at` timestamp.

Next: [Forms and validation](05-forms-and-validation.md).
