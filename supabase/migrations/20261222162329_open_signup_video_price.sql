-- Open registration and a price for one video.
--
-- Anyone can now make a free account straight away: a new email gets a sign-in link instead of waiting
-- for an admin. Someone an admin declined still can't. Buying one video (unlimited watching, for good)
-- gets its own price, separate from dropping in to a live class.

alter table public.access_requests drop constraint access_requests_source_check;
alter table public.access_requests add constraint access_requests_source_check check (source in ('request', 'invite', 'register'));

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
  if s = 'declined' then
    return 'pending';
  elsif s is null then
    insert into public.access_requests (email, full_name, status, source, decided_at) values (e, n, 'approved', 'register', now());
  elsif s = 'pending' then
    update public.access_requests set status = 'approved', decided_at = now(), full_name = coalesce(n, full_name) where email = e;
  end if;
  return 'ok';
end;
$$;

alter table public.payment_settings add column video_cents int not null default 2000 check (video_cents between 0 and 1000000);
