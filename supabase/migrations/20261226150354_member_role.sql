-- A Member role for people who take classes but aren't in a training. (Its own step: a new value can't be
-- used in the same transaction that adds it.)
alter type public.user_role add value if not exists 'member' before 'student';
