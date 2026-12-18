-- Schema-wide rules. Runs with `supabase test db` (pgTAP).
begin;
select plan(3);

-- Every table in public has row level security on.
select is_empty(
  $$ select c.relname
     from pg_class c
     join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity $$,
  'every public table has RLS enabled'
);

-- Money is integer cents: every *_cents column is bigint.
select is_empty(
  $$ select table_name || '.' || column_name
     from information_schema.columns
     where table_schema = 'public'
       and column_name like '%\_cents'
       and data_type <> 'bigint' $$,
  'every *_cents column is bigint'
);

-- No float or numeric money sneaks in under another name.
select is_empty(
  $$ select c.table_name || '.' || c.column_name
     from information_schema.columns c
     join information_schema.tables t
       on t.table_schema = c.table_schema and t.table_name = c.table_name
     where c.table_schema = 'public'
       and t.table_type = 'BASE TABLE'
       and c.data_type in ('real', 'double precision', 'numeric', 'money') $$,
  'no float, numeric or money columns in public tables'
);

select * from finish();
rollback;
