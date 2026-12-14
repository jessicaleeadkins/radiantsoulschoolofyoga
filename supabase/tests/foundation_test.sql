-- pgTAP tests for the foundation schema. Run with `supabase test db`.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(7);

-- Fixtures (run as the owner; RLS does not apply here)
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'student1@example.com'),
  ('00000000-0000-0000-0000-0000000000a2', 'student2@example.com'),
  ('00000000-0000-0000-0000-0000000000b1', 'teacher@example.com');

select is(
  (select level::text || '/' || role::text from public.profiles where id = '00000000-0000-0000-0000-0000000000a1'),
  'free/student',
  'new auth user gets a free student profile'
);

update public.profiles set role = 'teacher' where id = '00000000-0000-0000-0000-0000000000b1';
update public.profiles set program = '200HR' where id in ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2');

insert into public.ya_categories (id, program, name, min_minutes, sort) values
  ('00000000-0000-0000-0000-0000000000c1', '200HR', 'Test category A', 600, 1),
  ('00000000-0000-0000-0000-0000000000c2', '200HR', 'Test category B', 600, 2);
insert into public.session_blocks (id, title, held_on, minutes, block_type) values
  ('00000000-0000-0000-0000-0000000000d1', 'Morning practice', '2026-12-13', 90, 'together');
insert into public.block_categories (block_id, program, category_id) values
  ('00000000-0000-0000-0000-0000000000d1', '200HR', '00000000-0000-0000-0000-0000000000c1');

select throws_ok(
  $$insert into public.block_categories (block_id, program, category_id) values
    ('00000000-0000-0000-0000-0000000000d1', '200HR', '00000000-0000-0000-0000-0000000000c2')$$,
  '23505',
  null,
  'second category for the same block and program is rejected'
);

insert into public.practice_logs (id, user_id, program, kind, minutes, logged_on, category_id, request_id) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000a1', '200HR', 'class', 60, '2026-12-12', '00000000-0000-0000-0000-0000000000c1', gen_random_uuid()),
  ('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000a2', '200HR', 'meditation', 30, '2026-12-12', null, gen_random_uuid());

-- Act as student 1
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';

select is(
  (select count(*)::int from public.practice_logs),
  1,
  'student reads only their own practice_logs'
);

select throws_ok(
  $$insert into public.practice_logs (user_id, program, kind, minutes, logged_on, status, request_id)
    values ('00000000-0000-0000-0000-0000000000a1', '200HR', 'class', 60, '2026-12-12', 'approved', gen_random_uuid())$$,
  '42501',
  null,
  'student cannot insert a log with status approved'
);

update public.practice_logs set status = 'approved' where id = '00000000-0000-0000-0000-0000000000e1';

reset role;
select is(
  (select status::text from public.practice_logs where id = '00000000-0000-0000-0000-0000000000e1'),
  'pending',
  'student cannot update status of their own log'
);

-- Act as the teacher
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';

update public.practice_logs set status = 'approved', reviewed_by = '00000000-0000-0000-0000-0000000000b1'
  where id = '00000000-0000-0000-0000-0000000000e1';

reset role;
select is(
  (select status::text from public.practice_logs where id = '00000000-0000-0000-0000-0000000000e1'),
  'approved',
  'teacher can update status to approved'
);

select throws_ok(
  $$delete from public.ya_categories where id = '00000000-0000-0000-0000-0000000000c1'$$,
  '23503',
  null,
  'deleting a category that has logs is rejected'
);

select * from finish();
rollback;
