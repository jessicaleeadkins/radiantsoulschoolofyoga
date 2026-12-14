-- is_staff() only tells the caller whether they themselves are staff; signed-out callers have no use for it.
revoke execute on function public.is_staff() from public, anon;
grant execute on function public.is_staff() to authenticated;
