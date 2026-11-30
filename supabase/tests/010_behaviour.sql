-- Local behaviour tests for the schema, triggers and row level security.
--
-- Run against a fresh scratch database after 000_local_prelude.sql, the three
-- migrations and seed.sql. The script creates its own users, tickets and
-- measurements and asserts the expected outcome at every step. It is psql
-- specific (uses \gset and \gexec) and must not be pointed at a real project.
--
-- Every failure raises and stops the script, so a clean exit means every
-- assertion passed.

\set ON_ERROR_STOP on
\pset pager off

\echo '=== setup: auth users and roles ==='
insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-4111-8111-111111111111', 'student1@college.edu', '{"full_name":"Student One"}'),
  ('22222222-2222-4222-8222-222222222222', 'student2@college.edu', '{"full_name":"Student Two"}'),
  ('33333333-3333-4333-8333-333333333333', 'net1@college.edu', '{"full_name":"Net Staff One"}'),
  ('66666666-6666-4666-8666-666666666666', 'net2@college.edu', '{"full_name":"Net Staff Two"}'),
  ('44444444-4444-4444-8444-444444444444', 'its1@college.edu', '{"full_name":"IT Staff"}'),
  ('55555555-5555-4555-8555-555555555555', 'admin@college.edu', '{"full_name":"Admin One"}');

update public.profiles set role = 'staff', department_id = (select id from public.departments where code = 'NET')
 where id in ('33333333-3333-4333-8333-333333333333', '66666666-6666-4666-8666-666666666666');
update public.profiles set role = 'staff', department_id = (select id from public.departments where code = 'ITS')
 where id = '44444444-4444-4444-8444-444444444444';
update public.profiles set role = 'admin' where id = '55555555-5555-4555-8555-555555555555';

do $$
begin
  assert (select count(*) from public.profiles) = 6, 'trigger should create one profile per auth user';
  assert (select role from public.profiles where id = '11111111-1111-4111-8111-111111111111') = 'student',
    'new users must start as students';
end $$;

\echo '=== student creates a ticket; routing and SLA snapshot ==='
set role authenticated;
select set_config('test.uid', '11111111-1111-4111-8111-111111111111', false);

insert into public.tickets
  (title, description, category_id, location_id, location_detail, priority, created_by)
values
  ('No Wi-Fi in the library',
   'The library Wi-Fi drops every few minutes on the second floor.',
   (select id from public.categories where slug = 'network'),
   (select id from public.locations where building_code = 'LIB'),
   'Second floor reading room',
   'high',
   '11111111-1111-4111-8111-111111111111')
returning id as ticket_id
\gset

select set_config('test.ticket', :'ticket_id', false);

do $$
declare
  t public.tickets;
begin
  select * into t from public.tickets where id = current_setting('test.ticket')::uuid;
  assert t.status = 'open', 'new ticket must be open';
  assert t.department_id = (select id from public.departments where code = 'NET'),
    'network category must route to NET';
  assert t.sla_hours = 12, 'network/high must use the 12h policy';
  assert t.sla_due_at = t.created_at + interval '12 hours', 'SLA deadline must be creation + policy';
  assert t.ticket_number ~ '^GRV-[0-9]{2}-[0-9]{4}$', 'ticket number format';
  assert t.assigned_to is null, 'new ticket must be unassigned';
  assert exists (
    select 1 from public.ticket_events
     where ticket_id = t.id and event_type = 'created' and actor_id = auth.uid()
  ), 'creation event must be written';
end $$;

\echo '=== student cannot modify content or close an open ticket ==='
do $$
begin
  begin
    update public.tickets set title = 'Hacked' where id = current_setting('test.ticket')::uuid;
    raise exception 'expected title update to be denied';
  exception when insufficient_privilege then
    null;
  end;
end $$;

do $$
declare
  v_rows integer;
begin
  update public.tickets set status = 'closed' where id = current_setting('test.ticket')::uuid;
  get diagnostics v_rows = row_count;
  assert v_rows = 0, 'student must not close an open ticket';
  assert (select status from public.tickets where id = current_setting('test.ticket')::uuid) = 'open',
    'status must be unchanged';
end $$;

\echo '=== another student and another department cannot see it ==='
select set_config('test.uid', '22222222-2222-4222-8222-222222222222', false);
do $$ begin
  assert (select count(*) from public.tickets) = 0, 'unrelated student must not see the ticket';
end $$;

select set_config('test.uid', '44444444-4444-4444-8444-444444444444', false);
do $$ begin
  assert (select count(*) from public.tickets) = 0, 'ITS staff must not see a NET ticket';
end $$;

\echo '=== department staff: claim, start, resolve ==='
select set_config('test.uid', '33333333-3333-4333-8333-333333333333', false);
do $$ begin
  assert (select count(*) from public.tickets) = 1, 'NET staff must see the NET ticket';
end $$;

-- staff may only claim for themselves
do $$
begin
  begin
    update public.tickets
       set assigned_to = '66666666-6666-4666-8666-666666666666'
     where id = current_setting('test.ticket')::uuid;
    raise exception 'expected staff assignment to a colleague to be denied';
  exception when insufficient_privilege then
    null;
  end;
end $$;

update public.tickets
   set assigned_to = '33333333-3333-4333-8333-333333333333'
 where id = current_setting('test.ticket')::uuid;

do $$
declare
  t public.tickets;
begin
  select * into t from public.tickets where id = current_setting('test.ticket')::uuid;
  assert t.status = 'assigned', 'claiming must move open to assigned';
  assert t.assigned_at is not null, 'assigned_at must be stamped';
  assert exists (
    select 1 from public.ticket_events
     where ticket_id = t.id and event_type = 'assigned'
  ), 'assignment event must be written';
end $$;

update public.tickets set status = 'in_progress' where id = current_setting('test.ticket')::uuid;

do $$
begin
  begin
    update public.tickets set status = 'resolved' where id = current_setting('test.ticket')::uuid;
    raise exception 'expected resolution without a note to be denied';
  exception when sqlstate '22023' then
    null;
  end;
end $$;

update public.tickets
   set status = 'resolved',
       resolution_note = 'Replaced the access point on the second floor and verified coverage.'
 where id = current_setting('test.ticket')::uuid;

do $$
declare
  t public.tickets;
begin
  select * into t from public.tickets where id = current_setting('test.ticket')::uuid;
  assert t.status = 'resolved', 'ticket must be resolved';
  assert t.resolved_at is not null, 'resolved_at must be stamped';
  assert t.closed_at is null, 'closed_at must stay empty';
end $$;

\echo '=== reporter reopens, department resolves again, reporter closes ==='
select set_config('test.uid', '11111111-1111-4111-8111-111111111111', false);

update public.tickets set status = 'in_progress' where id = current_setting('test.ticket')::uuid;

do $$
declare
  t public.tickets;
begin
  select * into t from public.tickets where id = current_setting('test.ticket')::uuid;
  assert t.status = 'in_progress', 'reporter reopen must return the ticket to work';
  assert t.reopen_count = 1, 'reopen_count must increment';
  assert t.resolved_at is null, 'reopen must clear resolved_at';
  assert exists (
    select 1 from public.ticket_events
     where ticket_id = t.id and event_type = 'reopened'
  ), 'reopened event must be written';
end $$;

select set_config('test.uid', '33333333-3333-4333-8333-333333333333', false);
update public.tickets
   set status = 'resolved',
       resolution_note = 'Second visit: replaced the cable run feeding the access point.'
 where id = current_setting('test.ticket')::uuid;

select set_config('test.uid', '11111111-1111-4111-8111-111111111111', false);
update public.tickets set status = 'closed' where id = current_setting('test.ticket')::uuid;

do $$
declare
  t public.tickets;
begin
  select * into t from public.tickets where id = current_setting('test.ticket')::uuid;
  assert t.status = 'closed', 'reporter must be able to close a resolved ticket';
  assert t.closed_at is not null, 'closed_at must be stamped';
end $$;

\echo '=== comments and internal notes ==='
select set_config('test.uid', '33333333-3333-4333-8333-333333333333', false);
insert into public.ticket_comments (ticket_id, author_id, body, is_internal)
values (current_setting('test.ticket')::uuid,
        '33333333-3333-4333-8333-333333333333',
        'Internal: replacement access point installed, monitoring for a week.',
        true)
returning id as internal_comment_id
\gset
select set_config('test.comment', :'internal_comment_id', false);

select set_config('test.uid', '11111111-1111-4111-8111-111111111111', false);
do $$
begin
  assert (select count(*) from public.ticket_comments
           where id = current_setting('test.comment')::uuid) = 0,
    'students must not see internal notes';
end $$;

insert into public.ticket_comments (ticket_id, author_id, body, is_internal)
values (current_setting('test.ticket')::uuid,
        '11111111-1111-4111-8111-111111111111',
        'Thank you, the connection has been stable all afternoon.',
        false);

do $$
begin
  begin
    insert into public.ticket_comments (ticket_id, author_id, body, is_internal)
    values (current_setting('test.ticket')::uuid,
            '11111111-1111-4111-8111-111111111111',
            'Trying to write an internal note as a student.',
            true);
    raise exception 'expected student internal note to be denied';
  exception when insufficient_privilege then
    null;
  end;
end $$;

select set_config('test.uid', '33333333-3333-4333-8333-333333333333', false);
do $$ begin
  assert (select count(*) from public.ticket_comments
           where ticket_id = current_setting('test.ticket')::uuid) = 2,
    'staff must see both the public and internal comment';
end $$;

\echo '=== admin: priority recalculates SLA, assignment is validated ==='
select set_config('test.uid', '55555555-5555-4555-8555-555555555555', false);
do $$ begin
  assert (select count(*) from public.tickets) = 1, 'admin must see every ticket';
end $$;

update public.tickets set priority = 'urgent' where id = current_setting('test.ticket')::uuid;

do $$
declare
  t public.tickets;
begin
  select * into t from public.tickets where id = current_setting('test.ticket')::uuid;
  assert t.sla_hours = 4, 'network/urgent must use the 4h policy';
  assert t.sla_due_at = t.created_at + interval '4 hours', 'deadline recalculates from creation time';
  assert exists (select 1 from public.ticket_events
                  where ticket_id = t.id and event_type = 'priority_changed'),
    'priority change event';
  assert exists (select 1 from public.ticket_events
                  where ticket_id = t.id and event_type = 'sla_recalculated'),
    'SLA recalculation event';
end $$;

do $$
begin
  begin
    update public.tickets
       set assigned_to = '44444444-4444-4444-8444-444444444444'
     where id = current_setting('test.ticket')::uuid;
    raise exception 'expected cross-department assignment to be denied';
  exception when sqlstate '22023' then
    null;
  end;
end $$;

\echo '=== staff cannot move a ticket to another department ==='
select set_config('test.uid', '33333333-3333-4333-8333-333333333333', false);
do $$
begin
  begin
    update public.tickets
       set department_id = (select id from public.departments where code = 'ITS')
     where id = current_setting('test.ticket')::uuid;
    raise exception 'expected staff department change to be denied';
  exception when insufficient_privilege then
    null;
  end;
end $$;

\echo '=== moving a staff member releases their active tickets ==='
select set_config('test.uid', '22222222-2222-4222-8222-222222222222', false);
insert into public.tickets
  (title, description, category_id, location_id, priority, created_by)
values
  ('Slow network in the computer centre',
   'Downloads take several minutes on the wired network.',
   (select id from public.categories where slug = 'network'),
   (select id from public.locations where building_code = 'CC'),
   'medium',
   '22222222-2222-4222-8222-222222222222')
returning id as ticket2_id
\gset
select set_config('test.ticket2', :'ticket2_id', false);

select set_config('test.uid', '33333333-3333-4333-8333-333333333333', false);
update public.tickets
   set assigned_to = '33333333-3333-4333-8333-333333333333'
 where id = current_setting('test.ticket2')::uuid;

select set_config('test.uid', '55555555-5555-4555-8555-555555555555', false);
select public.admin_update_user(
  '33333333-3333-4333-8333-333333333333',
  'staff',
  (select id from public.departments where code = 'ITS'),
  true
);

do $$
declare
  t public.tickets;
begin
  select * into t from public.tickets where id = current_setting('test.ticket2')::uuid;
  assert t.assigned_to is null, 'moving a staff member must release their active tickets';
  assert t.status = 'open', 'released assigned tickets return to the open queue';
end $$;

\echo '=== admin account guardrails ==='
select set_config('test.uid', '55555555-5555-4555-8555-555555555555', false);
do $$
begin
  begin
    perform public.admin_update_user('55555555-5555-4555-8555-555555555555', 'student', null, true);
    raise exception 'expected self-demotion to be denied';
  exception when sqlstate '22023' then
    null;
  end;
  begin
    perform public.admin_update_user('55555555-5555-4555-8555-555555555555', 'admin', null, false);
    raise exception 'expected self-deactivation to be denied';
  exception when sqlstate '22023' then
    null;
  end;
end $$;

\echo '=== deactivation removes all data access ==='
select public.admin_update_user('11111111-1111-4111-8111-111111111111', 'student', null, false);
select set_config('test.uid', '11111111-1111-4111-8111-111111111111', false);

do $$
declare
  v_denied boolean := false;
begin
  assert not public.is_active_user(), 'deactivated user must be inactive';
  assert (select count(*) from public.tickets) = 0, 'deactivated user must see no tickets';
  assert (select count(*) from public.profiles) = 0, 'deactivated user must see no profiles';
  begin
    insert into public.tickets (title, description, category_id, location_id, priority, created_by)
    values ('Blocked ticket', 'This insert should be rejected by policy.',
            (select id from public.categories where slug = 'other'),
            (select id from public.locations where building_code = 'LIB'),
            'low', '11111111-1111-4111-8111-111111111111');
  exception when others then
    v_denied := true;
  end;
  assert v_denied, 'expected inactive user insert to be denied';
  assert (select count(*) from public.network_location_stats(30)) = 0,
    'deactivated user must not read aggregates';
end $$;

select set_config('test.uid', '55555555-5555-4555-8555-555555555555', false);
select public.admin_update_user('11111111-1111-4111-8111-111111111111', 'student', null, true);

\echo '=== network measurements, generated score and visibility ==='
select set_config('test.uid', '11111111-1111-4111-8111-111111111111', false);
insert into public.network_measurements
  (submitted_by, location_id, location_detail, connection_type, issue_type,
   download_mbps, upload_mbps, latency_ms, packet_loss_pct, description)
values
  ('11111111-1111-4111-8111-111111111111',
   (select id from public.locations where building_code = 'LIB'),
   'Second floor',
   'wifi', 'slow', 100, 50, 20, 0,
   'Library Wi-Fi is slow during the afternoon peak.')
returning id as measurement_id, quality_score
\gset
select set_config('test.measurement', :'measurement_id', false);

do $$
declare
  m public.network_measurements;
begin
  select * into m from public.network_measurements where id = current_setting('test.measurement')::uuid;
  assert m.quality_score = 100.0, 'expected a perfect documented score';
end $$;

select set_config('test.uid', '22222222-2222-4222-8222-222222222222', false);
do $$ begin
  assert (select count(*) from public.network_measurements) = 0,
    'another student must not see raw measurements';
end $$;

select set_config('test.uid', '33333333-3333-4333-8333-333333333333', false);
do $$ begin
  assert (select count(*) from public.network_measurements) = 1,
    'staff must see campus measurements';
end $$;

select set_config('test.uid', '11111111-1111-4111-8111-111111111111', false);
do $$
declare
  v_submissions bigint;
  v_download numeric;
begin
  select submissions into v_submissions
    from public.network_location_stats(30)
   where location_name = 'Library';
  assert v_submissions = 1, 'location aggregate must count the measurement';

  select avg_download into v_download from public.network_overview(30);
  assert v_download = 100.0, 'overview average must match the measurement';
end $$;

\echo '=== audit trail is not client-writable; profiles stay self-service ==='
do $$
begin
  begin
    insert into public.ticket_events (ticket_id, actor_id, event_type)
    values (current_setting('test.ticket')::uuid,
            '11111111-1111-4111-8111-111111111111', 'created');
    raise exception 'expected client event insert to be denied';
  exception when insufficient_privilege then
    null;
  end;
end $$;

update public.profiles
   set full_name = 'Student One Updated'
 where id = '11111111-1111-4111-8111-111111111111';

do $$
declare
  v_rows integer;
begin
  assert (select full_name from public.profiles
           where id = '11111111-1111-4111-8111-111111111111') = 'Student One Updated',
    'self-service name update must succeed';

  update public.profiles
     set full_name = 'Not Allowed'
   where id = '22222222-2222-4222-8222-222222222222';
  get diagnostics v_rows = row_count;
  assert v_rows = 0, 'a student must not update another profile';

  begin
    update public.profiles set role = 'admin'
     where id = '11111111-1111-4111-8111-111111111111';
    raise exception 'expected role self-escalation to be denied';
  exception when insufficient_privilege then
    null;
  end;
end $$;

reset role;

\echo '=== summary ==='
select
  (select count(*) from public.tickets) as tickets,
  (select count(*) from public.ticket_events) as events,
  (select count(*) from public.ticket_comments) as comments,
  (select count(*) from public.network_measurements) as measurements,
  (select count(*) from public.profiles) as profiles;
