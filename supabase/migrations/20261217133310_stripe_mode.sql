-- Which Stripe mode (test or live) the saved webhook and billing portal belong to. Switching the key to
-- live mode means setting both up again in the live account, so the Payments page asks for one tap.
alter table public.payment_settings add column stripe_mode text check (stripe_mode is null or stripe_mode in ('test', 'live'));
