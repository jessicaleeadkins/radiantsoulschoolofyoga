-- Recorded lectures: YouTube recordings of training sessions, in each module and on one Recordings page, for
-- trainees who missed a session, joined by live stream, or train fully online. Everyone in that training
-- (graduates too) can watch once the module is open. Watching one through logs its hours for a teacher to confirm.

alter type public.log_kind add value if not exists 'recording';

create table public.lecture_recordings (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.modules on delete cascade,
  title text not null check (length(title) between 1 and 200),
  description text not null default '' check (length(description) <= 4000),
  url text not null check (url ~ '^https://'),
  minutes int not null check (minutes between 1 and 600),
  category_id uuid references public.ya_categories on delete set null,
  recorded_on date,
  sort int not null default 0,
  published boolean not null default true,
  created_by uuid references public.profiles on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index lecture_recordings_module_idx on public.lecture_recordings (module_id, sort);
create index lecture_recordings_category_idx on public.lecture_recordings (category_id);
create index lecture_recordings_created_by_idx on public.lecture_recordings (created_by);

alter table public.lecture_recordings enable row level security;
create policy "recordings: read when the module is open" on public.lecture_recordings
  for select to authenticated using (
    (select public.is_staff())
    or (published and public.module_is_open(module_id) and exists (
      select 1 from public.modules m where m.id = module_id and public.can_access_program(m.program)))
  );
create policy "recordings: teachers add" on public.lecture_recordings for insert to authenticated with check ((select public.is_staff()));
create policy "recordings: teachers change" on public.lecture_recordings for update to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "recordings: teachers remove" on public.lecture_recordings for delete to authenticated using ((select public.is_staff()));
create policy "active accounts only" on public.lecture_recordings as restrictive for all to authenticated
  using ((select public.is_active())) with check ((select public.is_active()));
create policy "view as is read-only: insert" on public.lecture_recordings as restrictive for insert to authenticated with check (not (select public.view_only()));
create policy "view as is read-only: update" on public.lecture_recordings as restrictive for update to authenticated using (not (select public.view_only()));
create policy "view as is read-only: delete" on public.lecture_recordings as restrictive for delete to authenticated using (not (select public.view_only()));

-- Hours from a recording point back to it, once per person.
alter table public.practice_logs add column recording_id uuid references public.lecture_recordings on delete set null;
create unique index practice_logs_recording_once on public.practice_logs (user_id, recording_id) where recording_id is not null;

-- A trainee watched a recording all the way through: log its minutes and category as contact hours,
-- pending a teacher's confirmation. The trainee can't set the minutes or category themselves.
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
  select lr.id, lr.title, lr.minutes, lr.category_id, m.program into r
    from public.lecture_recordings lr join public.modules m on m.id = lr.module_id
   where lr.id = p_recording and lr.published and public.module_is_open(lr.module_id) and public.can_access_program(m.program);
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
