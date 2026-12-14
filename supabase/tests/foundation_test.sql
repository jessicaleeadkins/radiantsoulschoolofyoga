-- pgTAP tests for the foundation schema. Run with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(11);

-- People: two students (Ana, Bea) and one teacher (Tess).
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'Ana@Example.com', '{"full_name":"Ana"}'),
  ('00000000-0000-0000-0000-00000000000b', 'bea@example.com', '{}'),
  ('00000000-0000-0000-0000-00000000000c', 'tess@example.com', '{}');

-- 1
select results_eq(
  $$ select level::text, role::text, email from public.profiles where id = '00000000-0000-0000-0000-00000000000a' $$,
  $$ values ('free', 'student', 'ana@example.com') $$,
  'new auth user gets a free student profile'
);

update public.profiles set program = '200HR', level = 'trainee'
  where id in ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b');
update public.profiles set role = 'teacher' where id = '00000000-0000-0000-0000-00000000000c';

insert into public.ya_categories (id, program, name, min_minutes, sort) values
  ('00000000-0000-0000-0000-0000000000c1', '200HR', 'Techniques', 4500, 1),
  ('00000000-0000-0000-0000-0000000000c2', '200HR', 'Anatomy', 1800, 2),
  ('00000000-0000-0000-0000-0000000000c3', '300HR', 'Techniques', 3000, 1);
insert into public.session_blocks (id, title, held_on, minutes, block_type) values
  ('00000000-0000-0000-0000-0000000000b1', 'Sun salutations', '2026-12-13', 90, 'together');
insert into public.block_categories (block_id, program, category_id) values
  ('00000000-0000-0000-0000-0000000000b1', '200HR', '00000000-0000-0000-0000-0000000000c1');

-- 2
select throws_ok(
  $$ insert into public.block_categories (block_id, program, category_id)
     values ('00000000-0000-0000-0000-0000000000b1', '200HR', '00000000-0000-0000-0000-0000000000c2') $$,
  '23505', null,
  'second category for the same block and program is rejected'
);

-- 3
select throws_ok(
  $$ insert into public.block_categories (block_id, program, category_id)
     values ('00000000-0000-0000-0000-0000000000b1', '300HR', '00000000-0000-0000-0000-0000000000c1') $$,
  '23514', null,
  'a block cannot be tagged with another program''s category'
);

insert into public.practice_logs (id, user_id, program, kind, minutes, logged_on, request_id) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000a', '200HR', 'self_practice', 60, '2026-12-13', gen_random_uuid()),
  ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-00000000000b', '200HR', 'class', 45, '2026-12-13', gen_random_uuid());

-- Act as Ana.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';

-- 4
select is(
  (select count(*)::int from public.practice_logs),
  1,
  'student reads only their own practice_logs'
);

-- 5
select throws_ok(
  $$ insert into public.practice_logs (user_id, program, kind, minutes, logged_on, status, request_id)
     values ('00000000-0000-0000-0000-00000000000a', '200HR', 'class', 30, '2026-12-13', 'approved', gen_random_uuid()) $$,
  '42501', null,
  'student cannot insert a log with status approved'
);

-- 6
select lives_ok(
  $$ insert into public.practice_logs (user_id, program, kind, minutes, logged_on, request_id)
     values ('00000000-0000-0000-0000-00000000000a', '300HR', 'meditation', 20, '2026-12-13',
             '00000000-0000-0000-0000-0000000000e1') $$,
  'student can log pending practice'
);

-- 7
select is(
  (select program::text from public.practice_logs where request_id = '00000000-0000-0000-0000-0000000000e1'),
  '200HR',
  'a new log takes the student''s assigned program, not the one sent'
);

-- 8
update public.practice_logs set status = 'approved' where id = '00000000-0000-0000-0000-0000000000a1';
select is(
  (select status::text from public.practice_logs where id = '00000000-0000-0000-0000-0000000000a1'),
  'pending',
  'student cannot update status of their own log'
);

-- 9
select throws_ok(
  $$ update public.profiles set level = 'alumni' where id = '00000000-0000-0000-0000-00000000000a' $$,
  '42501', null,
  'student cannot change their own level'
);

-- Act as Tess (teacher).
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';

-- 10
update public.practice_logs
  set status = 'approved', category_id = '00000000-0000-0000-0000-0000000000c1',
      reviewed_by = '00000000-0000-0000-0000-00000000000c'
  where id = '00000000-0000-0000-0000-0000000000a1';
select is(
  (select status::text from public.practice_logs where id = '00000000-0000-0000-0000-0000000000a1'),
  'approved',
  'teacher can update status to approved'
);

reset role;

-- 11
select throws_ok(
  $$ delete from public.ya_categories where id = '00000000-0000-0000-0000-0000000000c1' $$,
  '23503', null,
  'deleting a category that has logs is rejected'
);

select * from finish();
rollback;
