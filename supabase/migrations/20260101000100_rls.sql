-- 0002 · Row level security
-- Reads and routine writes go through the authenticated, session-scoped
-- client, so these policies are the authoritative access control. All client
-- write grants are restricted to the columns each role is allowed to change.

-- ------------------------------------------------------- helper functions
-- SECURITY DEFINER avoids recursive policy evaluation on profiles while
-- exposing only the current user's role / department.

create or replace function public.current_role_name()
returns public.user_role
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(
    (select is_active from public.profiles where id = auth.uid()),
    false
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(
    (select (role = 'admin' and is_active) from public.profiles where id = auth.uid()),
    false
  );
$$;

create or replace function public.is_staff_member()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(
    (select (role = 'staff' and is_active) from public.profiles where id = auth.uid()),
    false
  );
$$;

create or replace function public.current_department_id()
returns uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select department_id
    from public.profiles
   where id = auth.uid()
     and role = 'staff'
     and is_active;
$$;

create or replace function public.can_view_ticket(p_ticket_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select public.is_active_user() and exists (
    select 1
      from public.tickets t
     where t.id = p_ticket_id
       and (
         t.created_by = auth.uid()
         or public.is_admin()
         or (public.is_staff_member() and t.department_id = public.current_department_id())
       )
  );
$$;

revoke execute on function public.current_role_name() from public, anon;
revoke execute on function public.is_active_user() from public, anon;
revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.is_staff_member() from public, anon;
revoke execute on function public.current_department_id() from public, anon;
revoke execute on function public.can_view_ticket(uuid) from public, anon;

grant execute on function public.current_role_name() to authenticated, service_role;
grant execute on function public.is_active_user() to authenticated, service_role;
grant execute on function public.is_admin() to authenticated, service_role;
grant execute on function public.is_staff_member() to authenticated, service_role;
grant execute on function public.current_department_id() to authenticated, service_role;
grant execute on function public.can_view_ticket(uuid) to authenticated, service_role;
grant execute on function public.network_quality_score(numeric, numeric, numeric, numeric) to authenticated, service_role;

-- --------------------------------------------------------------- enable

alter table public.departments enable row level security;
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.locations enable row level security;
alter table public.sla_policies enable row level security;
alter table public.tickets enable row level security;
alter table public.ticket_comments enable row level security;
alter table public.ticket_events enable row level security;
alter table public.network_measurements enable row level security;

-- --------------------------------------------------------------- grants

revoke all on all tables in schema public from anon, authenticated;
revoke all on sequence public.ticket_seq from anon, authenticated;

grant usage on sequence public.ticket_seq to authenticated;

grant select on
  public.departments,
  public.categories,
  public.locations,
  public.sla_policies,
  public.profiles,
  public.tickets,
  public.ticket_comments,
  public.ticket_events,
  public.network_measurements
to authenticated;

-- Reference data is maintained by administrators.
grant insert, update on public.departments to authenticated;
grant insert, update on public.categories to authenticated;
grant update (resolution_hours) on public.sla_policies to authenticated;

-- A user may only ever write their own display name and roll number.
-- Role, department and account status are not grantable columns.
grant update (full_name, roll_number) on public.profiles to authenticated;

-- Ticket writes: the caller supplies only content. Routing, numbering,
-- SLA fields and timestamps are computed in triggers.
grant insert (title, description, category_id, location_id, location_detail, priority, created_by)
  on public.tickets to authenticated;

-- Timestamps and reopen_count are maintained by the lifecycle trigger, so they
-- are deliberately absent from the grantable column list.
grant update (status, assigned_to, resolution_note, priority, department_id)
  on public.tickets to authenticated;

grant insert (ticket_id, author_id, body, is_internal)
  on public.ticket_comments to authenticated;

grant insert (submitted_by, location_id, location_detail, connection_type, issue_type,
              download_mbps, upload_mbps, latency_ms, packet_loss_pct, description, measured_at)
  on public.network_measurements to authenticated;

-- No INSERT grant on ticket_events: the audit trail is written by trigger
-- functions only. No DELETE grants anywhere: tickets are closed, not deleted.

-- -------------------------------------------------------------- policies

-- departments
create policy departments_select on public.departments
  for select to authenticated using (public.is_active_user());

create policy departments_insert on public.departments
  for insert to authenticated with check (public.is_admin());

create policy departments_update on public.departments
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- categories
create policy categories_select on public.categories
  for select to authenticated using (public.is_active_user());

create policy categories_insert on public.categories
  for insert to authenticated with check (public.is_admin());

create policy categories_update on public.categories
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- locations (seeded reference data)
create policy locations_select on public.locations
  for select to authenticated using (public.is_active_user());

-- sla_policies (seeded reference data)
create policy sla_policies_select on public.sla_policies
  for select to authenticated using (public.is_active_user());

create policy sla_policies_update on public.sla_policies
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- profiles: a campus directory, plus self-service editing of two columns.
create policy profiles_select on public.profiles
  for select to authenticated using (public.is_active_user());

create policy profiles_update_self on public.profiles
  for update to authenticated
  using (id = auth.uid() and public.is_active_user())
  with check (id = auth.uid());

-- tickets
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

create policy tickets_insert on public.tickets
  for insert to authenticated
  with check (
    public.is_active_user()
    and created_by = auth.uid()
    and status = 'open'
    and assigned_to is null
  );

create policy tickets_update_student on public.tickets
  for update to authenticated
  using (
    created_by = auth.uid()
    and public.is_active_user()
    and status = 'resolved'
  )
  with check (
    created_by = auth.uid()
    and status in ('closed', 'in_progress')
  );

create policy tickets_update_staff on public.tickets
  for update to authenticated
  using (
    public.is_staff_member()
    and department_id = public.current_department_id()
  )
  with check (
    public.is_staff_member()
    and department_id = public.current_department_id()
  );

create policy tickets_update_admin on public.tickets
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- comments: visible to anyone who can see the ticket; internal notes are
-- staff/admin only. No update or delete policy, so comments stay immutable.
create policy ticket_comments_select on public.ticket_comments
  for select to authenticated
  using (
    public.is_active_user()
    and public.can_view_ticket(ticket_id)
    and (not is_internal or public.is_staff_member() or public.is_admin())
  );

create policy ticket_comments_insert on public.ticket_comments
  for insert to authenticated
  with check (
    public.is_active_user()
    and author_id = auth.uid()
    and public.can_view_ticket(ticket_id)
    and (not is_internal or public.is_staff_member() or public.is_admin())
  );

-- events: read-only projection of the audit trail.
create policy ticket_events_select on public.ticket_events
  for select to authenticated
  using (public.is_active_user() and public.can_view_ticket(ticket_id));

-- network measurements: students see their own submissions, staff and
-- admins see the campus-wide dataset. Students use aggregate RPCs instead.
create policy network_measurements_select on public.network_measurements
  for select to authenticated
  using (
    public.is_active_user()
    and (submitted_by = auth.uid() or public.is_staff_member() or public.is_admin())
  );

create policy network_measurements_insert on public.network_measurements
  for insert to authenticated
  with check (
    public.is_active_user()
    and submitted_by = auth.uid()
    and measured_at <= now() + interval '5 minutes'
  );
