# Radiant Soul Training Platform

The student and teacher app for Radiant Soul School of Yoga, served at `app.radiantsoulschoolofyoga.com`.
The marketing site stays where it is.

- **App:** Next.js 15 (App Router) on Vercel
- **Data and sign-in:** Supabase project `radiant-soul-platform` (ref `lnxsagfqmltgdwayulan`, us-east-1)
- **Plan:** [`docs/superpowers/plans/2026-12-14-foundation.md`](docs/superpowers/plans/2026-12-14-foundation.md) (Foundation, plan 1 of 5)

## Run it locally

```bash
npm install
cp .env.example .env.local   # then fill in the keys below
npm run dev                  # http://localhost:3000
npm test                     # Vitest unit and component tests
```

| Variable | Where to find it |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://lnxsagfqmltgdwayulan.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API Keys → anon / publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | Same page, secret key. Server only; never in browser code. |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` locally, `https://app.radiantsoulschoolofyoga.com` in production |

## Database

The schema lives in `supabase/migrations/` and is **already applied** to the hosted project, with the seed
(two cohorts and the YA categories) loaded.

```bash
npx supabase login
npx supabase link --project-ref lnxsagfqmltgdwayulan
npx supabase start && npx supabase test db   # pgTAP tests in supabase/tests/ against a local copy
npx supabase db push                          # apply new migrations to the hosted project
npx supabase gen types typescript --linked > lib/database.types.ts
```

**To confirm:** the YA category minimums in `supabase/seed.sql` are placeholders (marked `TODO(Jess)`).
Edit them in the Supabase table editor (`ya_categories.min_minutes`, in minutes) once checked against the
current Yoga Alliance standards.

## Deploy (one-time setup)

1. **Vercel:** New Project → import `jessicaleeadkins/radiantsoulschoolofyoga`. Add the four variables above
   (production `NEXT_PUBLIC_SITE_URL=https://app.radiantsoulschoolofyoga.com`). Deploy.
2. **Domain:** in the Vercel project → Domains, add `app.radiantsoulschoolofyoga.com`, then add the CNAME record
   Vercel shows at the domain's DNS host.
3. **Supabase sign-in links:** Authentication → URL Configuration →
   Site URL `https://app.radiantsoulschoolofyoga.com`; Redirect URLs add
   `https://app.radiantsoulschoolofyoga.com/auth/callback` (and `http://localhost:3000/auth/callback` for local work).
4. **Staff roles:** after Jess and Stephanie have each signed in once, run in the Supabase SQL editor:
   ```sql
   update public.profiles set role = 'admin'   where id = (select id from auth.users where email = '<jess email>');
   update public.profiles set role = 'teacher' where id = (select id from auth.users where email = '<stephanie email>');
   ```
   Enroll students from **Teacher view → People and programs** (`/teach/people`): pick the program and cohort and
   they become a trainee. A student is in one program at a time; every hour they log is saved under that program
   by the database, and earlier hours stay on record.
5. **Check it live:** sign in by email link → log a practice as a student → approve it at `/teach/hours`
   as a teacher → the student's ring on `/app/hours` moves.

## How it fits together

- Sign-in is by emailed link only (`/login` → `/auth/callback` → `/app`). `middleware.ts` keeps signed-out
  visitors out of `/app` and `/teach`.
- Rules that decide hours or levels are pure functions with tests: `lib/hours.ts`, `lib/levels.ts`,
  `lib/practice.ts`, `lib/review.ts`.
- The database decides who sees and changes what (row-level security on every table): students see only
  their own logs and can only add pending ones, always under their assigned program; only teachers and admins
  enroll students and approve hours.
- All dates use the school time zone, `America/New_York`. Hours are stored in whole minutes.
