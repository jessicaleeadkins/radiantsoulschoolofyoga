-- Teacher training enrolment: a student asks, an admin approves, then paying (in full, a deposit,
-- or the first monthly payment) makes them a trainee in their cohort.

create table public.enrolments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  program public.program_code not null,
  cohort_id uuid references public.cohorts on delete set null,
  plan text not null check (plan in ('full', 'deposit', 'plan')),
  note text check (note is null or length(note) <= 2000),
  status text not null default 'requested' check (status in ('requested', 'approved', 'declined', 'enrolled')),
  paid_cents int not null default 0,
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references public.profiles
);
create unique index enrolments_one_open on public.enrolments (user_id, program) where status <> 'declined';

create or replace function public.check_enrolment()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.cohort_id is not null and (select program from public.cohorts where id = new.cohort_id) is distinct from new.program then
    raise exception 'That cohort is for a different program.' using errcode = '22023';
  end if;
  return new;
end;
$$;
create trigger enrolments_check before insert or update on public.enrolments
  for each row execute function public.check_enrolment();

alter table public.enrolments enable row level security;
create policy "enrolments: own or staff read" on public.enrolments
  for select to authenticated using (user_id = (select auth.uid()) or (select public.is_staff()));
create policy "enrolments: ask for yourself" on public.enrolments
  for insert to authenticated with check (user_id = (select auth.uid()) and status = 'requested' and paid_cents = 0);
create policy "enrolments: admins decide" on public.enrolments
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "active accounts only" on public.enrolments as restrictive for all to authenticated
  using ((select public.is_active())) with check ((select public.is_active()));

-- Payments toward an enrolment count once, and the first one enrols.
create or replace function public.stripe_sync_purchase(
  p_secret text, p_session text, p_user uuid, p_kind text, p_item uuid, p_attendance text, p_amount int, p_list int
) returns void language plpgsql security definer set search_path = ''
as $$
declare
  e public.enrolments;
  inserted boolean;
begin
  perform private.check_sync_secret(p_secret);
  if p_kind like 'ytt_%' then
    select * into e from public.enrolments where id = p_item;
    if e.id is null or e.user_id is distinct from p_user or e.status not in ('approved', 'enrolled') then
      raise exception 'That payment doesn''t match an approved enrolment.' using errcode = '22023';
    end if;
  end if;

  insert into public.purchases (stripe_session_id, user_id, kind, item_id, attendance, amount_cents, list_cents)
    values (p_session, p_user, p_kind, p_item, p_attendance, p_amount, p_list)
  on conflict (stripe_session_id) do nothing;
  get diagnostics inserted = row_count;

  if inserted and p_kind like 'ytt_%' then
    update public.enrolments set paid_cents = paid_cents + p_amount, status = 'enrolled' where id = e.id;
    perform set_config('app.payment_sync', 'on', true);
    update public.profiles
      set level = case when level in ('free', 'member') then 'trainee'::public.account_level else level end,
          program = e.program,
          cohort_id = coalesce(e.cohort_id, cohort_id)
      where id = p_user and role = 'student';
  end if;
end;
$$;
