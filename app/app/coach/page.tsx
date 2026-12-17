import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { COACH_TRIAL, MODE_INFO, coachAccess, depthFor, isMode, modeLabel, type Mode } from "@/lib/coach";
import { practicesLeft } from "./actions";
import { CoachStudio } from "./CoachStudio";
import { Icon, type IconName } from "@/components/Icon";
import { PoseFigure } from "@/components/PoseFigure";
import { card, cardFlush, eyebrow, muted, pageTitle, sectionTitle } from "@/components/ui";

export const metadata = { title: "Cue Coach" };

const MORE: Mode[] = ["sequence", "creative"];

/** The Coach home: cue a pose straight away, or pick another kind of practice. Each kind opens on its own screen. */
export default async function CoachPage({ searchParams }: { searchParams: Promise<{ challenge?: string; mode?: string }> }) {
  const me = await requireProfile();
  const { challenge: challengeId, mode: asked } = await searchParams;
  const supabase = await createServerClient();
  const { data: challenge } = challengeId
    ? await supabase
        .from("coach_challenges")
        .select("id, title, prompt, mode, style, class_level, pose, theme, due_on")
        .eq("id", challengeId)
        .maybeSingle()
    : { data: null };
  const staff = me.role === "teacher" || me.role === "admin";
  const depth = depthFor(me.program);
  const [{ data: membership }, { data: history }, { data: challenges }, { data: tried }, remaining, { data: assists }] = await Promise.all([
    supabase.from("memberships").select("plan, status").eq("user_id", me.id).maybeSingle(),
    supabase
      .from("coach_sessions")
      .select("id, mode, style, pose, score, created_at, teacher_note")
      .eq("user_id", me.id)
      .eq("status", "done")
      .order("created_at", { ascending: false })
      .limit(20),
    supabase.from("coach_challenges").select("id").eq("published", true).limit(50),
    supabase.from("coach_sessions").select("challenge_id").eq("user_id", me.id).eq("status", "done").not("challenge_id", "is", null),
    practicesLeft(),
    supabase.rpc("can_practice_assists"),
  ]);
  // 300-hour trainees and graduates (and teachers) get their advanced practices up front.
  const advanced = Boolean(assists);
  const { data: scenarios } = advanced ? await supabase.rpc("assist_practice_list") : { data: [] };
  // The 300-hour panel already holds sequences and creative transitions.
  const more: Mode[] = advanced ? [] : MORE;
  const teacherPlan = membership?.plan === "teacher" && ["active", "trialing", "past_due"].includes(membership.status ?? "");
  const trial = coachAccess(me, teacherPlan).kind === "trial";
  const triedIds = new Set((tried ?? []).map((t) => t.challenge_id));
  const toDo = (challenges ?? []).filter((c) => !triedIds.has(c.id)).length;

  // One kind of practice, or a teacher's challenge, on its own screen.
  const mode: Mode | null = challenge && isMode(challenge.mode) ? challenge.mode : isMode(asked) ? asked : null;
  if (mode) {
    return (
      <div className="flex flex-col gap-5">
        <Link href={challenge ? "/app/coach/challenges" : "/app/coach"} className="self-start text-sm text-brand underline underline-offset-4">
          ← {challenge ? "Challenges" : "Coach"}
        </Link>
        <h1 className={pageTitle}>{MODE_INFO[mode].title}</h1>
        <CoachStudio key={challenge?.id ?? mode} mode={mode} staff={staff} depth={depth} remaining={remaining} challenge={challenge} />
      </div>
    );
  }

  const tile = (href: string, icon: IconName, title: string, note: string, badge?: string) => (
    <Link href={href} className={`${card} flex min-h-28 flex-col gap-1 hover:ring-brand`}>
      <span className="flex items-center justify-between">
        <Icon name={icon} className="h-6 w-6 text-brand" />
        {badge && <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-white">{badge}</span>}
      </span>
      <span className="font-medium text-ink">{title}</span>
      <span className="text-sm text-ink/60">{note}</span>
    </Link>
  );

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className={eyebrow}>{staff ? "Teacher view" : depth === "300" ? "300-hour coaching" : "200-hour coaching"}</p>
        <h1 className={pageTitle}>Cue Coach</h1>
        {me.level === "trainee" && (
          <p className={muted}>Scored practices count toward your Professional Essentials hours once your teacher approves them.</p>
        )}
      </div>

      {advanced && (
        <section className="flex flex-col gap-4 rounded-2xl bg-brand p-5 text-white" aria-labelledby="advanced-title">
          <div>
            <h2 id="advanced-title" className="text-xl font-medium">
              Your 300-hour training
            </h2>
            <p className="text-white/80">Practices made for advanced teaching: hands-on assists, flow and Sanskrit.</p>
          </div>
          <Link
            href="/app/coach/assists"
            className="flex items-center gap-4 rounded-2xl bg-white p-4 text-ink ring-2 ring-transparent hover:ring-accent"
          >
            <PoseFigure poseKey="warrior-ii" size={88} />
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2 text-lg font-medium text-brand">
                <Icon name="hand" className="h-5 w-5" />
                Hands-on assists
              </span>
              <span className="block text-ink/70">Consent, where your hands go, and what you say.</span>
              <span className="mt-1 block text-sm font-medium text-teal">
                {(scenarios ?? []).length > 0 ? `${(scenarios ?? []).length} scenarios to practice` : "Scenarios coming soon"}
              </span>
            </span>
            <Icon name="chevron" className="h-5 w-5 text-ink/40" />
          </Link>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {(
              [
                ["/app/coach?mode=sequence", MODE_INFO.sequence.icon, MODE_INFO.sequence.title, "See your flow as figures"],
                ["/app/coach?mode=creative", MODE_INFO.creative.icon, MODE_INFO.creative.title, MODE_INFO.creative.blurb],
                ["/app/coach/sanskrit", "cards", "Sanskrit", "Flashcards for names and terms"],
              ] as [string, IconName, string, string][]
            ).map(([href, icon, title, note]) => (
              <Link key={href} href={href} className="flex min-h-24 flex-col gap-1 rounded-2xl bg-white/10 p-4 hover:bg-white/20">
                <Icon name={icon} className="h-6 w-6" />
                <span className="font-medium">{title}</span>
                <span className="text-sm text-white/80">{note}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {trial && (
        <section className="flex flex-col gap-2 rounded-2xl bg-teal/10 p-4" aria-label="Your free trial">
          <p className="font-medium text-brand">
            {remaining > 0 ? `Free trial: ${remaining} of ${COACH_TRIAL} practices left` : "You've used your free practices"}
          </p>
          <p className="text-ink/80">
            The Teacher membership gives certified teachers up to 10 practices a day. Teacher training includes the Coach too, with practices that
            count toward your hours.
          </p>
          <div className="flex flex-wrap gap-4 text-sm font-medium">
            <Link href="/app/settings#membership" className="text-brand underline underline-offset-4">
              See the Teacher membership
            </Link>
            <Link href="/app/enrol" className="text-brand underline underline-offset-4">
              Explore teacher training
            </Link>
          </div>
        </section>
      )}

      <section className={`${card} flex flex-col gap-3`} aria-labelledby="cue-title">
        <h2 id="cue-title" className={sectionTitle}>
          {MODE_INFO.cue.title}
        </h2>
        <CoachStudio mode="cue" staff={staff} depth={depth} remaining={remaining} />
      </section>

      <div className="grid grid-cols-2 gap-3">
        {tile("/app/coach?mode=class", "users", MODE_INFO.class.title, "Timed for pacing")}
        {tile("/app/coach?mode=dharma", "quote", MODE_INFO.dharma.title, "Your theme talk")}
        {tile("/app/coach/challenges", "flag", "Challenges", toDo ? `${toDo} to do` : "From your teachers", toDo ? String(toDo) : undefined)}
        {tile("/app/coach?mode=ask", MODE_INFO.ask.icon, MODE_INFO.ask.title, "Free of a score")}
        {!advanced && tile("/app/coach/sanskrit", "cards", "Sanskrit", "Flashcards, free")}
      </div>

      {more.length > 0 && (
      <section className="flex flex-col gap-2" aria-labelledby="more-title">
        <h2 id="more-title" className={sectionTitle}>
          More ways to practice
        </h2>
        <ul className={`${cardFlush} divide-y divide-sand-light`}>
          {more.map((m) => (
            <li key={m}>
              <Link href={`/app/coach?mode=${m}`} className="flex min-h-14 items-center gap-3 px-4 py-3 hover:bg-sand-light">
                <Icon name={MODE_INFO[m].icon} className="h-5 w-5 text-brand" />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{MODE_INFO[m].title}</span>
                  <span className="block text-sm text-ink/60">{MODE_INFO[m].blurb}</span>
                </span>
                <Icon name="chevron" className="h-4 w-4 text-ink/40" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
      )}

      <section className="flex flex-col gap-3">
        <h2 className={sectionTitle}>Your practices</h2>
        {(history ?? []).length === 0 ? (
          <p className={muted}>Your scorecards will appear here.</p>
        ) : (
          <ul className={`${cardFlush} divide-y divide-sand-light`}>
            {(history ?? []).slice(0, 5).map((s) => (
              <li key={s.id}>
                <Link href={`/app/coach/${s.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-sand-light">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sand-light font-semibold text-brand">
                    {typeof s.score === "number" ? s.score : "·"}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{s.pose || modeLabel(s.mode)}</span>
                    <span className="block text-sm text-ink/60">
                      {modeLabel(s.mode)} ·{" "}
                      {new Date(s.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" })}
                      {s.teacher_note ? " · teacher note" : ""}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
