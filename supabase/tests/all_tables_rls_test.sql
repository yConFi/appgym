begin;
select plan(2);

select is_empty(
  $$select relname from pg_class
    where relnamespace = 'public'::regnamespace and relkind in ('r', 'p') and not relrowsecurity$$,
  'every public table has RLS');

-- Table-level and column-level grants, including those inherited from PUBLIC.
select is_empty(
  $$select relname from pg_class
    where relnamespace = 'public'::regnamespace and relkind in ('r', 'p', 'v', 'm', 'f')
      and (has_table_privilege('anon', oid, 'select, insert, update, delete, truncate, references, trigger, maintain')
        or has_any_column_privilege('anon', oid, 'select, insert, update, references'))$$,
  'anon holds no privileges on public tables');

select * from finish();
rollback;
