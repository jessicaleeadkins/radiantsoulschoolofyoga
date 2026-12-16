-- More Cue Coach: class pacing and Dharma talk practices, themes, challenges teachers assign to a
-- cohort, and Sanskrit flashcards with each student's progress.

alter table public.coach_sessions drop constraint coach_sessions_mode_check;
alter table public.coach_sessions add constraint coach_sessions_mode_check
  check (mode in ('cue', 'ask', 'sequence', 'creative', 'class', 'dharma'));
alter table public.coach_sessions drop constraint coach_sessions_minutes_check;
alter table public.coach_sessions add constraint coach_sessions_minutes_check check (minutes between 1 and 60);
alter table public.coach_sessions
  add column theme text check (theme is null or length(theme) <= 200),
  add column seconds int check (seconds is null or seconds between 1 and 7200);

-- Challenges: a teacher sets a prompt for a cohort (or everyone in a training).
create table public.coach_challenges (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 120),
  prompt text not null check (length(trim(prompt)) between 1 and 2000),
  mode text not null check (mode in ('cue', 'sequence', 'class', 'dharma')),
  style text not null check (length(style) between 1 and 60),
  class_level text not null default 'all' check (class_level in ('beginner', 'intermediate', 'advanced', 'all')),
  pose text check (pose is null or length(pose) <= 120),
  theme text check (theme is null or length(theme) <= 200),
  program public.program_code,
  cohort_id uuid references public.cohorts on delete cascade,
  due_on date,
  published boolean not null default true,
  created_by uuid references public.profiles on delete set null,
  created_at timestamptz not null default now()
);
create index coach_challenges_recent_idx on public.coach_challenges (created_at desc);

alter table public.coach_sessions add column challenge_id uuid references public.coach_challenges on delete set null;
create index coach_sessions_challenge_idx on public.coach_sessions (challenge_id) where challenge_id is not null;

-- Who a challenge is for.
create or replace function public.challenge_is_for(p_challenge public.coach_challenges, p_user uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = p_user and p.disabled_at is null
      and (p.role in ('teacher', 'admin') or (p.level = 'trainee'
        and (p_challenge.program is null or p.program = p_challenge.program)
        and (p_challenge.cohort_id is null or p.cohort_id = p_challenge.cohort_id)))
  );
$$;

alter table public.coach_challenges enable row level security;
create policy "coach challenges: staff manage" on public.coach_challenges for all to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "coach challenges: trainees see theirs" on public.coach_challenges for select to authenticated
  using (published and public.challenge_is_for(coach_challenges, (select auth.uid())));
create policy "active accounts only" on public.coach_challenges as restrictive for all to authenticated
  using ((select public.is_active())) with check ((select public.is_active()));

-- A practice can only answer a challenge that's for that person.
create or replace function public.check_coach_challenge()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare c public.coach_challenges;
begin
  if new.challenge_id is null then return new; end if;
  select * into c from public.coach_challenges where id = new.challenge_id;
  if c.id is null or not c.published or not public.challenge_is_for(c, new.user_id) then
    raise exception 'that challenge isn''t yours' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger coach_sessions_challenge before insert on public.coach_sessions
  for each row execute function public.check_coach_challenge();

-- Trainees hear about a new challenge.
alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in (
  'module_opened', 'work_returned', 'announcement', 'forum_reply', 'forum_post', 'library_video', 'class_starting',
  'account_approved', 'enrolment_approved', 'payment_received', 'membership_active', 'membership_ended',
  'review_essay', 'review_hours', 'signup_request', 'enrolment_request', 'payment', 'membership_new', 'membership_cancelled',
  'coach_note', 'coach_challenge'
));
create or replace function private.notify_challenge()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.published and (tg_op = 'INSERT' or not old.published) then
    perform private.notify(p.id, 'coach_challenge', 'New Cue Coach challenge', new.title, '/app/coach/challenges', 'challenge:' || new.id)
    from public.profiles p
    where p.role = 'student' and p.level = 'trainee' and public.challenge_is_for(new, p.id);
  end if;
  return null;
end;
$$;
create trigger coach_challenges_notify after insert or update of published on public.coach_challenges
  for each row execute function private.notify_challenge();

-- Sanskrit flashcards: each student's box (1-5) and when a card is next due.
create table public.sanskrit_progress (
  user_id uuid not null references public.profiles on delete cascade,
  term text not null check (length(term) between 1 and 80),
  box int not null default 1 check (box between 1 and 5),
  due_on date not null,
  reviews int not null default 0 check (reviews >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, term)
);
alter table public.sanskrit_progress enable row level security;
create policy "sanskrit progress: your own" on public.sanskrit_progress for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "active accounts only" on public.sanskrit_progress as restrictive for all to authenticated
  using ((select public.is_active())) with check ((select public.is_active()));
