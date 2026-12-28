-- pgTAP tests for password sign-up: the phone kept from registration and email verification.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(11);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000b1', 'bea@example.com', '{"full_name":"Bea","contact_phone":"+15025550123"}'),
  ('00000000-0000-0000-0000-0000000000b2', 'cal@example.com', '{"full_name":"Cal","contact_phone":"call me maybe"}'),
  ('00000000-0000-0000-0000-0000000000b3', 'ada@example.com', '{"full_name":"Ada"}');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000b3';

select is((select phone from public.profiles where id = '00000000-0000-0000-0000-0000000000b1'), '+15025550123', 'a new account keeps its phone');
select is((select phone from public.profiles where id = '00000000-0000-0000-0000-0000000000b2'), null, 'a made-up phone is left out');
select is((select email_verified_at from public.profiles where id = '00000000-0000-0000-0000-0000000000b1'), null, 'a new account starts unverified');
select throws_ok($$ update public.profiles set phone = '555' where id = '00000000-0000-0000-0000-0000000000b1' $$, '23514', null, 'a phone must be a full number');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated","amr":[{"method":"password","timestamp":1}]}';
select throws_ok($$ update public.profiles set email_verified_at = now() where id = '00000000-0000-0000-0000-0000000000b1' $$, '42501', null, 'nobody marks their own email verified');
update public.profiles set phone = '+15025550199' where id = '00000000-0000-0000-0000-0000000000b1';
select is((select phone from public.profiles where id = '00000000-0000-0000-0000-0000000000b1'), '+15025550199', 'but they can change their phone');
select is(public.mark_email_verified(), false, 'signing in with a password doesn''t verify the email');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated","amr":[{"method":"otp","timestamp":1}]}';
select is(public.mark_email_verified(), true, 'signing in from an emailed link does');
select ok((select email_verified_at from public.profiles where id = '00000000-0000-0000-0000-0000000000b1') is not null, 'and it is saved');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}';
select is((select count(*)::int from public.profiles where id = '00000000-0000-0000-0000-0000000000b1'), 0, 'other people don''t see someone''s phone');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b3","role":"authenticated","amr":[{"method":"password","timestamp":1}]}';
update public.profiles set email_verified_at = now() where id = '00000000-0000-0000-0000-0000000000b2';
select ok((select email_verified_at from public.profiles where id = '00000000-0000-0000-0000-0000000000b2') is not null, 'an admin can mark someone verified');

select * from finish();
rollback;
