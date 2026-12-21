import { SectionTabs } from "@/components/SectionTabs";
import Link from "next/link";
import { requireProfile, isStaffRole } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { loadTraining } from "@/lib/training-data";
import { todayInSchoolTz } from "@/lib/practice";
import type { ProgramCode } from "@/lib/programs";
import { getTrainings } from "@/lib/trainings-data";
import { activeTrainings, pickTraining, trainingLabel } from "@/lib/trainings";
import { TrainingPills } from "@/components/TrainingPills";
import { TrainingOverview } from "@/components/TrainingOverview";
import { StudyCard } from "@/components/StudyCard";
import { mainButton, muted, pageTitle, secondaryButton } from "@/components/ui";

export default async function MyTraining({ searchParams }: { searchParams: Promise<{ program?: string }> }) {
  const profile = await requireProfile();
  const staff = isStaffRole(profile.role);
  const enrolled = profile.program && (profile.level === "trainee" || profile.level === "alumni");
  const { program: asked } = await searchParams;
  // Opening the tab clears its number.
  await (await createServerClient()).rpc("mark_seen", { p_area: "training" });

  // Students see their own program. Teachers browse any training's released coursework.
  const trainings = await getTrainings();
  const program: ProgramCode | null = enrolled ? profile.program : staff ? (pickTraining(trainings, asked)?.code ?? null) : null;

  if (!program) {
    return (
      <div className="flex flex-col gap-6">
        <h1 className={pageTitle}>My Training</h1>
        <p>Your training opens here once you&rsquo;re enrolled in a training.</p>
        <Link href="/app" className={mainButton}>
          Back to home
        </Link>
      </div>
    );
  }

  const supabase = await createServerClient();
  const training = await loadTraining(supabase, profile.id, program, todayInSchoolTz(new Date()));

  return (
    <div className="flex flex-col gap-5">
      <SectionTabs group="training" current="/app/training" />
      <div>
        <p className="text-accent">{trainingLabel(trainings, program)}</p>
        <h1 className={pageTitle}>{enrolled ? "My Training" : "Coursework"}</h1>
        {!enrolled && <p className={muted}>Released modules open exactly as students see them.</p>}
      </div>

      {staff && !enrolled && (
        <TrainingPills trainings={activeTrainings(trainings)} current={program} href={(code) => `/app/training?program=${code}`} label="Trainings" />
      )}

      {enrolled && <StudyCard />}
      {enrolled && (
        <Link href="/app/assignments" className={`${secondaryButton} self-start`}>
          All my readings &amp; reflections
        </Link>
      )}
      <TrainingOverview modules={training.modules} />
    </div>
  );
}
