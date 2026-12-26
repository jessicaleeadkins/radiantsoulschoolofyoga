import Link from "next/link";
import type { ReactNode } from "react";
import { InterestButton } from "@/components/InterestButton";
import type { Level } from "@/lib/levels";
import { AnnouncementCard, type Announcement } from "@/components/AnnouncementCard";
import { ClassCard } from "@/components/ClassCard";
import { Icon } from "@/components/Icon";
import { ProgressBar } from "@/components/ProgressBar";
import { card, eyebrow, muted } from "@/components/ui";
import { MEMBERSHIP_NAME } from "@/lib/membership";

type Props = {
  level: Level;
  firstName: string | null;
  announcement: Announcement | null;
  nextClass: { title: string; when: string } | null;
  continueLesson: { lessonId: string; lessonTitle: string; moduleNumber: number; done: number; total: number } | null;
  hours: { total: number; required: number } | null;
  assignments: { passed: number; total: number; needsRevision: number } | null;
  recentClasses: { id: string; title: string; url: string; description: string | null; duration_minutes: number | null; style: string | null }[];
  /** Getting started, kept small, just under the announcement. */
  guide?: ReactNode;
  /** Your practice with the next live class inside it; when given, it takes the next class's place. */
  practice?: ReactNode;
  /** In a training now, or a graduate of one. */
  student?: boolean;
  /** A free account's monthly membership price ("$25"), to make the membership their next step. */
  membershipPrice?: string | null;
  /** Whether this person has already asked about teacher training. */
  interested?: boolean;
};

function greeting(now = new Date()) {
  const hour = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: "America/New_York" }).format(now));
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

/** Home: what's new from the school, one clear next step, progress at a glance, then your practice. */
export function HomeDashboard({
  level,
  firstName,
  announcement,
  nextClass,
  continueLesson,
  hours,
  assignments,
  recentClasses,
  guide,
  practice,
  interested = false,
  membershipPrice = null,
  student = false,
}: Props) {
  const enrolled = level === "trainee" || level === "alumni" || student;
  const invite = (level === "free" || level === "member") && !student;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className={eyebrow}>{greeting()}</p>
        <h1 className="text-2xl font-medium text-brand">{firstName ?? "Welcome"}</h1>
      </div>

      {announcement && <AnnouncementCard a={announcement} />}

      {level === "free" && (
        <Link href="/app/membership" className="flex flex-col gap-2 rounded-2xl bg-brand p-5 text-white hover:bg-brand-dark">
          <span className="text-sm text-white/80">You&rsquo;re on a free account · Your next step</span>
          <span className="text-lg font-medium">
            {MEMBERSHIP_NAME}
            {membershipPrice ? ` · ${membershipPrice}/month` : ""}
          </span>
          <span className="text-white/90">Every live class free, plus the full video library. Your membership supports scholarships and community outreach.</span>
          <span className="flex items-center gap-1 self-start rounded-full bg-accent px-3 py-1 text-sm">
            See membership <Icon name="chevron" className="h-4 w-4" />
          </span>
        </Link>
      )}

      {guide}

      {continueLesson && (
        <Link
          href={`/app/training/lesson/${continueLesson.lessonId}`}
          className="flex flex-col gap-3 rounded-2xl bg-brand p-5 text-white hover:bg-brand-dark"
        >
          <span className="text-sm text-white/80">Continue where you left off</span>
          <span className="text-lg font-medium">
            Module {continueLesson.moduleNumber} · {continueLesson.lessonTitle}
          </span>
          <span className="flex items-center justify-between text-sm">
            <span>
              {continueLesson.done} of {continueLesson.total} lessons done
            </span>
            <span className="flex items-center gap-1 rounded-full bg-accent px-3 py-1">
              Resume <Icon name="chevron" className="h-4 w-4" />
            </span>
          </span>
        </Link>
      )}

      {enrolled && hours && assignments && (
        <div className={`${card} flex items-stretch gap-4`}>
          <Link href="/app/hours" className="flex flex-1 flex-col gap-1">
            <span className={muted}>Hours</span>
            <span className="text-xl font-medium">
              <span>{Math.round(hours.total / 60)}</span> <span className="text-sm font-normal text-ink/60">of {hours.required / 60}</span>
            </span>
            <ProgressBar done={Math.min(hours.total, hours.required)} total={hours.required} label="Hours toward your training" />
          </Link>
          <span aria-hidden="true" className="w-px bg-sand-light" />
          <Link href="/app/assignments" className="flex flex-1 flex-col gap-1">
            <span className={muted}>Assignments</span>
            <span className="text-xl font-medium">
              {assignments.passed} <span className="text-sm font-normal text-ink/60">of {assignments.total}</span>
            </span>
            {assignments.needsRevision > 0 ? (
              <span className="text-xs text-accent">
                {assignments.needsRevision} need{assignments.needsRevision === 1 ? "s" : ""} a revision
              </span>
            ) : (
              <span className="text-xs text-ink/60">passed</span>
            )}
          </Link>
        </div>
      )}

      {enrolled && hours && (
        <Link href="/app/hours" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-sand bg-white px-5 font-medium text-brand hover:border-brand">
          <Icon name="plus" className="h-5 w-5" />
          Log practice
        </Link>
      )}

      {practice}

      {!practice && nextClass && (
        <Link href="/app/classes" className={`${card} flex items-center gap-4 hover:ring-2 hover:ring-accent`}>
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sand-light text-brand">
            <Icon name="video" className="h-6 w-6" />
          </span>
          <span className="flex-1">
            <span className={`block ${muted}`}>Next live class</span>
            <span className="block font-medium text-brand">{nextClass.title}</span>
            <span className="block text-sm">{nextClass.when}</span>
          </span>
          <Icon name="chevron" className="h-5 w-5 text-brand" />
        </Link>
      )}

      {!enrolled && recentClasses.length > 0 && (
        <section aria-labelledby="new-classes" className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 id="new-classes" className="text-lg font-medium">
              Practice now
            </h2>
            <Link href="/app/library" className="text-sm text-brand underline-offset-4 hover:underline">
              See all
            </Link>
          </div>
          <ul className="grid grid-cols-2 gap-3">
            {recentClasses.map((c) => (
              <li key={c.id}>
                <ClassCard c={c} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {invite && (
        <section aria-labelledby="invite-heading" className="flex flex-col gap-3 rounded-2xl bg-brand p-5 text-white">
          <h2 id="invite-heading" className="text-xl font-medium text-white">
            Want to learn more about yoga?
          </h2>
          <p className="text-white/90">
            Radiance, our 200-hour teacher training, takes the practice you love off the mat and into your life, whether or not you plan to teach.
          </p>
          <p className="text-sm text-white/80">Scholarships are available, funded by every class and membership.</p>
          <InterestButton already={interested} tone="dark" />
          <Link href="/app/enrol" className="self-start text-sm font-medium text-white underline underline-offset-4">
            See the trainings and prices
          </Link>
        </section>
      )}
    </div>
  );
}
