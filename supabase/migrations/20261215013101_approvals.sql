-- Approving new accounts. An unknown email becomes a request (no email is sent);
-- an admin approves it or invites someone directly; only approved emails can get an account.

create type public.access_status as enum ('pending', 'approved', 'declined');

create table public.access_requests (
  email text primary key check (email = lower(email) and position('@' in email) > 1),
  full_name text,
  status public.access_status not null default 'pending',
  source text not null default 'request' check (source in ('request', 'invite')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references public.profiles on delete set null
);
create index access_requests_status_idx on public.access_requests (status, created_at);
create index access_requests_decided_by_idx on public.access_requests (decided_by);

alter table public.access_requests enable row level security;
create policy "access requests: admins read" on public.access_requests
  for select to authenticated using ((select public.is_admin()));
create policy "access requests: admins add" on public.access_requests
  for insert to authenticated with check ((select public.is_admin()));
create policy "access requests: admins decide" on public.access_requests
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "access requests: admins remove" on public.access_requests
  for delete to authenticated using ((select public.is_admin()));

-- Everyone who already has an account is approved.
insert into public.access_requests (email, status, source, decided_at)
select lower(email), 'approved', 'invite', now() from auth.users where email is not null
on conflict (email) do nothing;

-- The sign-in page asks this first: 'ok' (send the link), 'pending' (request noted), or 'invalid'.
create or replace function public.sign_in_gate(p_email text, p_name text default null)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  e text := lower(trim(coalesce(p_email, '')));
  n text := nullif(left(trim(coalesce(p_name, '')), 120), '');
  s public.access_status;
begin
  if e !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' or length(e) > 254 then
    return 'invalid';
  end if;
  if exists (select 1 from auth.users where lower(email) = e) then
    return 'ok';
  end if;
  select status into s from public.access_requests where email = e;
  if s = 'approved' then
    return 'ok';
  elsif s is null then
    insert into public.access_requests (email, full_name) values (e, n) on conflict (email) do nothing;
  elsif s = 'pending' and n is not null then
    update public.access_requests set full_name = n where email = e;
  end if;
  -- A declined email hears the same as a pending one.
  return 'pending';
end;
$$;
revoke execute on function public.sign_in_gate(text, text) from public;
grant execute on function public.sign_in_gate(text, text) to anon, authenticated;

-- The login service (it connects as supabase_auth_admin) may only create accounts for approved emails,
-- so the sign-in page can't be skipped by calling the login service directly.
create or replace function public.require_approved_signup()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if session_user = 'supabase_auth_admin'
     and not exists (select 1 from public.access_requests where email = lower(new.email) and status = 'approved') then
    raise exception 'This email has not been approved yet.' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke execute on function public.require_approved_signup() from public, anon, authenticated;
create trigger auth_users_require_approval
  before insert on auth.users
  for each row execute function public.require_approved_signup();
