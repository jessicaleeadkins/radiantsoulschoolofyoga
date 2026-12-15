-- pgTAP tests for live-class series.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(3);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000f1', 'fay@example.com'),
  ('00000000-0000-0000-0000-0000000000c1', 'tess@example.com');
update public.profiles set role = 'teacher' where id = '00000000-0000-0000-0000-0000000000c1';
insert into public.live_class_series (id, freq, until) values ('00000000-0000-0000-0000-00000000a001', 'weekly', '2027-01-31');
insert into public.live_classes (title, starts_at, access, series_id) values ('Sunday flow', now() + interval '1 day', 'free', '00000000-0000-0000-0000-00000000a001');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';
select is((select count(*)::int from public.live_class_series), 0, 'students do not see series rules');
select is((select count(*)::int from public.live_classes where series_id is not null), 1, 'students see the classes in a series');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
select is((select count(*)::int from public.live_class_series), 1, 'teachers see series rules');
reset role;
select * from finish();
rollback;
