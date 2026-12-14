# Foundation (Plan 1 of 5) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stand up the app shell with email-link sign-in, account levels, the student home screen, and Yoga Alliance hour tracking (attendance + self-logged practice with teacher approval).

**Architecture:** Next.js App Router web app on Vercel talking to Supabase (Auth, Postgres with row-level security). Business rules that decide money or credentials (hour totals, level changes) are pure TypeScript functions with unit tests; the database enforces who can see and write what.

**Tech Stack:** Next.js 15 (App Router, TypeScript, Server Actions), Tailwind CSS, `@supabase/ssr` + `@supabase/supabase-js`, Zod, Vitest + Testing Library, Supabase CLI with pgTAP (`supabase test db`).

**Spec:** Radiant Soul Training Platform — Design (Claude Doc): https://claude.ai/artifact/RGKZG6ZuD7bv2MpJQtdbnC

**Phase 1 is split into five plans, each shipping working software:**
1. Foundation (this plan)
2. Training modules, assignments, review queue, certificates + verify page
3. Payments: Stripe tuition/plans/membership/drop-ins/workshops, Pay-It-Forward, Stripe Tax
4. Live classes + video library (Mux, Daily), check-in booking (Cal.com), assist consent, content notes
5. Automated emails (Resend), announcements, cohort chat, Facebook link

Phase 1 must be live before the 200HR graduation on **April 18, 2027**.

## Global Constraints

- Supabase project: `radiant-soul-platform` (ref `lnxsagfqmltgdwayulan`, us-east-1).
- App URL: `app.radiantsoulschoolofyoga.com`; the existing marketing site stays as is.
- Sign-in is by emailed link only. No passwords anywhere.
- Account levels, exactly: `free`, `member`, `trainee`, `alumni`. Roles, exactly: `student`, `teacher`, `admin`.
- Programs, exactly: `200HR` (Radiance), `300HR` (Embodiment).
- School time zone for all dates: `America/New_York`.
- Hours are stored and summed in whole minutes; shown as hours with one decimal.
- A session block counts toward exactly one YA category per program (no double counting).
- Self-logged hours count only after a teacher approves them.
- Every screen has one main button; body text at least 18px; layouts work at 375px wide.
- Nothing a person made is ever deleted by a level change.

## Review Focus

1. **Double-tapped "Log practice"** → one log, not two. Test in Task 6 (`ignores a duplicate submit with the same requestId`).
2. **A log dated "today" late in the evening Eastern time** is not rejected as a future date because the server runs in UTC. Test in Task 6 (`accepts today in America/New_York at 11:30pm`).
3. **A teacher re-tags a block's category after attendance was taken** → the student's rings move to the new category with no double count. Test in Task 3 (`recomputes when a block's category changes`).
4. **A 200HR graduate starts the 300HR** → 200HR hours do not fill 300HR rings. Test in Task 3 (`only counts blocks and logs for the requested program`).
5. **An alumna's membership lapses** → she stays alumni, not free. Test in Task 4 (`membership_ended keeps alumni`).

---

### Task 1: App scaffold

**Files:**
- Create: Next.js app at repo root (`app/`, `package.json`, `tailwind.config.ts`), `vitest.config.ts`, `vitest.setup.ts`, `.env.example`, `lib/supabase/server.ts`, `lib/supabase/browser.ts`
- Test: `app/__tests__/page.test.tsx`

**Interfaces:**
- Produces: `createServerClient(): SupabaseClient` (server components/actions, cookie-based), `createBrowserClient(): SupabaseClient`.
- `.env.example` keys: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SITE_URL`.

- [ ] **Step 1:** `npx create-next-app@latest . --ts --tailwind --app --eslint --no-src-dir --import-alias "@/*"`; add `vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/jest-dom @supabase/ssr @supabase/supabase-js zod`.
- [ ] **Step 2: Write the failing test** — `renders the school name`: render `app/page.tsx`; expect text `Radiant Soul School of Yoga` and a link named `Log in` to `/login`.
- [ ] **Step 3:** Run `npx vitest run app/__tests__/page.test.tsx` → FAIL.
- [ ] **Step 4:** Replace the landing page with the school name and a single `Log in` button; add the two Supabase client helpers per `@supabase/ssr` docs.
- [ ] **Step 5:** Run the test → PASS. Run `npm run build` → succeeds.
- [ ] **Step 6:** Commit `chore: scaffold Next.js app with Vitest and Supabase clients`.

### Task 2: Database schema and security rules

**Files:**
- Create: `supabase/config.toml` (via `supabase init`), `supabase/migrations/20261214000001_foundation.sql`, `supabase/seed.sql`
- Test: `supabase/tests/foundation_test.sql` (pgTAP)

**Interfaces:**
- Produces tables (all with `id uuid primary key default gen_random_uuid()` unless noted):
  - `profiles` (`id uuid pk references auth.users on delete cascade`, `full_name text`, `level account_level not null default 'free'`, `role user_role not null default 'student'`, `program program_code null`, `cohort_id uuid null references cohorts`, `modules_paused boolean not null default false`, `created_at timestamptz default now()`)
  - `cohorts` (`program program_code not null`, `name text not null`, `starts_on date`, `ends_on date`)
  - `ya_categories` (`program program_code not null`, `name text not null`, `min_minutes int not null check (min_minutes >= 0)`, `sort int not null`)
  - `session_blocks` (`title text not null`, `held_on date not null`, `minutes int not null check (minutes > 0)`, `block_type block_type not null`)
  - `block_categories` (`block_id uuid references session_blocks on delete cascade`, `program program_code`, `category_id uuid references ya_categories on delete restrict`, **`unique (block_id, program)`**)
  - `attendance` (`block_id uuid references session_blocks on delete cascade`, `user_id uuid references profiles on delete cascade`, `unique (block_id, user_id)`)
  - `practice_logs` (`user_id uuid references profiles`, `program program_code not null`, `kind log_kind not null`, `minutes int not null check (minutes between 1 and 600)`, `logged_on date not null`, `note text`, `contact boolean not null default false`, `category_id uuid references ya_categories on delete restrict`, `status log_status not null default 'pending'`, `reviewed_by uuid null references profiles`, `request_id uuid not null unique`)
- Enums: `account_level ('free','member','trainee','alumni')`, `user_role ('student','teacher','admin')`, `program_code ('200HR','300HR')`, `block_type ('together','breakout','asana_lab')`, `log_kind ('class','meditation','self_practice','teaching')`, `log_status ('pending','approved','rejected')`.
- Function `is_staff() returns boolean` (role in teacher/admin for `auth.uid()`), `security definer`.
- Trigger on `auth.users` insert → `profiles` row with level `free`, role `student`.

- [ ] **Step 1: Write the failing pgTAP tests:**
  - `new auth user gets a free student profile`
  - `second category for the same block and program is rejected` (expect unique violation `23505`)
  - `student reads only their own practice_logs` (two students; set `request.jwt.claims`; count = 1)
  - `student cannot insert a log with status approved` (expect RLS violation `42501`)
  - `student cannot update status of their own log`
  - `teacher can update status to approved`
  - `deleting a category that has logs is rejected` (expect `23503`)
- [ ] **Step 2:** Run `supabase start && supabase test db` → FAIL (tables missing).
- [ ] **Step 3:** Write the migration. RLS on every table. Policies: students select own `profiles`/`attendance`/`practice_logs`; students insert `practice_logs` only with `user_id = auth.uid()` and `status = 'pending'`; students may not update `level`, `role`, `modules_paused`, `status`; staff (`is_staff()`) select/update all; everyone signed in selects `cohorts`, `ya_categories`, `session_blocks`, `block_categories`.
- [ ] **Step 4:** Seed: two cohorts from the current schedule (200HR Oct 18, 2026–Apr 18, 2027; 300HR to Jul 25, 2027) and the YA categories with minimums as placeholders flagged `-- TODO(Jess): confirm minimums` (admin-editable later).
- [ ] **Step 5:** Run `supabase test db` → all PASS.
- [ ] **Step 6:** Apply to the hosted project (`supabase db push` against ref `lnxsagfqmltgdwayulan`); run `supabase gen types typescript --linked > lib/database.types.ts`.
- [ ] **Step 7:** Commit `feat: foundation schema with RLS and pgTAP tests`.

### Task 3: Hour totals (pure function)

**Files:**
- Create: `lib/hours.ts`
- Test: `lib/__tests__/hours.test.ts`

**Interfaces:**
- Consumes: row shapes from `lib/database.types.ts`.
- Produces:
  ```ts
  type CategoryProgress = { categoryId: string; name: string; minutes: number; minMinutes: number; percent: number };
  function computeHours(input: {
    program: '200HR' | '300HR';
    categories: { id: string; program: string; name: string; min_minutes: number; sort: number }[];
    blocks: { id: string; minutes: number }[];
    blockCategories: { block_id: string; program: string; category_id: string }[];
    attendedBlockIds: string[];
    logs: { program: string; minutes: number; category_id: string | null; status: string }[];
  }): { categories: CategoryProgress[]; totalMinutes: number };
  function formatHours(minutes: number): string; // 5130 -> "85.5"
  ```

- [ ] **Step 1: Write failing tests:**
  - `counts an attended block once in its category for the program`
  - `a shared block tagged in both programs counts once for each student's own program only`
  - `ignores pending and rejected logs`
  - `adds approved logs to their category`
  - `only counts blocks and logs for the requested program`
  - `recomputes when a block's category changes` (same input, different `blockCategories` → minutes move, total unchanged)
  - `percent caps at 100`
  - `categories come back in sort order, including ones with 0 minutes`
  - `formatHours(5130) === "85.5"`, `formatHours(0) === "0.0"`
- [ ] **Step 2:** `npx vitest run lib/__tests__/hours.test.ts` → FAIL.
- [ ] **Step 3:** Implement in `lib/hours.ts` (no I/O; sum minutes; blocks without a category for the program are ignored).
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: YA hour totals with no double counting`.

### Task 4: Account level rules (pure function)

**Files:**
- Create: `lib/levels.ts`
- Test: `lib/__tests__/levels.test.ts`

**Interfaces:**
- Produces:
  ```ts
  type Level = 'free' | 'member' | 'trainee' | 'alumni';
  type LevelEvent = 'membership_started' | 'membership_ended' | 'enrolled' | 'graduated' | 'plan_overdue_14d' | 'plan_caught_up';
  function applyLevelEvent(state: { level: Level; modulesPaused: boolean }, event: LevelEvent): { level: Level; modulesPaused: boolean };
  ```
  Plans 3 (Stripe webhooks) and 2 (graduation) call this; Task 2's `profiles` columns store the result.

- [ ] **Step 1: Write failing tests:**
  - `membership_started moves free to member`
  - `membership_started keeps trainee and alumni`
  - `membership_ended moves member to free`
  - `membership_ended keeps alumni` and `keeps trainee`
  - `enrolled moves any level to trainee`
  - `graduated moves trainee to alumni and clears modulesPaused`
  - `plan_overdue_14d sets modulesPaused without changing level`
  - `plan_caught_up clears modulesPaused`
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement as a `switch` on event.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: account level rules`.

### Task 5: Email-link sign-in and protected area

**Files:**
- Create: `app/login/page.tsx`, `app/login/actions.ts`, `app/auth/callback/route.ts`, `middleware.ts`, `lib/auth.ts`
- Test: `lib/__tests__/auth.test.ts`, `app/login/__tests__/page.test.tsx`

**Interfaces:**
- Produces: `isProtectedPath(path: string): boolean` (true for `/app` and below, `/teach` and below); `requireProfile(): Promise<Profile>` (redirects to `/login` when signed out); `requireStaff(): Promise<Profile>` (redirects to `/app` when not teacher/admin).
- Server action `sendSignInLink(formData)` → `supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: `${NEXT_PUBLIC_SITE_URL}/auth/callback` } })`.

- [ ] **Step 1: Write failing tests:**
  - `isProtectedPath('/app') and ('/app/hours') are true; ('/', '/login', '/auth/callback') are false; ('/teach/review') is true`
  - Login page `shows one email field and one button named "Email me a sign-in link"`
  - Login page `after submit shows "Check your email for your sign-in link."`
  - `rejects an invalid email with "Please enter a valid email."`
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement; middleware refreshes the session per `@supabase/ssr` and redirects protected paths when signed out; callback exchanges the code and redirects to `/app`.
- [ ] **Step 4:** Run tests → PASS. Manual check: request a link for a real inbox, click it, land on `/app`.
- [ ] **Step 5:** Commit `feat: email-link sign-in and protected routes`.

### Task 6: Student home and Log practice

**Files:**
- Create: `app/app/page.tsx`, `components/HomeTiles.tsx`, `components/HoursRings.tsx`, `app/app/log/LogPracticeForm.tsx`, `app/app/log/actions.ts`, `lib/practice.ts`
- Test: `components/__tests__/HomeTiles.test.tsx`, `lib/__tests__/practice.test.ts`

**Interfaces:**
- Consumes: `requireProfile()` (Task 5), `computeHours`, `formatHours` (Task 3).
- Produces: `parsePracticeLog(input: unknown, now: Date): { ok: true; value: PracticeLogInput } | { ok: false; error: string }` (Zod); `PracticeLogInput = { kind; minutes; loggedOn: string /* YYYY-MM-DD */; note?: string; requestId: string }`; server action `logPractice(input)` inserting with `status 'pending'`, `contact false`, the student's `program`; a duplicate `request_id` returns success without a second row.
- `HomeTiles({ level, firstName, nextUp, totalMinutes, requiredMinutes })`.

- [ ] **Step 1: Write failing tests:**
  - HomeTiles: `trainee sees My Training, My Hours, Community, Book a Check-in`
  - HomeTiles: `member and free see Live Classes and Library instead of My Training and My Hours`
  - HomeTiles: `shows "86.0 of 200 hours"` for `totalMinutes 5160, requiredMinutes 12000`
  - practice: `rejects 0 minutes and 601 minutes with "Minutes must be between 1 and 600."`
  - practice: `rejects a date after today with "That date hasn't happened yet."`
  - practice: `accepts today in America/New_York at 11:30pm` (`now = 2026-12-15T04:30:00Z`, `loggedOn 2026-12-14`)
  - practice: `ignores a duplicate submit with the same requestId` (action called twice with one `requestId` → one insert call on a mocked client)
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. The form generates `requestId` with `crypto.randomUUID()` when it mounts and disables its button while submitting. Kind choices read "Class", "Meditation", "Self-practice", "Teaching". After saving: "Logged. A teacher will confirm it soon."
- [ ] **Step 4:** Run → PASS. Manual check at 375px wide: four tiles in a 2×2 grid, Log practice reachable in one tap.
- [ ] **Step 5:** Commit `feat: student home and practice logging`.

### Task 7: Teacher approval of logged hours

**Files:**
- Create: `app/teach/page.tsx`, `app/teach/hours/page.tsx`, `app/teach/hours/actions.ts`
- Test: `app/teach/hours/__tests__/actions.test.ts`

**Interfaces:**
- Consumes: `requireStaff()` (Task 5).
- Produces: server actions `reviewLog(logId: string, decision: 'approved' | 'rejected', categoryId: string | null, contact: boolean): Promise<{ ok: boolean; error?: string }>`; `/teach` "Today" page lists a count `Hours to confirm (n)` linking to `/teach/hours`.

- [ ] **Step 1: Write failing tests** (mocked Supabase client):
  - `approving requires a category: returns "Pick a category first."`
  - `approving sets status, category, contact and reviewed_by`
  - `a student calling reviewLog gets "Only teachers can do that."`
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. Each pending log shows on one row: student, kind, minutes, date, note, a category dropdown, a contact checkbox, `Confirm` and `Not counted` buttons.
- [ ] **Step 4:** Run → PASS. Manual check: approve a log as a teacher and see the student's ring move.
- [ ] **Step 5:** Commit `feat: teacher review of logged hours`.

### Task 8: Deploy

**Files:**
- Create: `vercel.json` only if a setting needs it; `README.md` (setup: env vars, `supabase` commands, deploy).

- [ ] **Step 1:** Create the Vercel project from the GitHub repo; set the four env vars; add domain `app.radiantsoulschoolofyoga.com` and the CNAME the Vercel dashboard shows at the domain's DNS host.
- [ ] **Step 2:** In Supabase Auth settings set Site URL `https://app.radiantsoulschoolofyoga.com` and add the redirect `https://app.radiantsoulschoolofyoga.com/auth/callback`.
- [ ] **Step 3:** After Jess and Stephanie each sign in once, set `role = 'admin'` for Jess and `role = 'teacher'` for Stephanie in `profiles` (SQL editor; an admin screen comes in Plan 2).
- [ ] **Step 4:** Verify on the live URL: sign in by email link, log a practice as a student, approve it as a teacher, see the ring update.
- [ ] **Step 5:** Commit `docs: setup and deploy README`.
