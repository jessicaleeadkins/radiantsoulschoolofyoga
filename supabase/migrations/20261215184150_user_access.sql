-- Admins can turn an account off (it keeps its work; it sees and changes nothing) and back on,
-- and set a temporary password.

alter table public.profiles add column disabled_at timestamptz;

create or replace function public.is_active()
returns boolean language sql stable security definer set search_path = ''
as $$
  select not exists (select 1 from public.profiles where id = (select auth.uid()) and disabled_at is not null);
$$;
revoke execute on function public.is_active() from public, anon;
grant execute on function public.is_active() to authenticated;

-- Every table with row-level security: a turned-off account reads and writes nothing.
-- (A table added later needs this policy too.)
do $$
declare t record;
begin
  for t in
    select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity and c.relname <> 'profiles'
  loop
    execute format(
      'create policy "active accounts only" on public.%I as restrictive for all to authenticated '
      'using ((select public.is_active())) with check ((select public.is_active()))', t.relname);
  end loop;
end $$;
-- Their own profile stays readable, so the app can tell them their account is off.
create policy "active accounts only" on public.profiles as restrictive for all to authenticated
  using ((select public.is_active()) or id = (select auth.uid()))
  with check ((select public.is_active()));

-- Only admins turn accounts on and off.
create or replace function public.guard_profile_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null then
    if new.role is distinct from old.role and not public.is_admin() then
      raise exception 'only admins can change roles' using errcode = '42501';
    end if;
    if new.disabled_at is distinct from old.disabled_at and not public.is_admin() then
      raise exception 'only admins can turn accounts on or off' using errcode = '42501';
    end if;
    if not public.is_staff() then
      if new.level is distinct from old.level
        or new.program is distinct from old.program
        or new.cohort_id is distinct from old.cohort_id
        or new.modules_paused is distinct from old.modules_paused
        or new.email is distinct from old.email
        or new.id is distinct from old.id then
        raise exception 'only staff can change level, role, program, cohort or modules_paused'
          using errcode = '42501';
      end if;
    end if;
  end if;
  return new;
end;
$$;

-- Turn an account off or on. Off also bans the login, so new sign-ins and session refreshes fail.
create or replace function public.set_account_active(p_user uuid, p_active boolean)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can do that.' using errcode = '42501';
  end if;
  if p_user = (select auth.uid()) then
    raise exception 'You can''t turn off your own account.' using errcode = '22023';
  end if;
  update public.profiles set disabled_at = case when p_active then null else coalesce(disabled_at, now()) end where id = p_user;
  update auth.users set banned_until = case when p_active then null else 'infinity'::timestamptz end where id = p_user;
end;
$$;
revoke execute on function public.set_account_active(uuid, boolean) from public, anon;
grant execute on function public.set_account_active(uuid, boolean) to authenticated;

-- An admin sets a temporary password; the person can change it in Settings.
create or replace function public.admin_set_password(p_user uuid, p_password text)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can do that.' using errcode = '42501';
  end if;
  if length(coalesce(p_password, '')) < 8 or length(p_password) > 72 then
    raise exception 'Please use 8 to 72 characters.' using errcode = '22023';
  end if;
  update auth.users
    set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')), updated_at = now()
    where id = p_user;
end;
$$;
revoke execute on function public.admin_set_password(uuid, text) from public, anon;
grant execute on function public.admin_set_password(uuid, text) to authenticated;

-- The sign-in page tells a turned-off account so, instead of sending a link that won't work.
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
  if exists (select 1 from auth.users u join public.profiles p on p.id = u.id where lower(u.email) = e and p.disabled_at is not null) then
    return 'off';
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
  return 'pending';
end;
$$;
