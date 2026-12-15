-- pgTAP tests for teacher training enrolment: request, admin approval, then payment enrols.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(11);

insert into private.app_secrets (name, value) values ('stripe_sync', 'test-sync-secret')
  on conflict (name) do update set value = excluded.value;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'ana@example.com'),
  ('00000000-0000-0000-0000-0000000000b1', 'ben@example.com'),
  ('00000000-0000-0000-0000-0000000000c1', 'tess@example.com'),
  ('00000000-0000-0000-0000-0000000000f1', 'jess@example.com');
update public.profiles set level = 'member' where id = '00000000-0000-0000-0000-0000000000a1';
update public.profiles set role = 'teacher' where id = '00000000-0000-0000-0000-0000000000c1';
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000f1';
insert into public.cohorts (id, program, name) values
  ('00000000-0000-0000-0000-00000000c0a1', '200HR', 'Radiance Fall'),
  ('00000000-0000-0000-0000-00000000c0c1', '300HR', 'Embodiment');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
insert into public.enrolments (id, user_id, program, cohort_id, plan, note) values
  ('00000000-0000-0000-0000-00000000e001', '00000000-0000-0000-0000-0000000000a1', '200HR', '00000000-0000-0000-0000-00000000c0a1', 'deposit', 'Excited!');
select is((select status from public.enrolments), 'requested', 'a student asks to enrol');
select throws_ok($$ insert into public.enrolments (user_id, program, plan) values ('00000000-0000-0000-0000-0000000000a1', '200HR', 'full') $$,
  '23505', null, 'one open request per program');
select throws_ok($$ insert into public.enrolments (user_id, program, cohort_id, plan) values
  ('00000000-0000-0000-0000-0000000000a1', '300HR', '00000000-0000-0000-0000-00000000c0a1', 'full') $$,
  '22023', null, 'the cohort has to be in that program');
update public.enrolments set status = 'approved';
select is((select status from public.enrolments), 'requested', 'students can''t approve themselves');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
select is((select count(*)::int from public.enrolments), 0, 'nobody else sees the request');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
update public.enrolments set status = 'approved';
select is((select status from public.enrolments), 'requested', 'teachers see requests but only admins approve');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';
update public.enrolments set status = 'approved', decided_at = now(), decided_by = '00000000-0000-0000-0000-0000000000f1';
select is((select status from public.enrolments), 'approved', 'an admin approves');

reset role;
set local role anon;
set local request.jwt.claims = '';
select public.stripe_sync_purchase('test-sync-secret', 'cs_dep', '00000000-0000-0000-0000-0000000000a1', 'ytt_deposit',
  '00000000-0000-0000-0000-00000000e001', null, 50000, 50000);
select public.stripe_sync_purchase('test-sync-secret', 'cs_dep', '00000000-0000-0000-0000-0000000000a1', 'ytt_deposit',
  '00000000-0000-0000-0000-00000000e001', null, 50000, 50000);
reset role;
select is((select status from public.enrolments), 'enrolled', 'paying enrols them');
select is((select paid_cents from public.enrolments), 50000, 'counting each payment once');
select is((select level::text || ' ' || program::text || ' ' || cohort_id::text from public.profiles where id = '00000000-0000-0000-0000-0000000000a1'),
  'trainee 200HR 00000000-0000-0000-0000-00000000c0a1', 'and makes them a trainee in their cohort');
set local role anon;
select throws_ok($$ select public.stripe_sync_purchase('test-sync-secret', 'cs_x', '00000000-0000-0000-0000-0000000000b1', 'ytt_full',
  '00000000-0000-0000-0000-00000000e001', null, 100, 100) $$, '22023', null, 'a payment only counts toward its own enrolment');
reset role;
select * from finish();
rollback;
