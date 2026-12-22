-- pgTAP tests for approving new accounts.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(12);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000f1', 'fay@example.com'),
  ('00000000-0000-0000-0000-0000000000c1', 'boss@example.com');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000c1';
-- Accounts that already exist are approved.
insert into public.access_requests (email, status, source) values ('fay@example.com', 'approved', 'invite'), ('boss@example.com', 'approved', 'invite');

set local role anon;
select is(public.sign_in_gate('Fay@Example.com'), 'ok', 'an existing account signs in as usual');
select is(public.sign_in_gate('new@example.com', 'Nia New'), 'ok', 'an unknown email can make an account straight away');
select is(public.sign_in_gate('new@example.com'), 'ok', 'asking again is fine, with no duplicate');
select is(public.sign_in_gate('not an email'), 'invalid', 'nonsense is refused');
select is((select count(*)::int from public.access_requests), 0, 'the public cannot read requests');
reset role;

select is((select full_name from public.access_requests where email = 'new@example.com'), 'Nia New', 'the sign-up keeps the name given');
insert into public.access_requests (email, status, source) values ('no@example.com', 'declined', 'request');
set local role anon;
select is(public.sign_in_gate('no@example.com'), 'pending', 'someone an admin declined still can''t sign up');
reset role;
select is((select video_cents from public.payment_settings limit 1), 2000, 'one video costs $20 by default');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';
select is((select count(*)::int from public.access_requests), 0, 'students do not see requests');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
select lives_ok($$ update public.access_requests set status = 'approved' where email = 'no@example.com' $$, 'admins approve');
reset role;

-- The login system itself may only create approved accounts.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'supabase_auth_admin') then create role supabase_auth_admin; end if;
end $$;
grant usage on schema auth to supabase_auth_admin;
grant insert on auth.users to supabase_auth_admin;
set session authorization supabase_auth_admin;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000e1', 'new@example.com');
do $$ begin
  insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000e2', 'sneaky@example.com');
  perform set_config('test.sneaky', 'created', true);
exception when insufficient_privilege then
  perform set_config('test.sneaky', 'blocked', true);
end $$;
reset session authorization;
select is((select count(*)::int from auth.users where email = 'new@example.com'), 1, 'an approved email can get an account');
select is(current_setting('test.sneaky', true), 'blocked', 'an unapproved email cannot');

select * from finish();
rollback;
