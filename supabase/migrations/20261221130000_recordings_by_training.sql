-- Recorded lectures belong to a training (200-hour or 300-hour); a module is optional. A recording in a module
-- opens with that module; one without a module is there for the whole training straight away.

alter table public.lecture_recordings add column program public.program_code;
update public.lecture_recordings lr set program = m.program from public.modules m where m.id = lr.module_id;
alter table public.lecture_recordings alter column program set not null;
alter table public.lecture_recordings alter column module_id drop not null;
create index lecture_recordings_program_idx on public.lecture_recordings (program, sort);

-- A recording's module must be in its training.
create or replace function private.recording_module_matches()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.module_id is not null and not exists (
    select 1 from public.modules m where m.id = new.module_id and m.program = new.program
  ) then
    raise exception 'That module is in the other training.' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function private.recording_module_matches() from public, anon, authenticated;
create trigger lecture_recordings_module_matches before insert or update of module_id, program on public.lecture_recordings
  for each row execute function private.recording_module_matches();

drop policy "recordings: read when the module is open" on public.lecture_recordings;
create policy "recordings: read in your training" on public.lecture_recordings
  for select to authenticated using (
    (select public.is_staff())
    or (published and public.can_access_program(program) and (module_id is null or public.module_is_open(module_id)))
  );

create or replace function public.log_recording_watched(p_recording uuid)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  p public.profiles;
  r record;
  made uuid;
begin
  if (select public.view_only()) then
    raise exception 'View as is read-only' using errcode = '42501';
  end if;
  select * into p from public.profiles where id = me;
  if p.id is null or p.disabled_at is not null then
    raise exception 'Please sign in again.' using errcode = '42501';
  end if;
  select lr.id, lr.title, lr.minutes, lr.category_id, lr.program into r
    from public.lecture_recordings lr
   where lr.id = p_recording and lr.published and public.can_access_program(lr.program)
     and (lr.module_id is null or public.module_is_open(lr.module_id));
  if r.id is null then
    raise exception 'We couldn''t find that recording.' using errcode = 'P0002';
  end if;
  if p.role <> 'student' or p.level not in ('trainee', 'alumni') then
    return 'not_counted';
  end if;
  insert into public.practice_logs (user_id, program, kind, minutes, logged_on, note, category_id, contact, status, request_id, recording_id)
  values (me, r.program, 'recording', r.minutes, public.school_today(), 'Recorded lecture: ' || r.title, r.category_id, true, 'pending',
          gen_random_uuid(), r.id)
  on conflict do nothing
  returning id into made;
  return case when made is null then 'already' else 'logged' end;
end;
$$;
revoke all on function public.log_recording_watched(uuid) from public, anon;
grant execute on function public.log_recording_watched(uuid) to authenticated;
