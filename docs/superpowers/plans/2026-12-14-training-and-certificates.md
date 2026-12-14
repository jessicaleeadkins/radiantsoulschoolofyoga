# Training, Review Queue and Certificates (Plan 2 of 5) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trainees work through program-specific modules, submit assignments (typed, file or in-page video), get teacher feedback in one queue, and graduate with a self-releasing certificate that anyone can verify.

**Architecture:** Builds on Plan 1 (branch `2026-12-14-foundation`). Every piece of training content belongs to exactly one program; the database enforces who reads it (row-level security) and pure TypeScript functions decide unlock order and certificate readiness, each with unit tests. Files live in private Supabase Storage buckets and are served with short-lived signed URLs. Certificates are generated on request as PDFs from the stored record; the public verify page reads through one database function, never the table.

**Tech Stack:** As Plan 1 (Next.js 15, Supabase, Vitest, pgTAP) plus `pdf-lib` (certificate PDF), `tus-js-client` (resumable uploads for large videos), the browser `MediaRecorder` API (in-page recording).

**Spec:** Radiant Soul Training Platform — Design (Claude Doc): https://claude.ai/artifact/RGKZG6ZuD7bv2MpJQtdbnC — sections "What students see", "What teachers and admins see", "Five features" 1, 2 and 4, "Goals, non-goals, anti-goals".

**Decided with Jess on Dec 14, 2026 (binding):**
- Teachers and admins assign each student's program; a student is in one program at a time; enrolling sets program, cohort and level `trainee` together. (Built in Plan 1, `/teach/people`.)
- A log always belongs to the student's assigned program (database trigger, Plan 1). **Content is program-specific the same way:** a 200HR trainee never sees 300HR modules, assignments or submissions, and vice versa.

## Global Constraints

- Everything in Plan 1's Global Constraints still holds (email-link sign-in only; levels `free`/`member`/`trainee`/`alumni`; roles `student`/`teacher`/`admin`; programs `200HR` (Radiance), `300HR` (Embodiment); time zone `America/New_York`; minutes stored as whole minutes, shown as hours with one decimal; every screen has one main button, body text ≥ 18px, works at 375px; nothing a person made is ever deleted by a level change).
- **Program-specific content:** `modules.program` is required; lessons, assignments and submissions inherit it. Trainees read published content of their current program only. Alumni keep reading the content of every program they hold a certificate in.
- **Nothing a person made is deleted:** lessons and modules are archived (`archived_at`), never deleted once anyone has completed or submitted to them; every submission version is kept.
- "A payment plan 14 days behind pauses new modules; finished work, hours and community stay open." (`profiles.modules_paused`, Plan 1.)
- Certificate checklist, exactly: hours per category met, assignments passed, practicum passed, tuition paid. Plus: a name for the certificate is on file (needed to print one).
- "When every item is green, the student moves to Ready to certify and the lead trainer releases it with one click." Release is admin-only (lead trainer = `admin`).
- "The certificate is a PDF plus a public page anyone can check: name, program, hours, date." The verify page shows nothing else.
- Anti-goals: "Students feel watched, for example teachers seeing time-on-page or private messages." — store lesson completion (a checkmark) only, never time-on-page. "A graduate loses access to their own work." "A teacher needs training to post a video."
- Upload limits: files up to **1 GB** through resumable (TUS) upload; in-page recordings capped at **20 minutes**. Supabase's Free plan caps uploads at 50 MB, so this needs the Pro plan with the global file size limit raised to 1 GB (see Task 4, Step 1).
- Copy fixed here: student buttons "Mark done", "Submit", "Record video", "Submit again"; teacher buttons "Pass", "Needs revision", "Release certificate"; statuses "Ready to certify", "Needs revision", "Passed", "Waiting for review".

## Review Focus

1. **A 200HR graduate now enrolled in the 300HR** opens My Training and sees the 300HR modules, and still opens her 200HR coursework, submissions and certificate. Test in Task 1 (`alumni of 200HR in 300HR reads both programs' content`).
2. **A lesson scheduled for Friday** is invisible to students until Friday in New York time, then appears without anyone clicking anything. Test in Task 1 (`unpublished lesson is hidden until publish_at`) and Task 2 (`a lesson publishing at 9am Eastern is open at 9:00 Eastern, not 9:00 UTC`).
3. **Needs revision, then resubmit:** the first version and its feedback stay visible; only the newest version is in the queue and counts for certification. Test in Task 5 (`resubmitting keeps version 1 and its feedback`) and Task 7 (`only the latest version of each assignment counts`).
4. **Jess raises a YA category minimum after a student showed "Ready to certify":** the student drops back to not-ready and release is refused. Test in Task 7 (`readiness is recomputed from current minimums`) and Task 8 (`release re-checks the checklist and refuses when not ready`).
5. **Someone types a wrong or made-up code into the verify page:** they see "No certificate found" and learn nothing else; codes cannot be listed or guessed. Test in Task 8 (`verify_certificate returns no row for an unknown code`, `anon cannot select from certificates`).

---

### Task 1: Program content schema and access rules

**Files:**
- Create: `supabase/migrations/<timestamp>_training_content.sql` (name the file with the version the hosted project records; see README)
- Test: `supabase/tests/training_content_test.sql`
- Modify: `lib/database.types.ts` (regenerate)

**Interfaces:**
- Produces tables:
  - `modules` (`id`, `program program_code not null`, `title text not null`, `position int not null`, `archived_at timestamptz`, `unique (program, position)`)
  - `lessons` (`id`, `module_id uuid not null references modules on delete restrict`, `kind lesson_kind not null`, `title text not null`, `body text`, `file_path text`, `live_at timestamptz`, `position int not null`, `publish_at timestamptz not null default now()`, `archived_at timestamptz`, `created_by uuid references profiles`)
  - `lesson_completions` (`id`, `lesson_id references lessons on delete restrict`, `user_id references profiles on delete cascade`, `completed_at timestamptz not null default now()`, `unique (lesson_id, user_id)`)
  - `enrollments` (`id`, `user_id references profiles on delete cascade`, `program program_code not null`, `cohort_id uuid references cohorts`, `tuition_paid boolean not null default false`, `enrolled_at timestamptz not null default now()`, `unique (user_id, program)`)
  - `certificates` (created here so access rules can use it; filled in Task 8): `id`, `user_id references profiles`, `program program_code not null`, `name_on_certificate text not null`, `total_minutes int not null`, `issued_on date not null`, `code text not null unique`, `released_by uuid references profiles`, `unique (user_id, program)`
- Enum `lesson_kind ('video','pdf','reading','live')`.
- Column `profiles.certificate_name text` (student-editable; add to the guard trigger's allowed list, i.e. NOT to the protected columns).
- Function `can_read_program(p program_code) returns boolean` (`security definer`, `search_path = ''`): true when staff, or the caller is a `trainee` whose `profiles.program = p`, or the caller holds a certificate for `p`.
- `enrollStudent` (Plan 1, `lib/enroll.ts`) also upserts `enrollments (user_id, program, cohort_id)`; update its test `sets program, cohort and trainee level in one step` to expect the upsert.

- [ ] **Step 1: Write the failing pgTAP tests** (`plan(8)`):
  - `200HR trainee reads published 200HR modules and lessons`
  - `200HR trainee reads no 300HR modules or lessons` (count = 0)
  - `free and member accounts read no modules` (count = 0)
  - `unpublished lesson is hidden until publish_at` (lesson with `publish_at = now() + interval '1 day'` → count 0 for trainee, 1 for teacher)
  - `alumni of 200HR in 300HR reads both programs' content` (profile `level trainee, program 300HR` + certificate row for 200HR → sees both)
  - `student marks only their own lesson complete` (insert with another `user_id` → `42501`)
  - `student cannot complete a lesson outside their program` (→ `42501`)
  - `deleting a lesson someone completed is rejected` (→ `23503`)
- [ ] **Step 2:** Run `supabase test db` → the 8 new tests FAIL (relations missing).
- [ ] **Step 3:** Write the migration. RLS on every new table. `modules`, `lessons`: select when `can_read_program(program)` and (staff or (`archived_at is null` and, for lessons, `publish_at <= now()`)); insert/update staff only; no delete policy. `lesson_completions`: select own or staff; insert own only, with a check that the lesson is readable via `can_read_program`. `enrollments`: select own or staff; write staff only. `certificates`: select own or staff; no insert/update policy (written by the release action with the service role, Task 8). Indexes on every foreign key.
- [ ] **Step 4:** Run `supabase test db` → all PASS (Plan 1's 13 included). Apply to the hosted project; regenerate `lib/database.types.ts`.
- [ ] **Step 5:** Commit `feat: program-specific training content schema`.

### Task 2: Module unlock rules (pure function)

**Files:**
- Create: `lib/training.ts`
- Test: `lib/__tests__/training.test.ts`

**Interfaces:**
- Produces:
  ```ts
  type ModuleState = 'open' | 'locked' | 'paused' | 'done';
  type LessonView = { id: string; title: string; kind: 'video'|'pdf'|'reading'|'live'; done: boolean };
  type ModuleView = { id: string; title: string; position: number; state: ModuleState; lessons: LessonView[] };
  function buildModules(input: {
    modules: { id: string; title: string; position: number }[];
    lessons: { id: string; module_id: string; title: string; kind: LessonView['kind']; position: number; publish_at: string }[];
    completedLessonIds: string[];
    modulesPaused: boolean;
    now: Date;
  }): ModuleView[];
  function nextUp(modules: ModuleView[]): { moduleId: string; lessonId: string; title: string } | null;
  ```
- Rules: modules in `position` order; module 1 is open; module N opens when every published lesson of module N−1 is done; a module whose published lessons are all done is `done`; lessons with `publish_at > now` are left out (RLS already hides them; this keeps the rule testable); when `modulesPaused`, a module that is not `done` and has no completed lesson is `paused` (finished and started work stays open). Assignments never block unlocking (teacher review time must not stall a trainee).

- [ ] **Step 1: Write failing tests:**
  - `module 1 is open and module 2 locked until module 1's lessons are done`
  - `finishing module 1 opens module 2`
  - `a module with no published lessons does not block the next one`
  - `paused trainee keeps started and finished modules open; untouched ones are paused`
  - `a lesson publishing at 9am Eastern is open at 9:00 Eastern, not 9:00 UTC` (`publish_at '2027-01-08T14:00:00Z'`; `now 2027-01-08T13:59:00Z` → absent; `14:00:00Z` → present)
  - `nextUp returns the first not-done lesson in the first open module, or null when all done`
- [ ] **Step 2:** `npx vitest run lib/__tests__/training.test.ts` → FAIL.
- [ ] **Step 3:** Implement in `lib/training.ts` (no I/O).
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: module unlock rules`.

### Task 3: My Training for students

**Files:**
- Create: `app/app/training/page.tsx`, `app/app/training/[lessonId]/page.tsx`, `app/app/training/actions.ts`, `lib/files.ts`
- Modify: `app/app/[section]/page.tsx` (remove `training` from the coming-soon list), `app/app/page.tsx` (pass `nextUp` from `nextUp()` for trainees)
- Test: `app/app/training/__tests__/actions.test.ts`

**Interfaces:**
- Consumes: `buildModules`, `nextUp` (Task 2); `requireProfile` (Plan 1).
- Produces: server action `markLessonDone(lessonId: string): Promise<{ ok: boolean; error?: string }>` (idempotent: a second call returns ok without a second row; refuses a lesson in a `locked` or `paused` module with "Finish the module before this one first." / "New modules are paused until your payment plan is up to date."); `signedFileUrl(bucket: 'course-files' | 'submissions', path: string, seconds = 3600): Promise<string>` in `lib/files.ts`.

- [ ] **Step 1: Write failing tests** (mocked client, core in `lib/training.ts` as `completeLesson(client, profile, lessonId, now)` the action wraps):
  - `marking a lesson done twice leaves one completion`
  - `refuses a lesson in a locked module with "Finish the module before this one first."`
  - `refuses a lesson in a paused module with "New modules are paused until your payment plan is up to date."`
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. List page: each module as a card with its state and lessons with checkmarks; one main button "Continue" to `nextUp`. Lesson page: video (`<video controls>` from a signed URL), PDF (link + inline `<iframe>`), reading (`body` as plain paragraphs), live (date/time in New York time; the room link arrives in Plan 4); main button "Mark done".
- [ ] **Step 4:** Run → PASS. Manual check at 375px: a trainee reaches a lesson in two taps from home.
- [ ] **Step 5:** Commit `feat: my training for trainees`.

### Task 4: Teacher "Add content"

**Files:**
- Create: `supabase/migrations/<timestamp>_course_files_bucket.sql`, `app/teach/content/page.tsx`, `app/teach/content/AddContentForm.tsx`, `app/teach/content/actions.ts`, `lib/content.ts`, `components/ResumableUpload.tsx`
- Test: `lib/__tests__/content.test.ts`, `supabase/tests/storage_test.sql`

**Interfaces:**
- Produces: `parseLessonInput(input: unknown, now: Date): { ok: true; value: LessonInput } | { ok: false; error: string }`, `LessonInput = { program; moduleId: string | null; newModuleTitle?: string; kind; title; body?; filePath?; liveAt?: string; publishAt: string /* ISO */ }`; server action `addLesson(input)`; `ResumableUpload({ bucket, pathPrefix, accept, onUploaded(path) })` (TUS to `/storage/v1/upload/resumable`, 6 MB chunks, shows percent).
- Bucket `course-files` (private, 1 GB limit, mime types video/*, application/pdf). Storage policies: staff insert/update; read when the object's lesson is readable — simplest correct form: objects are read only through `signedFileUrl` created server-side after the page has loaded the lesson under RLS; so storage select is staff-only and the server signs with the service role.

- [ ] **Step 1:** In the Supabase dashboard confirm the project is on the Pro plan and set Storage → Settings → global file size limit to 1 GB. **TODO(Jess):** Free plan stays capped at 50 MB per file.
- [ ] **Step 2: Write failing tests:**
  - content: `requires a title`, `video and pdf require an uploaded file`, `reading requires text`, `live requires a date and time`
  - content: `"publish on Friday at 9am" is stored as 9am America/New_York` (`publishDate '2027-01-08'`, `publishTime '09:00'` → `publishAt '2027-01-08T14:00:00.000Z'`)
  - content: `a new module goes after the program's last module` (helper `nextPosition([1,2,5]) === 6`, `nextPosition([]) === 1`)
  - storage pgTAP: `students cannot read course-files objects directly`, `teachers can upload to course-files`
- [ ] **Step 3:** Run → FAIL.
- [ ] **Step 4:** Implement. One screen, one main button "Publish": program, module (existing or "New module…"), kind, title, file / text / date, "Publish now" or a date and time. A teacher's content list under it shows scheduled items with an "Archive" button (sets `archived_at`).
- [ ] **Step 5:** Run → PASS. Manual check: post a video from a phone browser in under a minute.
- [ ] **Step 6:** Commit `feat: add content for teachers`.

### Task 5: Assignments and submissions

**Files:**
- Create: `supabase/migrations/<timestamp>_assignments.sql`, `lib/assignments.ts`, `app/app/training/assignments/[assignmentId]/page.tsx`, `app/app/training/assignments/[assignmentId]/SubmitForm.tsx`, `app/app/training/assignments/actions.ts`, `components/VideoRecorder.tsx`
- Modify: `app/teach/content/AddContentForm.tsx` (kind "Assignment" adds an assignment to a module), `app/app/training/page.tsx` (assignments listed under their module with their status)
- Test: `supabase/tests/assignments_test.sql`, `lib/__tests__/assignments.test.ts`

**Interfaces:**
- Produces tables:
  - `assignments` (`id`, `module_id references modules on delete restrict`, `title text not null`, `instructions text`, `kind assignment_kind not null`, `required boolean not null default true`, `archived_at timestamptz`)
  - `submissions` (`id`, `assignment_id references assignments on delete restrict`, `user_id references profiles`, `version int not null`, `body text`, `file_path text`, `status submission_status not null default 'submitted'`, `feedback text`, `reviewed_by uuid references profiles`, `reviewed_at timestamptz`, `submitted_at timestamptz not null default now()`, `request_id uuid not null unique`, `unique (assignment_id, user_id, version)`)
  - Enums `assignment_kind ('written','file','video','practicum')`, `submission_status ('submitted','passed','needs_revision')`.
  - Trigger: `version` = previous max + 1 for that assignment and user (set by the database, not the request).
- Bucket `submissions` (private, 1 GB). Path `{user_id}/{assignment_id}/{request_id}/{filename}`. Storage policies: a student inserts and reads only under their own `{user_id}/` folder; staff read all.
- Produces: `submitAssignment(client, profile, input: { assignmentId; body?; filePath?; requestId }, now): Promise<{ ok: boolean; error?: string }>`; `latestByAssignment(subs) : Map<assignmentId, Submission>`; `assignmentStatus(latest?: Submission): 'not_started' | 'waiting' | 'needs_revision' | 'passed'`.
- `VideoRecorder({ maxSeconds = 1200, onRecorded(blob) })`: camera + mic preview, "Record video" / "Stop", auto-stops at 20 minutes, then hands the blob to `ResumableUpload` (Task 4).

- [ ] **Step 1: Write failing tests:**
  - pgTAP: `student reads only their own submissions`, `student cannot set status passed on insert` (→ `42501`), `student cannot submit to another program's assignment` (→ `42501`), `version numbers count up per student and assignment`, `student cannot read another student's submission file` (storage)
  - TS: `resubmitting keeps version 1 and its feedback` (two submissions → `latestByAssignment` returns version 2; version 1 row unchanged), `a double-tapped Submit saves one version` (same `requestId` → one insert), `submitting is refused while the latest version is waiting for review` ("Your last version is still waiting for review."), `written needs text; file, video and practicum need an upload`
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. Assignment page shows instructions, every earlier version with its feedback (newest first), and one main button: "Submit" (first time) or "Submit again" (after Needs revision). Video and practicum kinds offer "Record video" or upload.
- [ ] **Step 4:** Run → PASS. Manual check on a phone: record 30 seconds, submit, see "Waiting for review".
- [ ] **Step 5:** Commit `feat: assignments and submissions`.

### Task 6: Teacher review queue and Today screen

**Files:**
- Create: `app/teach/review/page.tsx`, `app/teach/review/[submissionId]/page.tsx`, `app/teach/review/actions.ts`, `lib/reviewQueue.ts`
- Modify: `app/teach/page.tsx` (Today lists every queue with its count, most urgent first: "Submissions to review (n)", "Hours to confirm (n)", "Ready to certify (n)"; one main button opens the first non-empty queue)
- Test: `lib/__tests__/reviewQueue.test.ts`

**Interfaces:**
- Consumes: `latestByAssignment` (Task 5), `requireStaff` (Plan 1).
- Produces: `reviewSubmission(client, reviewer, args: { submissionId; decision: 'passed' | 'needs_revision'; feedback: string }): Promise<{ ok: boolean; error?: string }>`; server action of the same name wrapping it.

- [ ] **Step 1: Write failing tests:**
  - `needs revision requires feedback: "Add a note so the student knows what to change."`
  - `passing sets status, feedback, reviewed_by and reviewed_at`
  - `a student calling it gets "Only teachers can do that."`
  - `an older version cannot be reviewed once a newer one exists` ("A newer version was submitted.")
  - `the queue lists only the latest submitted version per student and assignment, oldest first`
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. Review page: the submission (text, PDF, or video player from a signed URL) beside a feedback box and two buttons, "Pass" and "Needs revision"; after saving, it opens the next item. The student's assignment page shows the feedback and status.
- [ ] **Step 4:** Run → PASS. Manual check: a typical written submission reviewed in under 2 minutes.
- [ ] **Step 5:** Commit `feat: teacher review queue`.

### Task 7: Sessions, attendance, YA categories and past hours

**Files:**
- Modify: `app/teach/people/PersonRow.tsx`, `app/teach/people/actions.ts`
- Create: `app/teach/sessions/page.tsx`, `app/teach/sessions/[blockId]/page.tsx`, `app/teach/sessions/actions.ts`, `app/teach/categories/page.tsx`, `app/teach/categories/actions.ts`, `app/teach/people/[userId]/hours/page.tsx`, `app/teach/people/[userId]/hours/actions.ts`, `lib/sessions.ts`, `supabase/migrations/<timestamp>_imported_hours.sql`
- Test: `lib/__tests__/sessions.test.ts`, `supabase/tests/imported_hours_test.sql`

**Interfaces:**
- Consumes: `computeHours` (Plan 1).
- Produces: `saveSessionBlock(client, staff, input: { title; heldOn; minutes; blockType; categoryByProgram: Partial<Record<'200HR'|'300HR', string>> })` (one `block_categories` row per program given; changing a category later updates that row); `setAttendance(client, staff, blockId, presentUserIds: string[])` (adds and removes rows to match); `addPastHours(client, staff, input: { userId; categoryId; minutes; note })` → an approved `practice_logs` row with `kind 'imported'`, `reviewed_by` = staff, `contact` chosen by staff; `setTuitionPaid(client, staff, userId, program, paid: boolean)` → updates `enrollments.tuition_paid` (Plan 3's Stripe webhook calls the same function); `/teach/people` rows gain a "Tuition paid" checkbox (`app/teach/people/PersonRow.tsx`).
- Migration: add `'imported'` to `log_kind`; staff insert policy on `practice_logs` limited to `kind = 'imported'` and `status = 'approved'`; the program trigger (Plan 1) still forces the log's program from the student's profile.
- Categories page (admin only): edit name and minimum hours (stored as minutes), add a category; deleting is refused once hours use it (Plan 1 `on delete restrict`), shown as "This category already has hours. Rename it instead."

- [ ] **Step 1: Write failing tests:**
  - `a block tagged for both programs saves one category row per program`
  - `re-tagging a block's 200HR category updates the row, not adds one`
  - `attendance matches the ticked list exactly` (add 2, remove 1)
  - `past hours save as approved imported logs in the student's program` (pgTAP)
  - `a student cannot insert an imported log` (pgTAP → `42501`)
  - `teachers cannot edit categories; admins can` (pgTAP; add an admin-only update policy on `ya_categories`)
  - `setTuitionPaid marks the enrollment for that program only` (200HR and 300HR enrollments; only the named one changes)
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. Sessions page: upcoming and past blocks; "New session" form; a block page lists the cohort's trainees with checkboxes, one main button "Save attendance". Past-hours page per student: category, minutes, note, "Add hours"; lists what was added.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: sessions, attendance, categories and past hours`.

### Task 8: Certificate checklist, release, PDF and verify page

**Files:**
- Create: `lib/certificates.ts`, `supabase/migrations/<timestamp>_certificates.sql`, `app/teach/certify/page.tsx`, `app/teach/certify/actions.ts`, `app/app/certificate/page.tsx`, `app/certificates/[code]/pdf/route.ts`, `app/verify/[code]/page.tsx`, `app/verify/page.tsx`, `app/app/settings/page.tsx` (name on certificate)
- Modify: `lib/routes.ts` (`/verify` stays public; add a test), `components/HomeTiles.tsx` (alumni get a "My Certificate" tile in place of "Live Classes" until Plan 4)
- Test: `lib/__tests__/certificates.test.ts`, `supabase/tests/certificates_test.sql`

**Interfaces:**
- Consumes: `computeHours`, `formatHours` (Plan 1), `latestByAssignment`, `assignmentStatus` (Task 5), `applyLevelEvent` (Plan 1).
- Produces:
  ```ts
  type ChecklistItem = { key: 'hours' | 'assignments' | 'practicum' | 'tuition' | 'name'; label: string; done: boolean; detail?: string };
  function certificateChecklist(input: {
    hours: ReturnType<typeof computeHours>;
    requiredAssignments: { id: string; kind: 'written'|'file'|'video'|'practicum' }[];
    latest: Map<string, { status: 'submitted'|'passed'|'needs_revision' }>;
    tuitionPaid: boolean;
    certificateName: string | null;
  }): { items: ChecklistItem[]; ready: boolean };
  function newVerifyCode(): string; // 12 chars from 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', crypto random
  ```
  Labels: "Hours in every category", "Assignments passed", "Practicum passed", "Tuition paid", "Name for your certificate". `practicum` is done only when at least one required practicum assignment exists and every one is passed.
- `releaseCertificate(admin, userId, program)` server action: admin only ("Only the lead trainer can release certificates."); recomputes the checklist from current data and refuses with "Not ready yet: <first missing item>."; writes `certificates` with the service-role client (`name_on_certificate`, `total_minutes` snapshot, `issued_on` = today in New York, `code`); applies `graduated` → `alumni`, clears `modules_paused`; one certificate per user and program (a second click returns the existing one).
- Database function `verify_certificate(p_code text) returns table (name text, program program_code, hours numeric, issued_on date)` (`security definer`, `stable`, `search_path = ''`), executable by `anon` and `authenticated`; no select policy for `anon` on `certificates`.
- PDF route: signed-in owner or staff only; built with `pdf-lib` (Letter landscape, Helvetica): school name, "Certificate of Completion", name, "Radiance 200-Hour Yoga Teacher Training" / "Embodiment 300-Hour Yoga Teacher Training", hours, issue date, verify URL `https://app.radiantsoulschoolofyoga.com/verify/<code>`.

- [ ] **Step 1: Write failing tests:**
  - TS: `ready only when every item is done`, `readiness is recomputed from current minimums` (same student, category minimum raised → `ready false`, `hours.done false`), `only the latest version of each assignment counts` (v1 passed, v2 needs_revision → not done), `no practicum assignment means practicum is not done`, `missing name blocks readiness`, `newVerifyCode returns 12 characters from the allowed set`
  - TS (mocked): `release re-checks the checklist and refuses when not ready`, `a teacher (not admin) cannot release`, `releasing twice returns the same certificate`, `release moves the student to alumni`
  - pgTAP: `verify_certificate returns name, program, hours and date for a real code`, `verify_certificate returns no row for an unknown code`, `anon cannot select from certificates` (count 0 / permission denied), `a student reads only their own certificate`
  - routes: `isProtectedPath('/verify/ABC') is false`
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. Teacher "Ready to certify" page: every trainee with their checklist; ready ones on top with "Release certificate" (admin only; teachers see the list). Student: My Certificate page shows the checklist while training, the PDF link and verify link after release. Settings page: "Name for your certificate" with one main button "Save". Verify page: name, program, hours, date, or "No certificate found." for anything else; `/verify` has a code box.
- [ ] **Step 4:** Run → PASS. Manual check: release a test certificate, open the PDF, open the verify link in a private window.
- [ ] **Step 5:** Commit `feat: certificates and public verify page`.

### Task 9: Ship

**Files:**
- Modify: `README.md` (storage buckets, Pro-plan upload limit, how to add content, take attendance, import past hours, release a certificate)

- [ ] **Step 1:** Apply all Plan 2 migrations to the hosted project; regenerate types; name local migration files with the hosted versions.
- [ ] **Step 2:** Run the whole suite: `npx vitest run` → all pass; `supabase test db` → all pass; `npm run build` → succeeds.
- [ ] **Step 3:** On the live URL: as a teacher add a module with one reading lesson and one written assignment for the 200HR; as a test trainee finish the lesson, submit, get "Needs revision", submit again, get "Pass"; import past hours to fill every category; set tuition paid on `/teach/people`; release the certificate as admin; open the verify page signed out.
- [ ] **Step 4:** Import the current 200HR cohort's hours to date (Task 7 past-hours page) before February 1, 2027, so every trainee's rings are right well before graduation on April 18, 2027.
- [ ] **Step 5:** Commit `docs: plan 2 setup notes`.
