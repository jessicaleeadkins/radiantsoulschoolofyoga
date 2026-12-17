-- Hands-on assists practice (300-hour): a scenario, a choice to touch or not, consent, where the hands go and
-- which way, and the spoken cue. Scenarios are drafted by the AI or a teacher and go live once a teacher
-- approves them. The answer key is never sent to students before they answer.

create table public.assist_scenarios (
  id uuid primary key default gen_random_uuid(),
  pose text not null check (length(trim(pose)) between 1 and 120),
  title text not null check (length(trim(title)) between 1 and 160),
  -- What the trainee reads: the student in front of them.
  situation text not null check (length(trim(situation)) between 1 and 1500),
  -- The key.
  should_touch boolean not null default true,
  regions text[] not null default '{}' check (regions <@ array[
    'shoulders', 'shoulder-blades', 'upper-arms', 'hands', 'ribs', 'lower-back', 'sacrum', 'hips',
    'thighs', 'backs-of-thighs', 'knees', 'shins', 'feet'
  ]::text[]),
  -- Which way each hand guides: region → ground, lengthen, rotate, steady or lift.
  directions jsonb not null default '{}'::jsonb check (jsonb_typeof(directions) = 'object'),
  key_cue text check (key_cue is null or length(key_cue) <= 1000),
  -- The no-touch option: a verbal cue or a prop. Required when touch isn't right.
  alternative text check (alternative is null or length(alternative) <= 1000),
  why text check (why is null or length(why) <= 2000),
  contraindications text check (contraindications is null or length(contraindications) <= 1000),
  status text not null default 'draft' check (status in ('draft', 'approved')),
  drafted_by_ai boolean not null default false,
  created_by uuid references public.profiles on delete set null default auth.uid(),
  approved_by uuid references public.profiles on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (should_touch or (cardinality(regions) = 0 and alternative is not null)),
  check (not should_touch or cardinality(regions) > 0),
  check (status = 'draft' or approved_by is not null)
);
create index assist_scenarios_status_idx on public.assist_scenarios (status, pose);
create index assist_scenarios_created_by_idx on public.assist_scenarios (created_by);
create index assist_scenarios_approved_by_idx on public.assist_scenarios (approved_by);

alter table public.assist_scenarios enable row level security;
-- Teachers only: the table holds the answer keys. Students get scenarios through assist_practice_list().
create policy "assist scenarios: teachers only" on public.assist_scenarios
  for all to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "active accounts only" on public.assist_scenarios as restrictive for all to authenticated
  using ((select public.is_active())) with check ((select public.is_active()));

-- Assist practices are Coach practices.
alter table public.coach_sessions drop constraint coach_sessions_mode_check;
alter table public.coach_sessions add constraint coach_sessions_mode_check
  check (mode in ('cue', 'ask', 'sequence', 'creative', 'class', 'dharma', 'assist'));
alter table public.coach_sessions add column assist_scenario_id uuid references public.assist_scenarios on delete set null;
create index coach_sessions_assist_idx on public.coach_sessions (assist_scenario_id) where assist_scenario_id is not null;

-- Who practices assists: teachers, and 300-hour trainees and graduates.
create or replace function public.can_practice_assists()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.disabled_at is null
      and (p.role in ('teacher', 'admin') or (p.program = '300HR' and p.level in ('trainee', 'alumni')))
  );
$$;

-- Approved scenarios, without their answers.
create or replace function public.assist_practice_list()
returns table (id uuid, pose text, title text, situation text)
language sql stable security definer set search_path = ''
as $$
  select s.id, s.pose, s.title, s.situation
  from public.assist_scenarios s
  where s.status = 'approved' and (select public.can_practice_assists())
  order by s.pose, s.title;
$$;

-- The answer for a practice the caller has already sent (their answer is saved in the session first).
create or replace function public.assist_key(p_session uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'should_touch', s.should_touch, 'regions', to_jsonb(s.regions), 'directions', s.directions,
    'key_cue', s.key_cue, 'alternative', s.alternative, 'why', s.why, 'contraindications', s.contraindications
  )
  from public.coach_sessions c
  join public.assist_scenarios s on s.id = c.assist_scenario_id
  where c.id = p_session and c.mode = 'assist'
    and (c.user_id = (select auth.uid()) or (select public.is_staff()));
$$;

revoke all on function public.can_practice_assists() from public, anon;
revoke all on function public.assist_practice_list() from public, anon;
revoke all on function public.assist_key(uuid) from public, anon;
grant execute on function public.can_practice_assists() to authenticated;
grant execute on function public.assist_practice_list() to authenticated;
grant execute on function public.assist_key(uuid) to authenticated;
