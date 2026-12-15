import Link from "next/link";
import { requireProfile, isStaffRole } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { loadTraining } from "@/lib/training-data";
import { todayInSchoolTz } from "@/lib/practice";
import { PROGRAMS } from "@/lib/programs";
import { TrainingOverview } from "@/components/TrainingOverview";
import { mainButton, secondaryButton } from "@/components/ui";

export default async function MyTraining() {
  const profile = await requireProfile();
  const enrolled = profile.program && (profile.level === "trainee" || profile.level === "alumni");

  if (!enrolled || !profile.program) {
    return (
      <div className="flex flex-col gap-6">
        <h1 className="text-2xl font-medium text-brand">My Training</h1>
        <p>
          {isStaffRole(profile.role)
            ? "Training shows here for enrolled students. To see a student's training, open Teach, then Users, then View as."
            : "Your training opens here once you're enrolled in Radiance (200HR) or Embodiment (300HR)."}
        </p>
        <Link href="/app" className={mainButton}>
          Back to home
        </Link>
      </div>
    );
  }

  const supabase = await createServerClient();
  const training = await loadTraining(supabase, profile.id, profile.program, todayInSchoolTz(new Date()));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-accent">{PROGRAMS[profile.program].name}</p>
        <h1 className="text-2xl font-medium text-brand">My Training</h1>
      </div>
      <Link href="/app/assignments" className={`${secondaryButton} self-start`}>
        All my readings &amp; reflections
      </Link>
      <TrainingOverview modules={training.modules} />
    </div>
  );
}
