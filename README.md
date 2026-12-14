# Radiant Soul Training Platform

Next.js (App Router) on Vercel + Supabase (Auth, Postgres with row-level security).
Live at **https://app.radiantsoulschoolofyoga.com**. The marketing site stays where it is.

## What's here (Plan 1: Foundation)

- Email-link sign-in (no passwords). `/app` and `/teach` need a signed-in person.
- Student home with tiles by account level, **Log practice**, and **My Hours** (Yoga Alliance rings).
- Teachers confirm logged practice at **/teach/hours**; only confirmed logs count.
- Hours are kept in minutes and shown as hours with one decimal. School time zone: America/New_York.

## Environment variables

| Name | Where | Value |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | all | `https://lnxsagfqmltgdwayulan.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | all | Supabase publishable key (Project Settings → API Keys) |
| `NEXT_PUBLIC_SITE_URL` | production | `https://app.radiantsoulschoolofyoga.com` (previews fall back to their own URL) |
| `SUPABASE_SERVICE_ROLE_KEY` | not used yet | Server-only. Add when Plan 3 (Stripe webhooks) needs it. |

Copy `.env.example` to `.env.local` for local work.

## Commands

```bash
npm install
npm run dev          # http://localhost:3000
npm test             # Vitest (runs with NODE_ENV=test)
npm run build
```

Vercel runs `npm run vercel-build` = tests, then `next build`. **A failing test stops the deploy.**

## Database

Migrations live in `supabase/migrations/` and match what is applied to the hosted project
`radiant-soul-platform` (ref `lnxsagfqmltgdwayulan`).

```bash
supabase link --project-ref lnxsagfqmltgdwayulan
supabase start && supabase test db      # pgTAP tests in supabase/tests/
supabase db push                        # apply new migrations to the hosted project
supabase gen types typescript --linked > lib/database.types.ts
```

`supabase/seed.sql` holds the two cohorts and the YA categories. **The category minimums are
placeholders — confirm them** (marked `TODO(Jess)`).

## Deploy checklist

1. **Domain:** at the DNS host for radiantsoulschoolofyoga.com (WordPress.com), add
   `CNAME  app  →  68b8e9b096c07f83.vercel-dns-017.com`.
2. **Supabase Auth → URL Configuration:** Site URL `https://app.radiantsoulschoolofyoga.com`;
   add redirect `https://app.radiantsoulschoolofyoga.com/auth/callback`.
3. **Git:** connect the GitHub repo in Vercel (Project → Settings → Git) so pushes deploy.
4. **Roles:** after Jess and Stephanie each sign in once, run in the Supabase SQL editor:
   ```sql
   update public.profiles set role = 'admin'   where email = '<jess email>';
   update public.profiles set role = 'teacher' where email = '<stephanie email>';
   -- enrol a trainee
   update public.profiles set level = 'trainee', program = '200HR',
     cohort_id = (select id from public.cohorts where program = '200HR') where email = '<student email>';
   ```
5. **Check:** sign in by email link, log a practice as a student, confirm it as a teacher, see the ring move.

Supabase's built-in email sender is rate-limited and meant for testing. Before inviting the cohort,
add custom SMTP (Resend arrives in Plan 5) under Supabase Auth → SMTP.
