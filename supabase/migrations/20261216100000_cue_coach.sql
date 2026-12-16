-- Cue Coach: trainees practice cueing with an AI coach and get a scorecard. Teachers see sessions
-- and can leave a note. Scored practices also become pending hours for a teacher to approve.

-- A "Cue Coach" section for Roles, on for trainees and teachers (admins always see everything).
alter table public.section_access drop constraint section_access_section_check;
alter table public.section_access add constraint section_access_section_check check (section in (
  'training', 'hours', 'classes', 'library', 'community', 'coach', 'teach_review', 'teach_curriculum', 'teach_classes'
));
insert into public.section_access (role_key, section) values ('trainee', 'coach'), ('teacher', 'coach')
  on conflict do nothing;

create or replace function public.my_sections()
returns text[] language sql stable security definer set search_path = ''
as $$
  select case
    when p.role = 'admin' then array['classes', 'coach', 'community', 'hours', 'library', 'teach_classes', 'teach_curriculum', 'teach_review', 'training']
    else coalesce(
      (select array_agg(a.section order by a.section) from public.section_access a
        where a.role_key = coalesce(p.custom_role, case when p.role = 'teacher' then 'teacher' else p.level::text end)),
      '{}')
  end
  from public.profiles p where p.id = (select auth.uid());
$$;

create table public.coach_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  mode text not null check (mode in ('cue', 'ask', 'sequence', 'creative')),
  style text not null check (length(style) between 1 and 60),
  class_level text not null check (class_level in ('beginner', 'intermediate', 'advanced', 'all')),
  depth text not null check (depth in ('200', '300')),
  pose text check (pose is null or length(pose) <= 120),
  input text not null check (length(trim(input)) between 1 and 20000),
  status text not null default 'pending' check (status in ('pending', 'done', 'failed')),
  result jsonb,
  score int check (score between 0 and 100),
  minutes int check (minutes between 1 and 30),
  practice_log_id uuid references public.practice_logs on delete set null,
  teacher_note text check (teacher_note is null or length(teacher_note) <= 4000),
  teacher_note_by uuid references public.profiles on delete set null,
  teacher_note_at timestamptz,
  created_at timestamptz not null default now()
);
create index coach_sessions_user_idx on public.coach_sessions (user_id, created_at desc);
create index coach_sessions_recent_idx on public.coach_sessions (created_at desc);

alter table public.coach_sessions enable row level security;
create policy "coach sessions: own or staff read" on public.coach_sessions
  for select to authenticated using (user_id = (select auth.uid()) or (select public.is_staff()));
create policy "coach sessions: start your own" on public.coach_sessions
  for insert to authenticated with check (
    user_id = (select auth.uid()) and status = 'pending' and result is null and score is null
    and teacher_note is null and teacher_note_by is null and practice_log_id is null
  );
create policy "coach sessions: finish your own, or staff add a note" on public.coach_sessions
  for update to authenticated using (user_id = (select auth.uid()) or (select public.is_staff()))
  with check (user_id = (select auth.uid()) or (select public.is_staff()));
create policy "active accounts only" on public.coach_sessions as restrictive for all to authenticated
  using ((select public.is_active())) with check ((select public.is_active()));

-- Students finish their own sessions but never write the teacher's note; teachers only add notes.
create or replace function public.guard_coach_session()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if (select auth.uid()) is null then return new; end if;
  if new.user_id is distinct from old.user_id or new.mode is distinct from old.mode or new.input is distinct from old.input
    or new.created_at is distinct from old.created_at then
    raise exception 'a practice can''t be changed after it starts' using errcode = '42501';
  end if;
  if new.user_id = (select auth.uid()) and not public.is_staff() then
    if new.teacher_note is distinct from old.teacher_note or new.teacher_note_by is distinct from old.teacher_note_by
      or new.teacher_note_at is distinct from old.teacher_note_at then
      raise exception 'only teachers write notes' using errcode = '42501';
    end if;
    if old.status <> 'pending' then
      raise exception 'a finished practice can''t be changed' using errcode = '42501';
    end if;
  elsif new.user_id <> (select auth.uid()) then
    if new.status is distinct from old.status or new.result is distinct from old.result or new.score is distinct from old.score
      or new.minutes is distinct from old.minutes or new.practice_log_id is distinct from old.practice_log_id then
      raise exception 'teachers add notes; the practice itself stays as it was' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
create trigger coach_sessions_guard before update on public.coach_sessions
  for each row execute function public.guard_coach_session();

-- Students hear when a teacher leaves a note on their practice.
alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in (
  'module_opened', 'work_returned', 'announcement', 'forum_reply', 'forum_post', 'library_video', 'class_starting',
  'account_approved', 'enrolment_approved', 'payment_received', 'membership_active', 'membership_ended',
  'review_essay', 'review_hours', 'signup_request', 'enrolment_request', 'payment', 'membership_new', 'membership_cancelled',
  'coach_note'
));
create or replace function private.notify_coach_note()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.teacher_note is not null and new.teacher_note is distinct from old.teacher_note then
    perform private.notify(new.user_id, 'coach_note', private.name_of(new.teacher_note_by) || ' left a note on your practice',
      left(new.teacher_note, 140), '/app/coach/' || new.id, 'coach-note:' || new.id || ':' || extract(epoch from new.teacher_note_at)::bigint);
  end if;
  return null;
end;
$$;
create trigger coach_sessions_notify after update of teacher_note on public.coach_sessions
  for each row execute function private.notify_coach_note();
