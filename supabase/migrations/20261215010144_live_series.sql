-- Repeating live classes: one series row holds the rule; each class in it is a live_classes row.

create table public.live_class_series (
  id uuid primary key default gen_random_uuid(),
  freq text not null check (freq in ('daily', 'weekly', 'monthly')),
  every int not null default 1 check (every between 1 and 52),
  weekdays int[] not null default '{}',
  monthly_by text not null default 'date' check (monthly_by in ('date', 'weekday')),
  until date not null,
  created_by uuid references public.profiles,
  created_at timestamptz not null default now()
);
create index live_class_series_created_by_idx on public.live_class_series (created_by);

alter table public.live_class_series enable row level security;
create policy "live class series: staff read" on public.live_class_series
  for select to authenticated using ((select public.is_staff()));
create policy "live class series: staff insert" on public.live_class_series
  for insert to authenticated with check ((select public.is_staff()));
create policy "live class series: staff update" on public.live_class_series
  for update to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "live class series: staff delete" on public.live_class_series
  for delete to authenticated using ((select public.is_staff()));

alter table public.live_classes add column series_id uuid references public.live_class_series on delete set null;
create index live_classes_series_idx on public.live_classes (series_id, starts_at);
