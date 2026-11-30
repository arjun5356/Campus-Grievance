-- 0003 · Administrative operations and network analytics
-- The only privileged mutation exposed to admins is account role/status
-- management. It is a SECURITY DEFINER function that re-checks admin rights.

create or replace function public.admin_update_user(
  p_profile_id uuid,
  p_role public.user_role,
  p_department_id uuid,
  p_is_active boolean
) returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_target public.profiles;
  v_active_admins integer;
begin
  if not public.is_admin() then
    raise exception 'Only administrators can change account roles.' using errcode = '42501';
  end if;

  select * into v_target from public.profiles where id = p_profile_id;
  if not found then
    raise exception 'User not found.' using errcode = 'P0002';
  end if;

  if v_target.id = auth.uid() and (p_role <> 'admin' or p_is_active = false) then
    raise exception 'You cannot demote or deactivate your own account.' using errcode = '22023';
  end if;

  if p_role = 'staff' and p_department_id is null then
    raise exception 'Staff accounts require a department.' using errcode = '22023';
  end if;

  if v_target.role = 'admin' and (p_role <> 'admin' or p_is_active = false) then
    select count(*) into v_active_admins
      from public.profiles
     where role = 'admin' and is_active;
    if v_active_admins <= 1 then
      raise exception 'At least one active administrator must remain.' using errcode = '22023';
    end if;
  end if;

  update public.profiles
     set role = p_role,
         department_id = case when p_role = 'staff' then p_department_id else null end,
         is_active = p_is_active,
         updated_at = now()
   where id = p_profile_id;

  -- A person who is no longer active staff of a department cannot hold its
  -- active work. Release those tickets back to the queue so nothing is stranded
  -- with an assignee who has lost access.
  update public.tickets
     set assigned_to = null
   where assigned_to = p_profile_id
     and status in ('assigned', 'in_progress')
     and (
       p_role <> 'staff'
       or not p_is_active
       or department_id is distinct from p_department_id
     );
end;
$$;

revoke execute on function public.admin_update_user(uuid, public.user_role, uuid, boolean) from public, anon;
grant execute on function public.admin_update_user(uuid, public.user_role, uuid, boolean) to authenticated, service_role;

-- ------------------------------------------------ network aggregation

-- Returns aggregates only: no submitter identity and no raw rows, so it is
-- safe for student-facing analytics even though it bypasses row policies.
create or replace function public.network_location_stats(p_days integer default 30)
returns table (
  location_id uuid,
  location_name text,
  submissions bigint,
  avg_download numeric,
  avg_upload numeric,
  avg_latency numeric,
  avg_packet_loss numeric,
  avg_quality numeric,
  last_reported timestamptz
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with bounds as (
    select now() - make_interval(days => greatest(1, least(coalesce(p_days, 30), 365))) as since
  )
  select
    l.id,
    l.name,
    count(m.id),
    round(avg(m.download_mbps), 1),
    round(avg(m.upload_mbps), 1),
    round(avg(m.latency_ms), 1),
    round(avg(m.packet_loss_pct), 2),
    round(avg(m.quality_score), 1),
    max(m.measured_at)
  from public.locations l
  cross join bounds b
  left join public.network_measurements m
    on m.location_id = l.id
   and m.measured_at >= b.since
  where l.is_active
    and public.is_active_user()
  group by l.id, l.name
  order by count(m.id) desc, l.name asc;
$$;

create or replace function public.network_overview(p_days integer default 30)
returns table (
  submissions bigint,
  avg_download numeric,
  avg_upload numeric,
  avg_latency numeric,
  avg_packet_loss numeric,
  locations_reporting bigint
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with bounds as (
    select now() - make_interval(days => greatest(1, least(coalesce(p_days, 30), 365))) as since
  )
  select
    count(m.id),
    round(avg(m.download_mbps), 1),
    round(avg(m.upload_mbps), 1),
    round(avg(m.latency_ms), 1),
    round(avg(m.packet_loss_pct), 2),
    count(distinct m.location_id)
  from public.network_measurements m, bounds b
  where m.measured_at >= b.since
    and public.is_active_user();
$$;

create or replace function public.network_issue_stats(p_days integer default 30)
returns table (
  issue_type public.network_issue_type,
  submissions bigint
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with bounds as (
    select now() - make_interval(days => greatest(1, least(coalesce(p_days, 30), 365))) as since
  )
  select m.issue_type, count(*)
  from public.network_measurements m, bounds b
  where m.measured_at >= b.since
    and public.is_active_user()
  group by m.issue_type
  order by count(*) desc;
$$;

revoke execute on function public.network_location_stats(integer) from public, anon;
revoke execute on function public.network_overview(integer) from public, anon;
revoke execute on function public.network_issue_stats(integer) from public, anon;

grant execute on function public.network_location_stats(integer) to authenticated, service_role;
grant execute on function public.network_overview(integer) to authenticated, service_role;
grant execute on function public.network_issue_stats(integer) to authenticated, service_role;
