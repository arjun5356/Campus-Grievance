# 4. Tickets and workflow

Tickets are the core of the product. This chapter follows one ticket from the
list to the detail page, through the actions available at each status, and into
the SLA logic that drives escalations.

## Status model

```
open ──claim──▶ assigned ──start──▶ in_progress ──resolve──▶ resolved ──confirm──▶ closed
  │                                    ▲                        │
  └──────────start (admin/staff)───────┘                        └──reopen──▶ in_progress
```

- `open`: created and routed, but nobody owns it.
- `assigned`: a staff member claimed it or an administrator assigned it.
- `in_progress`: work has started.
- `resolved`: a resolution note exists and the reporter can confirm.
- `closed`: the reporter accepted the fix (or an administrator closed it).

The transition rules live in the `tickets_before_update` trigger. The UI mirrors
them so users do not see buttons that would fail, but the trigger is the
authority.

## List page

`TicketsPage` reads filters from the URL, not from local state:

```ts
const [params, setParams] = useSearchParams();
const values = readFilters(params);
const page = Math.max(1, Number(params.get("page") ?? "1") || 1);

const result = useTickets({
  page,
  status: values.status || undefined,
  category: values.category || undefined,
  priority: values.priority || undefined,
  department: values.department || undefined,
  search: values.q || undefined,
  sla: values.sla || undefined,
  mine: values.mine,
  userId: profile?.id,
});
```

URL state means filters survive refresh, can be shared, and work with the back
button. It also makes the query key deterministic: the same URL always produces
the same request.

### Filters

`TicketFilters` is a toolbar of selects plus a search form. Every change copies
the current `URLSearchParams`, updates one key, deletes `page` (because page 3 of
a new filter is meaningless) and calls `setParams`.

The search input is uncontrolled with `defaultValue={current.q}` and `key={current.q}`.
Submitting reads the value from `FormData`:

```tsx
<form onSubmit={(event) => {
  event.preventDefault();
  const value = new FormData(event.currentTarget).get("q");
  update("q", typeof value === "string" ? value.trim() : "");
}}>
```

Using the form avoids a controlled input plus effect to sync it with the URL.
The `key` resets the field when the URL changes externally (back button).

Role-aware controls:

- Staff see "Assigned to me".
- Admins see a department filter, including "Awaiting triage".
- Students see neither; their queue is already scoped by RLS.

### Table

`TicketTable` renders a responsive table with:

- ticket number and title, linked to the detail page;
- status and priority badges;
- department and assignee (hidden for students);
- a computed SLA cell;
- created date.

The row link uses a full-cell overlay (`after:absolute after:inset-0`) so the
entire row is clickable without nesting interactive elements. The row has
`position: relative`; the link has a focus ring for keyboard users.

Empty states distinguish "no tickets at all" from "no tickets match these
filters". The distinction matters: one suggests creating a ticket, the other
suggests clearing filters.

## Detail page

`TicketDetailPage` fetches four things independently:

```ts
const ticket = useTicket(id);
const comments = useTicketComments(id);
const events = useTicketEvents(id);
const reference = useReferenceData(isAdmin);
const staff = useDepartmentStaff(isAdmin ? ticket.data?.department_id : null);
```

They run in parallel. The page renders as soon as the ticket arrives; comments
and activity show their own loading state. Admin-only reference data and staff
lists are disabled for other roles, so a student never requests the full
department directory.

### Layout

- Left column: reported issue, resolution (when present), activity feed and
  comment form.
- Right column: ticket details (status, priority, department, assignee,
  timestamps, SLA) and the action panel.

On narrow screens the columns stack. The action panel is the only place that
mutates a ticket, which keeps destructive controls away from reading.

### Permission-derived actions

`utils/ticket-status.ts` returns a boolean per action:

```ts
export function ticketActions(ticket, role, userId, departmentId) {
  const sameDepartment =
    role === "staff" && departmentId !== null &&
    ticket.department_id === departmentId;

  return {
    canClaim: sameDepartment && ticket.status === "open" && ticket.assigned_to === null,
    canStart: (sameDepartment || role === "admin") &&
      (ticket.status === "open" || ticket.status === "assigned"),
    canResolve: role === "admin"
      ? ticket.status === "in_progress"
      : sameDepartment && ticket.status === "in_progress",
    canConfirm: ticket.created_by === userId && ticket.status === "resolved",
    canReopen: ticket.status === "resolved" &&
      (ticket.created_by === userId || sameDepartment || role === "admin"),
    canAssign: role === "admin",
    canSetPriority: role === "admin" || sameDepartment,
    canCommentInternally: role === "staff" || role === "admin",
    // …
  };
}
```

Two rules deserve attention:

- **Confirmation belongs to the reporter.** A staff member cannot close their
  own work; the person who reported the issue confirms it. Administrators have a
  separate administrative status control.
- **Assignment is separate from status.** "assigned" is never offered as a
  manual status target, because the database rejects it without an assignee.
  `adminStatusOptions()` filters it out.

### Running an action

Every mutation goes through one helper:

```ts
async function run(key: string, action: () => Promise<void>, message: string) {
  setError(null);
  setNotice(null);
  setPending(key);
  try {
    await action();
    setNotice(message);
    ticket.refetch();
    comments.refetch();
    events.refetch();
  } catch (cause) {
    setError(cause instanceof Error ? cause.message : "The action could not be completed.");
  } finally {
    setPending(null);
  }
}
```

- `pending` holds the action key, so only the clicked button shows "Claiming…".
- All other buttons are disabled while a mutation is in flight.
- A success message and a refreshed ticket make the new state obvious.
- Comments and events refresh because the trigger writes an audit event.

The action panel includes: claim, start work, resolve with a note, reopen,
confirm and close, priority change, assignee change, department reassignment and
an administrative status override. The last one requires a note when resolving.

### Activity feed

`ActivityFeed` merges two sources chronologically:

- `ticket_comments` — human replies, with an "Internal" badge for staff notes.
- `ticket_events` — machine-written transitions such as "status changed from
  assigned to in_progress".

Merging gives one readable story instead of two disconnected lists. Internal
comments are only returned by the API for staff and admins; students never
receive them, so the UI does not need to hide them.

### Comment form

`CommentForm` posts to `ticket_comments` with `author_id` set to the current
user. Staff and admins get an "internal note" checkbox. After posting, the parent
refetches comments and events.

There is no edit or delete: the database has no update/delete policy for
comments, preserving the conversation as evidence.

## Creating a ticket

`NewTicketPage` validates with Zod, then calls `createTicket`:

```ts
const parsed = ticketSchema.safeParse({ title, description, category_id, … });
if (!parsed.success) { setErrors(fieldErrors(parsed.error)); return; }

const id = await createTicket(parsed.data, user.id);
navigate(`/tickets/${id}`);
```

`createTicket` inserts only the columns the database accepts:

```ts
.insert({
  title, description, category_id, location_id, location_detail,
  priority, created_by: userId,
})
.select("id")
.single();
```

It does **not** send status, ticket number, department or SLA fields. The
`tickets_before_insert` trigger:

1. copies the category's default department;
2. looks up the `(category, priority)` SLA policy;
3. snapshots `sla_hours` and `sla_due_at`;
4. forces `status = 'open'` and `assigned_to = null`;
5. writes the `created` event.

Sending those fields would either be ignored or rejected, depending on the
column grant. Keeping them out of the client makes the contract clear.

The form shows the routing hint live: selecting a category displays its default
department, so the user knows where the ticket will go before submitting.

## SLA calculation

`utils/sla.ts` turns four timestamps into a state, a label and a tone.

```ts
export function computeSla(ticket, now = new Date()): SlaSummary {
  const dueMs = new Date(ticket.sla_due_at).getTime();

  const completedAt =
    ticket.status === "resolved" ? ticket.resolved_at
    : ticket.status === "closed" ? (ticket.resolved_at ?? ticket.closed_at)
    : null;

  if (completedAt) {
    const met = new Date(completedAt).getTime() <= dueMs;
    return { state: met ? "met" : "breached_resolved", … };
  }

  const remainingMs = dueMs - now.getTime();
  const windowMs = Math.max(ticket.sla_hours, 1) * 3600000;
  const dueSoonMs = Math.min(4 * 3600000, windowMs * 0.25);

  if (remainingMs < 0) return { state: "breached", … };
  if (remainingMs <= dueSoonMs) return { state: "due_soon", … };
  return { state: "on_track", … };
}
```

Notes:

- A resolved ticket is judged by **when it was resolved**, not by the current
  time. A ticket resolved before its deadline stays "Met" forever.
- "Due soon" is the smaller of four hours and a quarter of the SLA window. A
  four-hour urgent ticket does not spend its entire life in "due soon".
- `sla_hours` is the snapshotted window, used only to scale the warning. The
  deadline itself comes from `sla_due_at`.

### Escalation levels

```ts
export function escalationLevel(overdueHours) {
  if (overdueHours === null) return null;
  if (overdueHours >= 72) return "L3";
  if (overdueHours >= 24) return "L2";
  if (overdueHours > 0) return "L1";
  return null;
}
```

`EscalationsPage` groups overdue tickets by level, shows counts per level, and
lists the longest delay. A second panel shows tickets due within four hours.

### Compliance

`complianceRate()` compares each completed ticket's resolution timestamp with
its snapshotted deadline. Because the deadline is copied at creation, later
policy edits cannot rewrite history. This is the same definition used by the
Next.js app and by the analytics screens, so the two apps report identical
numbers.

## Priority changes

Changing priority recalculates the deadline **from the original creation time**,
using the new priority's policy window. The trigger does this; the client only
sends `priority`. Recomputing from "now" would let a team escape an SLA breach
by escalating priority after the fact.

Next: [Forms and validation](05-forms-and-validation.md).
