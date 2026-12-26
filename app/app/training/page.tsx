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
  const { program: asked } = await searchParams;
  const db = await createServerClient();
  // Opening the tab clears its number.
  await db.rpc("mark_seen", { p_area: "training" });

  // Students see their trainings (in training or graduated), switching between them when they have more than
  // one. Members never have one. Teachers browse any training's released coursework.
  const trainings = await getTrainings();
  const { data: mine } = await db.from("training_enrolments").select("training_code, status").eq("user_id", profile.id).order("started_on");
  const myCodes = (mine ?? []).map((e) => e.training_code);
  const program: ProgramCode | null = staff
    ? (pickTraining(trainings, asked)?.code ?? null)
    : myCodes.includes(asked ?? "")
      ? asked!
      : myCodes.includes(profile.program ?? "")
        ? profile.program
        : (myCodes[0] ?? null);
  const switchable = staff ? activeTrainings(trainings) : trainings.filter((t) => myCodes.includes(t.code));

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
  const enrolled = myCodes.includes(program);
  const training = await loadTraining(supabase, profile.id, program, todayInSchoolTz(new Date()));

  return (
    <div className="flex flex-col gap-5">
      <SectionTabs group="training" current="/app/training" />
      <div>
        <p className="text-accent">{trainingLabel(trainings, program)}</p>
        <h1 className={pageTitle}>{enrolled ? "My Training" : "Coursework"}</h1>
        {!enrolled && <p className={muted}>Released modules open exactly as students see them.</p>}
      </div>

      {switchable.length > 1 && (
        <TrainingPills trainings={switchable} current={program} href={(code) => `/app/training?program=${code}`} label="Trainings" />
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
