-- Seed: cohorts from the current schedule and YA categories.
-- TODO(Jess): confirm minimums — the YA category names and minimum hours below are
-- placeholders to be checked against the current Yoga Alliance standards (admin-editable later).

insert into public.cohorts (program, name, starts_on, ends_on) values
  ('200HR', 'Radiance 200HR 2026–27', '2026-10-18', '2027-04-18'),
  ('300HR', 'Embodiment 300HR 2026–27', null, '2027-07-25');

-- Minimums are whole minutes (hours × 60).
insert into public.ya_categories (program, name, min_minutes, sort) values
  ('200HR', 'Techniques, Training & Practice', 75 * 60, 1), -- TODO(Jess): confirm minimums
  ('200HR', 'Anatomy & Physiology',            30 * 60, 2), -- TODO(Jess): confirm minimums
  ('200HR', 'Yoga Humanities',                 30 * 60, 3), -- TODO(Jess): confirm minimums
  ('200HR', 'Professional Essentials',         50 * 60, 4), -- TODO(Jess): confirm minimums
  ('200HR', 'Electives',                       15 * 60, 5), -- TODO(Jess): confirm minimums
  ('300HR', 'Techniques, Training & Practice', 50 * 60, 1), -- TODO(Jess): confirm minimums
  ('300HR', 'Anatomy & Physiology',            10 * 60, 2), -- TODO(Jess): confirm minimums
  ('300HR', 'Yoga Humanities',                 30 * 60, 3), -- TODO(Jess): confirm minimums
  ('300HR', 'Professional Essentials',         45 * 60, 4), -- TODO(Jess): confirm minimums
  ('300HR', 'Electives',                      165 * 60, 5); -- TODO(Jess): confirm minimums
