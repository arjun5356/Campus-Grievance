-- 0001 · Core schema, constraints, indexes and invariants
-- The database owns ticket numbering, department routing, SLA snapshots,
-- status transitions and the audit trail so those rules cannot be bypassed
-- by a crafted request.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- enums

create type public.user_role as enum ('student', 'staff', 'admin');
create type public.ticket_status as enum ('open', 'assigned', 'in_progress', 'resolved', 'closed');
create type public.ticket_priority as enum ('low', 'medium', 'high', 'urgent');
create type public.ticket_event_type as enum (
  'created', 'assigned', 'unassigned', 'status_changed',
  'priority_changed', 'department_changed', 'sla_recalculated', 'reopened'
);
create type public.connection_type as enum ('wifi', 'ethernet', 'mobile');
create type public.network_issue_type as enum ('slow', 'intermittent', 'no_connection', 'high_latency', 'other');

-- -------------------------------------------------- network quality score

-- Documented heuristic, 0–100. Kept in SQL so per-measurement and aggregate
-- scores can never diverge.
create or replace function public.network_quality_score(
  download_mbps numeric,
  upload_mbps numeric,
  latency_ms numeric,
  packet_loss_pct numeric
) returns numeric
language sql
immutable
as $$
  select round(
      least(greatest(coalesce(download_mbps, 0), 0) / 100.0, 1) * 40
    + least(greatest(coalesce(upload_mbps, 0), 0) / 50.0, 1) * 20
    + least(greatest((200 - coalesce(latency_ms, 200)) / 180.0, 0), 1) * 25
    + least(greatest((10 - coalesce(packet_loss_pct, 10)) / 10.0, 0), 1) * 15
  , 1);
$$;

-- --------------------------------------------------------------- tables

create table public.departments (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (char_length(code) between 2 and 8),
  name text not null unique check (char_length(name) between 3 and 80),
  description text check (description is null or char_length(description) <= 300),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (char_length(full_name) between 2 and 80),
  role public.user_role not null default 'student',
  department_id uuid references public.departments (id) on delete set null,
  roll_number text check (roll_number is null or char_length(roll_number) <= 30),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint staff_requires_department check (role <> 'staff' or department_id is not null)
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (char_length(slug) between 2 and 40),
  name text not null unique check (char_length(name) between 2 and 60),
  default_department_id uuid references public.departments (id) on delete set null,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.locations (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 2 and 80),
  building_code text not null unique check (char_length(building_code) between 2 and 12),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.sla_policies (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories (id) on delete cascade,
  priority public.ticket_priority not null,
  resolution_hours integer not null check (resolution_hours between 1 and 720),
  created_at timestamptz not null default now(),
  unique (category_id, priority)
);

create sequence public.ticket_seq start 1;

create table public.tickets (
  id uuid primary key default gen_random_uuid(),
  ticket_number text not null unique default (
    'GRV-' || to_char(now(), 'YY') || '-' || lpad(nextval('public.ticket_seq')::text, 4, '0')
  ),
  created_by uuid not null references public.profiles (id) on delete restrict,
  category_id uuid not null references public.categories (id) on delete restrict,
  department_id uuid references public.departments (id) on delete restrict,
  location_id uuid not null references public.locations (id) on delete restrict,
  location_detail text check (location_detail is null or char_length(location_detail) <= 120),
  title text not null check (char_length(title) between 5 and 150),
  description text not null check (char_length(description) between 15 and 5000),
  priority public.ticket_priority not null default 'medium',
  status public.ticket_status not null default 'open',
  assigned_to uuid references public.profiles (id) on delete set null,
  assigned_at timestamptz,
  resolved_at timestamptz,
  closed_at timestamptz,
  resolution_note text check (resolution_note is null or char_length(resolution_note) <= 2000),
  reopen_count integer not null default 0 check (reopen_count >= 0),
  sla_policy_id uuid references public.sla_policies (id) on delete set null,
  sla_hours integer not null check (sla_hours between 1 and 720),
  sla_due_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint resolved_requires_timestamp check (status <> 'resolved' or resolved_at is not null),
  constraint closed_requires_timestamp check (status <> 'closed' or closed_at is not null),
  constraint assigned_requires_owner check (status <> 'assigned' or assigned_to is not null)
);

create table public.ticket_comments (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.tickets (id) on delete cascade,
  author_id uuid references public.profiles (id) on delete set null,
  body text not null check (char_length(body) between 1 and 5000),
  is_internal boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.ticket_events (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.tickets (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  event_type public.ticket_event_type not null,
  from_value text,
  to_value text,
  created_at timestamptz not null default now()
);

create table public.network_measurements (
  id uuid primary key default gen_random_uuid(),
  submitted_by uuid references public.profiles (id) on delete set null,
  location_id uuid not null references public.locations (id) on delete restrict,
  location_detail text check (location_detail is null or char_length(location_detail) <= 120),
  connection_type public.connection_type not null,
  issue_type public.network_issue_type not null,
  download_mbps numeric(8, 2) not null check (download_mbps between 0 and 10000),
  upload_mbps numeric(8, 2) not null check (upload_mbps between 0 and 10000),
  latency_ms numeric(7, 2) not null check (latency_ms between 0 and 60000),
  packet_loss_pct numeric(5, 2) not null check (packet_loss_pct between 0 and 100),
  description text not null check (char_length(description) between 10 and 2000),
  quality_score numeric(4, 1) generated always as (
    public.network_quality_score(download_mbps, upload_mbps, latency_ms, packet_loss_pct)
  ) stored,
  measured_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint measured_not_in_future check (measured_at <= now() + interval '5 minutes')
);

-- -------------------------------------------------------------- indexes

create index tickets_status_due_idx on public.tickets (status, sla_due_at);
create index tickets_department_status_idx on public.tickets (department_id, status);
create index tickets_created_by_idx on public.tickets (created_by, created_at desc);
create index tickets_assigned_to_idx on public.tickets (assigned_to);
create index tickets_created_at_idx on public.tickets (created_at desc);
create index ticket_comments_ticket_idx on public.ticket_comments (ticket_id, created_at);
create index ticket_events_ticket_idx on public.ticket_events (ticket_id, created_at);
create index network_measurements_location_idx on public.network_measurements (location_id, measured_at desc);
create index network_measurements_submitter_idx on public.network_measurements (submitted_by, measured_at desc);
create index profiles_role_idx on public.profiles (role);
create index profiles_department_idx on public.profiles (department_id);

-- ------------------------------------------------------------ functions

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Creates a student profile for every new auth user. Role is never taken from
-- signup metadata; staff/admin profiles are promoted by an administrator only.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_name text;
begin
  v_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    split_part(coalesce(new.email, 'user'), '@', 1)
  );

  -- Keep the profile insert from failing the whole auth signup when a provider
  -- supplies a one-character or very long display name.
  if char_length(v_name) < 2 then
    v_name := 'Campus user';
  end if;
  v_name := left(v_name, 80);

  insert into public.profiles (id, full_name, role)
  values (new.id, v_name, 'student')
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Routing + SLA snapshot on creation.
create or replace function public.tickets_before_insert()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_department uuid;
  v_policy_id uuid;
  v_hours integer;
begin
  select c.default_department_id
    into v_department
    from public.categories c
   where c.id = new.category_id
     and c.is_active;

  if not found then
    raise exception 'That ticket category is not available.' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.locations l
     where l.id = new.location_id and l.is_active
  ) then
    raise exception 'That campus location is not available.' using errcode = '22023';
  end if;

  select p.id, p.resolution_hours
    into v_policy_id, v_hours
    from public.sla_policies p
   where p.category_id = new.category_id
     and p.priority = new.priority;

  new.department_id := coalesce(v_department, new.department_id);
  new.sla_policy_id := v_policy_id;
  new.sla_hours := coalesce(v_hours, 120);
  new.sla_due_at := coalesce(new.created_at, now()) + make_interval(hours => new.sla_hours);
  new.status := 'open';
  new.assigned_to := null;
  new.assigned_at := null;
  new.resolved_at := null;
  new.closed_at := null;
  return new;
end;
$$;

-- Enforces the ticket lifecycle matrix and immutable fields.
create or replace function public.tickets_before_update()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_role public.user_role;
  v_policy_id uuid;
  v_hours integer;
begin
  if v_actor is not null then
    select role into v_role from public.profiles where id = v_actor;
  end if;

  if new.ticket_number <> old.ticket_number then
    raise exception 'Ticket number cannot be changed.' using errcode = '42501';
  end if;
  if new.created_by <> old.created_by or new.created_at <> old.created_at then
    raise exception 'Ticket ownership and creation time cannot be changed.' using errcode = '42501';
  end if;

  -- Content is fixed after submission for everyone except administrators.
  if v_role is distinct from 'admin' and (
       new.title <> old.title
    or new.description <> old.description
    or new.category_id <> old.category_id
    or new.location_id <> old.location_id
    or new.location_detail is distinct from old.location_detail
  ) then
    raise exception 'Ticket content cannot be modified after submission.' using errcode = '42501';
  end if;

  if v_role = 'student' and (
       new.priority <> old.priority
    or new.assigned_to is distinct from old.assigned_to
    or new.department_id is distinct from old.department_id
    or new.resolution_note is distinct from old.resolution_note
  ) then
    raise exception 'Students may only close or reopen a resolved ticket.' using errcode = '42501';
  end if;

  if v_role = 'staff' and new.department_id is distinct from old.department_id then
    raise exception 'Staff cannot move tickets between departments.' using errcode = '42501';
  end if;

  -- Staff may claim an unassigned ticket for themselves or release their own
  -- ticket; assigning colleagues stays an administrator action.
  if v_role = 'staff' and new.assigned_to is distinct from old.assigned_to then
    if not (
         new.assigned_to = v_actor
      or (new.assigned_to is null and old.assigned_to = v_actor)
    ) then
      raise exception 'Staff can only claim tickets for themselves.' using errcode = '42501';
    end if;
  end if;

  -- The deadline only moves when priority or category is reclassified (admin
  -- only for category); it is recalculated from the original creation time.
  if new.priority <> old.priority or new.category_id <> old.category_id then
    select p.id, p.resolution_hours
      into v_policy_id, v_hours
      from public.sla_policies p
     where p.category_id = new.category_id
       and p.priority = new.priority;

    new.sla_policy_id := v_policy_id;
    new.sla_hours := coalesce(v_hours, 120);
    new.sla_due_at := old.created_at + make_interval(hours => new.sla_hours);
  elsif new.sla_due_at <> old.sla_due_at or new.sla_hours <> old.sla_hours then
    raise exception 'SLA deadline is managed by the system.' using errcode = '42501';
  end if;

  -- Department changes clear an assignee who does not belong to the new team.
  if new.department_id is distinct from old.department_id then
    if new.assigned_to is not null and not exists (
      select 1 from public.profiles p
       where p.id = new.assigned_to
         and p.role = 'staff'
         and p.department_id = new.department_id
    ) then
      new.assigned_to := null;
      new.assigned_at := null;
    end if;
  end if;

  -- Assignees must be active staff of the ticket's department.
  if new.assigned_to is distinct from old.assigned_to and new.assigned_to is not null then
    if not exists (
      select 1 from public.profiles p
       where p.id = new.assigned_to
         and p.role = 'staff'
         and p.is_active
         and p.department_id = new.department_id
    ) then
      raise exception 'Assignee must be an active staff member of this department.' using errcode = '22023';
    end if;
    new.assigned_at := now();
    if new.status = 'open' then
      new.status := 'assigned';
    end if;
  elsif new.assigned_to is null then
    new.assigned_at := null;
  end if;

  -- Status transitions. The reporter of a resolved ticket can always confirm it
  -- (closed) or reopen it, whatever their role; otherwise the role matrix below
  -- applies.
  if new.status <> old.status then
    if new.created_by = v_actor
       and old.status = 'resolved'
       and new.status in ('closed', 'in_progress') then
      null;
    elsif v_role = 'student' then
      raise exception 'Students may only close or reopen a resolved ticket.' using errcode = '42501';
    elsif v_role = 'staff' then
      if not (
           (old.status = 'open' and new.status in ('assigned', 'in_progress'))
        or (old.status = 'assigned' and new.status in ('in_progress', 'open'))
        or (old.status = 'in_progress' and new.status in ('resolved', 'assigned'))
        or (old.status = 'resolved' and new.status = 'in_progress')
      ) then
        raise exception 'That status change is not allowed for department staff.' using errcode = '42501';
      end if;
    end if;
  end if;

  -- Every route back from resolved to active work counts as a reopen,
  -- regardless of whether the reporter, department or an admin initiated it.
  if old.status = 'resolved' and new.status = 'in_progress'
     and new.reopen_count = old.reopen_count then
    new.reopen_count := old.reopen_count + 1;
  end if;

  if new.status = 'assigned' and new.assigned_to is null then
    if new.status <> old.status then
      raise exception 'Assign a staff member before marking the ticket as assigned.' using errcode = '22023';
    else
      -- Removing the assignee from an assigned ticket returns it to the queue.
      new.status := 'open';
    end if;
  end if;

  if new.department_id is null and new.status in ('assigned', 'in_progress', 'resolved') then
    raise exception 'Assign a department before moving this ticket forward.' using errcode = '22023';
  end if;

  if new.status = 'resolved' and (new.resolution_note is null or char_length(trim(new.resolution_note)) < 10) then
    raise exception 'A resolution note of at least 10 characters is required.' using errcode = '22023';
  end if;

  if new.status = 'resolved' and old.status <> 'resolved' then
    new.resolved_at := coalesce(new.resolved_at, now());
  elsif new.status = 'closed' and old.status <> 'closed' then
    new.closed_at := coalesce(new.closed_at, now());
  end if;

  if new.status in ('open', 'assigned', 'in_progress') then
    new.resolved_at := null;
    new.closed_at := null;
  end if;

  return new;
end;
$$;

create or replace function public.tickets_after_insert()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.ticket_events (ticket_id, actor_id, event_type, to_value)
  values (new.id, new.created_by, 'created', 'open');
  return new;
end;
$$;

-- Append-only audit trail. Names are denormalised into the event text so the
-- feed stays readable even after a staff account is renamed.
create or replace function public.tickets_after_update()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_from text;
  v_to text;
begin
  if new.status <> old.status then
    insert into public.ticket_events (ticket_id, actor_id, event_type, from_value, to_value)
    values (new.id, v_actor, 'status_changed', old.status::text, new.status::text);
  end if;

  if new.assigned_to is distinct from old.assigned_to then
    select full_name into v_from from public.profiles where id = old.assigned_to;
    select full_name into v_to from public.profiles where id = new.assigned_to;
    insert into public.ticket_events (ticket_id, actor_id, event_type, from_value, to_value)
    values (
      new.id, v_actor,
      case when new.assigned_to is null then 'unassigned'::public.ticket_event_type
           else 'assigned'::public.ticket_event_type end,
      v_from, v_to
    );
  end if;

  if new.department_id is distinct from old.department_id then
    select name into v_from from public.departments where id = old.department_id;
    select name into v_to from public.departments where id = new.department_id;
    insert into public.ticket_events (ticket_id, actor_id, event_type, from_value, to_value)
    values (new.id, v_actor, 'department_changed', v_from, v_to);
  end if;

  if new.priority <> old.priority then
    insert into public.ticket_events (ticket_id, actor_id, event_type, from_value, to_value)
    values (new.id, v_actor, 'priority_changed', old.priority::text, new.priority::text);
  end if;

  if new.sla_due_at <> old.sla_due_at then
    insert into public.ticket_events (ticket_id, actor_id, event_type, from_value, to_value)
    values (new.id, v_actor, 'sla_recalculated', old.sla_due_at::text, new.sla_due_at::text);
  end if;

  if new.reopen_count > old.reopen_count then
    insert into public.ticket_events (ticket_id, actor_id, event_type)
    values (new.id, v_actor, 'reopened');
  end if;

  return new;
end;
$$;

-- ------------------------------------------------------------- triggers

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger departments_set_updated_at
  before update on public.departments
  for each row execute function public.set_updated_at();

create trigger categories_set_updated_at
  before update on public.categories
  for each row execute function public.set_updated_at();

create trigger tickets_set_updated_at
  before update on public.tickets
  for each row execute function public.set_updated_at();

create trigger tickets_before_insert
  before insert on public.tickets
  for each row execute function public.tickets_before_insert();

create trigger tickets_before_update
  before update on public.tickets
  for each row execute function public.tickets_before_update();

create trigger tickets_after_insert
  after insert on public.tickets
  for each row execute function public.tickets_after_insert();

create trigger tickets_after_update
  after update on public.tickets
  for each row execute function public.tickets_after_update();
