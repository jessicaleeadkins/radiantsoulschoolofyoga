-- Each person's own menu (Settings → Your menu). Null keeps the usual menu.
alter table public.profiles
  add column menu_tabs text[],
  add column teach_menu_tabs text[];

alter table public.profiles
  add constraint profiles_menu_tabs_ok check (
    menu_tabs is null
    or (cardinality(menu_tabs) <= 4 and menu_tabs <@ array['training', 'hours', 'coach', 'classes', 'library', 'community']::text[])
  ),
  add constraint profiles_teach_menu_tabs_ok check (
    teach_menu_tabs is null
    or (cardinality(teach_menu_tabs) <= 4 and teach_menu_tabs <@ array['review', 'curriculum', 'classes', 'people']::text[])
  );
