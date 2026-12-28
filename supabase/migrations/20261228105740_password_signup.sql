-- Password sign-up: people sign in the moment they register, then verify their email when they can.
-- A phone number (optional, seen only by the person and staff) and when their email was proven.
alter table public.profiles
  add column phone text check (phone is null or phone ~ '^\+[0-9]{8,15}$'),
  add column email_verified_at timestamptz;

-- Everyone Supabase already confirmed counts as verified.
update public.profiles p set email_verified_at = u.email_confirmed_at
from auth.users u
where u.id = p.id and u.email_confirmed_at is not null;

-- A new account keeps the phone it registered with, when it's a real number.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, level, role, phone)
  values (
    new.id,
    lower(new.email),
    new.raw_user_meta_data ->> 'full_name',
    'free',
    'member',
    case when new.raw_user_meta_data ->> 'contact_phone' ~ '^\+[0-9]{8,15}$' then new.raw_user_meta_data ->> 'contact_phone' end
  );
  return new;
end;
$$;

-- Only an emailed link (or an admin) marks an email as verified.
create or replace function public.guard_email_verified()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.email_verified_at is distinct from old.email_verified_at
     and (select auth.uid()) is not null
     and coalesce(current_setting('app.email_verify', true), '') <> 'on'
     and not public.is_admin() then
    raise exception 'only an emailed link verifies an email' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger guard_email_verified
  before update on public.profiles
  for each row execute function public.guard_email_verified();

-- Called after someone signs in. Marks their email verified when this session came from an emailed link
-- (the sign-in method is in the signed session token, so it can't be faked). Returns whether it's verified.
create or replace function public.mark_email_verified()
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  amr jsonb := coalesce((select auth.jwt()) -> 'amr', '[]'::jsonb);
begin
  if uid is null then
    return false;
  end if;
  -- An admin viewing as someone didn't prove that person's email.
  if (select public.view_only()) or jsonb_typeof(amr) <> 'array' or not exists (
    select 1 from jsonb_array_elements(amr) a
    where a ->> 'method' in ('otp', 'magiclink', 'recovery', 'invite', 'email/signup', 'email_change')
  ) then
    return exists (select 1 from public.profiles where id = uid and email_verified_at is not null);
  end if;
  perform set_config('app.email_verify', 'on', true);
  update public.profiles set email_verified_at = now() where id = uid and email_verified_at is null;
  perform set_config('app.email_verify', '', true);
  return true;
end;
$$;

revoke all on function public.mark_email_verified() from public, anon;
grant execute on function public.mark_email_verified() to authenticated;
