import { SectionTabs } from "@/components/SectionTabs";
import Link from "next/link";
import { requireProfile, isStaffRole } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { loadHours } from "@/lib/hours-data";
import { formatHours, LOG_STATUS_LABEL } from "@/lib/hours";
import { trainingInfo } from "@/lib/trainings-data";
import { LOG_KIND_LABEL, todayInSchoolTz } from "@/lib/practice";
import { CategoryBars } from "@/components/CategoryBars";
import { ProgressBar } from "@/components/ProgressBar";
import { QuickLog } from "@/app/app/hours/QuickLog";
import { card, cardFlush, mainButton } from "@/components/ui";

function shortDay(isoDate: string) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${isoDate}T00:00:00Z`));
}

export default async function HoursPage() {
  const profile = await requireProfile();
  if (!profile.program && isStaffRole(profile.role)) {
    return (
      <div className="flex flex-col gap-5">
        <SectionTabs group="training" current="/app/hours" />
        <div>
          <h1 className="text-2xl font-medium text-brand">My hours</h1>
          <p className="text-sm text-ink/70">
            Preview: this is the screen students use to log practice. Nothing you enter here is saved. Their logs come to you in
            Teach → Hours to confirm.
          </p>
        </div>
        <section className="flex flex-col gap-2">
          <p className="text-3xl font-medium leading-tight">
            0.0<span className="text-base font-normal text-ink/60"> / 200 h</span>
          </p>
          <ProgressBar done={0} total={12000} label="Total hours (preview)" />
        </section>
        <QuickLog today={todayInSchoolTz(new Date())} preview />
        <Link href="/teach/hours" className={`${mainButton} self-start`}>
          Go to Teach → Hours
        </Link>
      </div>
    );
  }

  if (!profile.program) {
    return (
      <div className="flex flex-col gap-6">
        <SectionTabs group="training" current="/app/hours" />
        <h1 className="text-2xl font-medium text-brand">My Hours</h1>
        <p>Your hours show here once a teacher adds you to a training program.</p>
        <Link href="/app" className={mainButton}>
          Back to home
        </Link>
      </div>
    );
  }

  const supabase = await createServerClient();
  const [hours, recent, waiting, attended] = await Promise.all([
    loadHours(supabase, profile.id, profile.program),
    supabase
      .from("practice_logs")
      .select("id, kind, minutes, logged_on, status")
      .eq("user_id", profile.id)
      .order("logged_on", { ascending: false })
      .limit(5),
    supabase
      .from("practice_logs")
      .select("id", { count: "exact", head: true })
      .eq("user_id", profile.id)
      .eq("status", "pending"),
    supabase.from("attendance").select("block_id").eq("user_id", profile.id),
  ]);
  // Asana Labs they were marked present at: their hours are already counted above.
  const attendedIds = (attended.data ?? []).map((a) => a.block_id);
  const { data: labs } = attendedIds.length
    ? await supabase
        .from("session_blocks")
        .select("id, title, held_on, minutes")
        .in("id", attendedIds)
        .eq("block_type", "asana_lab")
        .order("held_on", { ascending: false })
        .limit(20)
    : { data: [] };
  const program = await trainingInfo(profile.program);
  const logs = recent.data ?? [];
  const pending = waiting.count ?? 0;
  const kindLabel = new Map<string, string>(Object.entries(LOG_KIND_LABEL));

  return (
    <div className="flex flex-col gap-5">
      <SectionTabs group="training" current="/app/hours" />
      <section aria-labelledby="hours-heading" className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-3">
          <h1 id="hours-heading" className="text-2xl font-medium text-brand">
            My hours
          </h1>
          <p className="text-sm text-ink/70">{program.name}</p>
        </div>
        <p className="text-3xl font-medium leading-tight">
          {formatHours(hours.totalMinutes)}
          {program.requiredMinutes > 0 && <span className="text-base font-normal text-ink/60"> / {program.requiredMinutes / 60} h</span>}
        </p>
        {program.requiredMinutes > 0 && (
          <ProgressBar done={Math.min(hours.totalMinutes, program.requiredMinutes)} total={program.requiredMinutes} label="Total hours" />
        )}
        {pending > 0 && <p className="text-sm text-ink/60">{pending} waiting for a teacher</p>}
      </section>

      <QuickLog today={todayInSchoolTz(new Date())} />

      <details className={`${card} group`}>
        <summary className="cursor-pointer font-semibold text-brand">Hours by category</summary>
        <div className="mt-4">
          <CategoryBars categories={hours.categories} />
        </div>
      </details>

      {(labs ?? []).length > 0 && (
        <section aria-labelledby="labs-heading" className="flex flex-col gap-2">
          <h2 id="labs-heading" className="text-lg font-medium">
            Asana Labs
          </h2>
          <ul className={`${card} flex flex-col gap-2`}>
            {(labs ?? []).map((l) => (
              <li key={l.id} className="flex items-baseline justify-between gap-3">
                <span>
                  <span className="font-medium">{l.title}</span>{" "}
                  <span className="text-sm text-ink/60">
                    {new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${l.held_on}T00:00:00Z`))}
                  </span>
                </span>
                <span className="text-sm text-teal">+{formatHours(l.minutes)} h</span>
              </li>
            ))}
          </ul>
          <p className="text-sm text-ink/60">Your teacher marks you present; the hours count straight away in Techniques, Training &amp; Practice.</p>
        </section>
      )}

      <section aria-labelledby="recent-heading" className="flex flex-col gap-2">
        <h2 id="recent-heading" className="text-lg font-medium">
          Recent practice
        </h2>
        {logs.length === 0 ? (
          <p className="text-ink/70">Nothing logged yet. Your first practice will show here.</p>
        ) : (
          <ul className={`${cardFlush} flex flex-col divide-y divide-sand-light px-5`}>
            {logs.map((l) => (
              <li key={l.id} className="flex items-center justify-between gap-3 py-3">
                <span>
                  <span className="font-medium">{kindLabel.get(l.kind) ?? l.kind}</span>
                  <span className="text-ink/70"> · {l.minutes} min · {shortDay(l.logged_on)}</span>
                </span>
                <span className={`shrink-0 text-sm ${l.status === "approved" ? "text-teal" : l.status === "rejected" ? "text-red-800" : "text-ink/70"}`}>
                  {LOG_STATUS_LABEL[l.status]}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
