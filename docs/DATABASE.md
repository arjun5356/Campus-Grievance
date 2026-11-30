# Database reference

One PostgreSQL schema, owned by Supabase, serves both frontend applications.
The guiding rule is that **the database enforces the business rules**. Ticket
numbers, routing, SLA snapshots, status transitions and the audit trail are
produced by triggers, so neither app can bypass them with a crafted request.

- Migrations: `supabase/migrations/`
- Seed data: `supabase/seed.sql`
- Behaviour tests: `supabase/tests/`

Apply migrations in filename order. Never edit an applied migration; add a new
one instead.

## Entity overview

```
auth.users 1──1 profiles ──* tickets *──1 categories *──1 departments
                    │           │                              │
                    │           ├──* ticket_comments           │
                    │           ├──* ticket_events             │
                    │           └──* network_measurements *──1 locations
                    └──1 departments (staff only)
categories 1──* sla_policies
```

| Table | Purpose |
| --- | --- |
| `departments` | Owning teams for ticket queues |
| `profiles` | One row per auth user: name, role, department, roll number, active flag |
| `categories` | Complaint types, each with a default department |
| `locations` | Campus buildings and areas |
| `sla_policies` | Resolution window per `(category, priority)` |
| `tickets` | The complaint itself, with snapshotted SLA fields |
| `ticket_comments` | Public replies and internal staff notes |
| `ticket_events` | Immutable audit trail written by triggers |
| `network_measurements` | User-submitted speed tests with a generated quality score |

## Enums

| Enum | Values |
| --- | --- |
| `user_role` | `student`, `staff`, `admin` |
| `ticket_status` | `open`, `assigned`, `in_progress`, `resolved`, `closed` |
| `ticket_priority` | `low`, `medium`, `high`, `urgent` |
| `ticket_event_type` | `created`, `assigned`, `unassigned`, `status_changed`, `priority_changed`, `department_changed`, `sla_recalculated`, `reopened` |
| `connection_type` | `wifi`, `ethernet`, `mobile` |
| `network_issue_type` | `slow`, `intermittent`, `no_connection`, `high_latency`, `other` |

## Table notes

### `profiles`

- `id` references `auth.users` with `on delete cascade`; a trigger creates the
  profile when an auth user is inserted.
- `staff_requires_department` guarantees every staff profile has a department.
- New profiles are always created as `student`. Signup metadata is **not**
  trusted for the role, so a crafted registration request cannot create an
  administrator.
- There is no email column. Email lives in `auth.users` and is only readable
  with the service-role key, which is why the React admin screens do not show
  email addresses.

### `tickets`

- `ticket_number` is generated as `GRV-<YY>-<0000>` from a sequence.
- `sla_hours` and `sla_due_at` are snapshotted at insert time from the matching
  `sla_policies` row, with a fallback window when no policy exists.
- Check constraints keep status consistent: `resolved` requires `resolved_at`,
  `closed` requires `closed_at`, `assigned` requires an assignee.
- `reopen_count` is maintained by the update trigger.

### `ticket_comments`

- `is_internal` marks staff-only notes.
- No update or delete policy exists, so comments are immutable once written.

### `ticket_events`

- Inserted only by trigger functions. `authenticated` has no `INSERT` grant.
- Read-only projection of the audit trail, scoped by ticket visibility.

### `network_measurements`

- `quality_score` is a stored generated column calling
  `network_quality_score(download, upload, latency, loss)`.
- `measured_not_in_future` allows five minutes of clock skew.
- Students can read only their own rows; campus aggregates come from
  `SECURITY DEFINER` RPCs that return averages, not identities.

## Quality score

`public.network_quality_score` is the single source of truth, used both for the
generated column and for aggregate averages:

| Component | Weight | Full marks |
| --- | --- | --- |
| Download | 40 | ≥ 100 Mbps |
| Upload | 20 | ≥ 50 Mbps |
| Latency | 25 | ≤ 20 ms, zero at ≥ 200 ms |
| Packet loss | 15 | 0%, zero at ≥ 10% |

The result is rounded to one decimal. Bands used in the UI: **Good** ≥ 75,
**Fair** 45–74, **Poor** < 45. Location averages are only banded once at least
three measurements exist in the selected period.

## Triggers and invariants

| Trigger | Table | Effect |
| --- | --- | --- |
| `on_auth_user_created` | `auth.users` | Creates a student profile from signup metadata |
| `*_set_updated_at` | departments, categories, profiles, tickets | Maintains `updated_at` |
| `tickets_before_insert` | tickets | Sets department from category, snapshots SLA, forces `open`/unassigned, writes initial event |
| `tickets_before_update` | tickets | Validates transitions, timestamps, reassignment rules, priority recalculation, reopen counting |
| `tickets_after_insert` | tickets | Appends the `created` event |
| `tickets_after_update` | tickets | Appends assignment, status, priority, department and reopen events |

Because the trigger owns these fields, client code sends only content:
`title`, `description`, `category_id`, `location_id`, `location_detail`,
`priority`, `created_by`. The column grants in the RLS migration reflect that.

### Allowed status transitions

| From | To | Actor |
| --- | --- | --- |
| `open` | `assigned`, `in_progress` | Staff (claim), admin |
| `assigned` | `in_progress`, `resolved` | Assignee, department staff, admin |
| `in_progress` | `resolved` | Assignee, department staff, admin |
| `resolved` | `closed` | Reporter (confirm) |
| `resolved` | `in_progress` | Reporter (reopen) |
| any | admin-selected status | Admin, with a note when resolving |

Students cannot move a ticket to `resolved` or edit content after creation.

## Row level security

RLS is enabled on all nine public tables. `anon` has no table privileges at all;
every policy targets `authenticated`, and nearly all of them begin with
`is_active_user()`, so a deactivated account loses data access immediately even
if it still holds a valid JWT.

### Helper functions

| Function | Returns |
| --- | --- |
| `current_role_name()` | The caller's `user_role`, or null |
| `is_active_user()` | True when the caller has an active profile |
| `is_admin()` | True for an active admin |
| `is_staff_member()` | True for active staff with a department |
| `current_department_id()` | The caller's department |
| `can_view_ticket(uuid)` | Ticket visibility for the caller |

### Policy matrix

| Table | Select | Insert | Update | Delete |
| --- | --- | --- | --- | --- |
| `departments` | any active user | admin | admin | — |
| `categories` | any active user | admin | admin | — |
| `locations` | any active user | — | — | — |
| `sla_policies` | any active user | — | admin, `resolution_hours` only | — |
| `profiles` | any active user (directory) | — (trigger only) | self, `full_name` + `roll_number` only | — |
| `tickets` | creator, admin, or staff in the ticket's department | active user, as themselves, `open` and unassigned | student: reopen/close own resolved ticket; staff: own department; admin: all | — |
| `ticket_comments` | anyone who can view the ticket, minus internal notes for students | author must be the caller; internal only for staff/admin | — | — |
| `ticket_events` | anyone who can view the ticket | — (trigger only) | — | — |
| `network_measurements` | own rows, or all rows for staff/admin | as themselves, not in the future | — | — |

Notable consequences:

- A student cannot see another student's ticket, comment on it, or infer it
  through events.
- A staff member cannot read or update a ticket belonging to another department,
  even by guessing its UUID.
- A user cannot promote themselves, change their department, or reactivate a
  deactivated account: those columns are not in the update grant, and the only
  privileged path is `admin_update_user`.
- No table has a `DELETE` grant. Tickets are closed, not deleted, preserving the
  audit trail.

## RPCs

### `admin_update_user(p_profile_id, p_role, p_department_id, p_is_active)`

`SECURITY DEFINER`, re-checks `is_admin()` internally, and enforces:

- cannot demote or deactivate yourself;
- staff must have a department;
- at least one active administrator must remain;
- a user who stops being active staff of a department releases their active
  tickets back to the queue (`assigned_to = null`).

It is the only privileged mutation exposed to the browser, and it can only
change role, department and active status — never email or password.

### Network analytics

| Function | Returns |
| --- | --- |
| `network_location_stats(p_days)` | One row per active location: submissions, averages, last report |
| `network_overview(p_days)` | Totals: submissions, average speeds/latency/loss, locations reporting |
| `network_issue_stats(p_days)` | Submission counts grouped by issue type |

All three are `SECURITY DEFINER` and `STABLE`. They return aggregates only, so
students can see campus-wide network health without reading other users' rows.
The day parameter is clamped to 1–365.

## Reference data

`supabase/seed.sql` inserts the departments, categories, locations and SLA
policies used by the UI. It is idempotent and safe to re-run. Changing a
category's default department affects **new** tickets only; existing tickets
keep their department so history stays intact.

## Running the SQL tests

`supabase/tests/010_behaviour.sql` exercises the triggers and policies against a
scratch database. The prelude creates the `auth` schema stubs and role helpers
that Supabase normally provides. Run the prelude first, then the behaviour file,
as a superuser, and check that every assertion raises no exception.
