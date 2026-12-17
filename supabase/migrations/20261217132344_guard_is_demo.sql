-- Only admins mark demo accounts (People → Demo accounts); students can't make themselves one.
create or replace function public.guard_profile_columns()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if (select auth.uid()) is not null and coalesce(current_setting('app.payment_sync', true), '') <> 'on' then
    if new.role is distinct from old.role and not public.is_admin() then
      raise exception 'only admins can change roles' using errcode = '42501';
    end if;
    if new.custom_role is distinct from old.custom_role and not public.is_admin() then
      raise exception 'only admins can change roles' using errcode = '42501';
    end if;
    if new.disabled_at is distinct from old.disabled_at and not public.is_admin() then
      raise exception 'only admins can turn accounts on or off' using errcode = '42501';
    end if;
    if new.is_demo is distinct from old.is_demo and not public.is_admin() then
      raise exception 'only admins can mark demo accounts' using errcode = '42501';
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
revoke all on function public.guard_profile_columns() from anon, authenticated, public;
