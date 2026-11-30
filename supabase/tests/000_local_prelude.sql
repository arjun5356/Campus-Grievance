-- Local verification only.
--
-- Creates stand-ins for the Supabase runtime (roles, the auth schema and
-- auth.uid()) inside the CURRENT database so the migrations and row level
-- security policies can be exercised with plain PostgreSQL.
--
-- Never run this against a Supabase project: it would shadow the real auth
-- schema. Use a scratch database:
--
--   createdb campus_ops_test
--   psql -d campus_ops_test -f supabase/tests/000_local_prelude.sql
--   psql -d campus_ops_test -f supabase/migrations/20260101000000_schema.sql
--   psql -d campus_ops_test -f supabase/migrations/20260101000100_rls.sql
--   psql -d campus_ops_test -f supabase/migrations/20260101000200_functions.sql
--   psql -d campus_ops_test -f supabase/seed.sql
--   psql -d campus_ops_test -f supabase/tests/010_behaviour.sql

\set ON_ERROR_STOP on

select 'create role anon nologin'
 where not exists (select 1 from pg_roles where rolname = 'anon')
\gexec

select 'create role authenticated nologin'
 where not exists (select 1 from pg_roles where rolname = 'authenticated')
\gexec

select 'create role service_role nologin bypassrls'
 where not exists (select 1 from pg_roles where rolname = 'service_role')
\gexec

create schema if not exists auth;

create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(),
  email text,
  raw_user_meta_data jsonb not null default '{}'::jsonb
);

-- The real Supabase implementation reads the request JWT. The tests set the
-- custom GUC `test.uid` instead.
create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('test.uid', true), '')::uuid;
$$;

grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;
