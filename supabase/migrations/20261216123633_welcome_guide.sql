-- Where each person is in the welcome guide.
alter table public.profiles
  -- When the first sign-in tour was finished or skipped.
  add column welcome_seen_at timestamptz,
  -- The last What's new note seen.
  add column whats_new_seen text,
  -- Getting started items marked done by hand.
  add column guide_done text[] not null default '{}',
  -- The Getting started card is hidden from Home.
  add column guide_hidden boolean not null default false;

alter table public.profiles add constraint profiles_guide_done_ok check (cardinality(guide_done) <= 40);

-- People already using the app have been welcomed; they get the What's new note instead of the first tour.
update public.profiles set welcome_seen_at = now() where welcome_seen_at is null;
