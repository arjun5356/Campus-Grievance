-- The service-role key is used only by trusted server-side code: the account
-- bootstrap script and the optional Auth ban on deactivation. It bypasses RLS
-- but still needs table privileges, which are not guaranteed by project-level
-- default privileges. Grant them explicitly so setup does not depend on how the
-- project was created.
--
-- This does not widen browser access: the key never leaves the server.

grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
