import { dollars } from "@/lib/stripe-form";
import { requireProfile } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { loadHours } from "@/lib/hours-data";
import { loadTraining } from "@/lib/training-data";
import { trainingInfo } from "@/lib/trainings-data";
import { todayInSchoolTz } from "@/lib/practice";
import { nextLesson, summarizeAssignments } from "@/lib/training";
import { classTimeLabel } from "@/lib/live";
import { HomeDashboard } from "@/components/HomeDashboard";
import { GuideCard } from "@/components/GuideCard";
import { PracticeCard } from "@/components/PracticeCard";
import { StudyCard } from "@/components/StudyCard";
import { LearnMoreCard } from "@/components/LearnMoreCard";
import { classesIncluded } from "@/lib/levels";

export default async function StudentHome() {
  const profile = await requireProfile();
  const supabase = await createServerClient();
  const enrolled = profile.program && (profile.level === "trainee" || profile.level === "alumni");
  const today = todayInSchoolTz(new Date());
  const membershipCents =
    profile.level === "free" ? (await supabase.from("payment_settings").select("membership_monthly_cents").maybeSingle()).data?.membership_monthly_cents : null;
  const membershipPrice = membershipCents ? dollars(membershipCents) : null;
  const required = (await trainingInfo(profile.program)).requiredMinutes;

  // Row-level security returns only the announcements meant for this person; show the newest.
  const [announcement, nextLive, recent, hours, training] = await Promise.all([
    supabase
      .from("announcements")
      .select("id, title, body, link_url, created_at")
      .eq("published", true)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("live_classes")
      .select("title, starts_at")
      .eq("published", true)
      .gte("starts_at", new Date().toISOString())
      .order("starts_at")
      .limit(1)
      .maybeSingle(),
    enrolled
      ? Promise.resolve({ data: [] })
      : supabase
          .from("library_classes")
          .select("id, title, url, description, duration_minutes, style")
          .eq("published", true)
          .order("created_at", { ascending: false })
          .limit(2),
    enrolled && profile.program ? loadHours(supabase, profile.id, profile.program) : Promise.resolve(null),
    enrolled && profile.program ? loadTraining(supabase, profile.id, profile.program, today) : Promise.resolve(null),
  ]);

  let continueLesson = null;
  let assignments = null;
  if (training) {
    const open = training.modules.filter((m) => m.open);
    for (const m of open) {
      const next = nextLesson(m.lessons, training.doneIds);
      if (next) {
        continueLesson = { lessonId: next.id, lessonTitle: next.title, moduleNumber: m.number, done: m.progress.done, total: m.progress.total };
        break;
      }
    }
    assignments = summarizeAssignments(
      open.flatMap((m) => m.assignments),
      training.latest,
    );
  }

  const nextClass = nextLive.data ? { title: nextLive.data.title, when: classTimeLabel(nextLive.data.starts_at) } : null;
  const { data: interest } = await supabase.from("ytt_interest").select("program").eq("user_id", profile.id).maybeSingle();

  return (
    <div className="flex flex-col gap-4">
      <HomeDashboard
        level={profile.level}
        firstName={profile.full_name?.split(" ")[0] ?? null}
        announcement={announcement.data}
        nextClass={nextClass}
        guide={<GuideCard />}
        practice={
          classesIncluded(profile) || profile.level === "trainee" ? (
            <>
              {profile.level === "trainee" && <StudyCard />}
              {classesIncluded(profile) && <PracticeCard nextClass={nextClass} />}
            </>
          ) : null
        }
        interested={Boolean(interest)}
        membershipPrice={membershipPrice}
        continueLesson={continueLesson}
        hours={hours && profile.program && required > 0 ? { total: hours.totalMinutes, required } : null}
        assignments={assignments}
        recentClasses={recent.data ?? []}
      />
      <LearnMoreCard />
    </div>
  );
}
