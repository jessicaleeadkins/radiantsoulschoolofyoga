-- Seed for local development (supabase db reset). The hosted project already has these rows.

insert into public.cohorts (program, name, starts_on, ends_on) values
  ('200HR', 'Radiance 200HR 2026–27', '2026-10-18', '2027-04-18'),
  ('300HR', 'Embodiment 300HR 2026–27', null, '2027-07-25');

-- Yoga Alliance categories. Minutes are minimums per category.
-- TODO(Jess): confirm minimums (admin-editable later).
insert into public.ya_categories (program, name, min_minutes, sort) values
  ('200HR', 'Techniques, Training & Practice', 4500, 1),  -- TODO(Jess): confirm minimums
  ('200HR', 'Anatomy & Physiology',            1800, 2),  -- TODO(Jess): confirm minimums
  ('200HR', 'Yoga Humanities',                 1800, 3),  -- TODO(Jess): confirm minimums
  ('200HR', 'Professional Essentials',         3000, 4),  -- TODO(Jess): confirm minimums
  ('200HR', 'Electives',                        900, 5),  -- TODO(Jess): confirm minimums
  ('300HR', 'Techniques, Training & Practice', 3000, 1),  -- TODO(Jess): confirm minimums
  ('300HR', 'Anatomy & Physiology',             600, 2),  -- TODO(Jess): confirm minimums
  ('300HR', 'Yoga Humanities',                 1800, 3),  -- TODO(Jess): confirm minimums
  ('300HR', 'Professional Essentials',         2700, 4),  -- TODO(Jess): confirm minimums
  ('300HR', 'Electives',                       9900, 5);  -- TODO(Jess): confirm minimums
