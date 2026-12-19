-- The few Supabase pieces the migrations refer to, for plain Postgres.
--
-- Used by sqlc (to read the schema) and by the store's integration tests,
-- which run against a stock Postgres instead of the full Supabase stack.
-- Never applied to a real Supabase database: there these already exist.
create schema if not exists auth;

create table if not exists auth.users (
  id uuid primary key
);

create or replace function auth.uid() returns uuid
language sql stable
as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
end
$$;
