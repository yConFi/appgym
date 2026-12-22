begin;
select plan(12);

-- Fictitious users, seeded as the privileged role and rolled back at the end.
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000000001', 'user1@example.com'),
  ('00000000-0000-4000-8000-000000000002', 'user2@example.com');
insert into public.settings (id, user_id, routine_start) values
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', '2026-01-01'),
  ('00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000002', '2026-02-02');

-- As user 1
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}', true);

select results_eq('select count(*) from public.settings', array[1::bigint], 'sees only one row');
select results_eq('select user_id from public.settings', array['00000000-0000-4000-8000-000000000001'::uuid], 'the visible row is its own');
select throws_ok(
  $$insert into public.settings (id, user_id) values ('00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000002')$$,
  '42501', null, 'cannot insert for another user');
select is_empty(
  $$update public.settings set routine_start = '2030-01-01' where user_id = '00000000-0000-4000-8000-000000000002' returning 1$$,
  'cannot update another user');
select throws_ok(
  $$update public.settings set id = '00000000-0000-4000-8000-000000000002', user_id = '00000000-0000-4000-8000-000000000002'$$,
  '42501', null, 'cannot reassign its row to another user');
select lives_ok($$update public.settings set routine_start = '2026-03-03'$$, 'can update its own row');
select results_eq('select routine_start from public.settings', array['2026-03-03'::date], 'its own update is saved');
select throws_ok('delete from public.settings', '42501', null, 'cannot delete');

-- Back as the privileged role
reset role;
select results_eq(
  $$select routine_start from public.settings where user_id = '00000000-0000-4000-8000-000000000002'$$,
  array['2026-02-02'::date], 'the other user''s row is unchanged');
delete from public.settings where user_id = '00000000-0000-4000-8000-000000000001';

-- As user 1, without a row yet
set local role authenticated;
select lives_ok(
  $$insert into public.settings (id) values ('00000000-0000-4000-8000-000000000001')$$,
  'can insert its own row');
select results_eq('select user_id from public.settings', array['00000000-0000-4000-8000-000000000001'::uuid], 'user_id defaults to the signed-in user');

-- As anon
reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok('select * from public.settings', '42501', null, 'anon has no access');

reset role;
select * from finish();
rollback;
