import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile, isStaffRole } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { loadTraining } from "@/lib/training-data";
import { todayInSchoolTz } from "@/lib/practice";
import { ModuleView } from "@/components/ModuleView";
import { secondaryButton } from "@/components/ui";

export default async function ModulePage({ params }: { params: Promise<{ moduleId: string }> }) {
  const { moduleId } = await params;
  const profile = await requireProfile();
  const supabase = await createServerClient();

  // Students open modules of their own program; teachers open either program's released modules.
  let program = profile.program;
  if (isStaffRole(profile.role)) {
    const { data: m } = await supabase.from("modules").select("program").eq("id", moduleId).maybeSingle();
    program = m?.program ?? null;
  }
  if (!program) notFound();

  const training = await loadTraining(supabase, profile.id, program, todayInSchoolTz(new Date()));
  const mod = training.modules.find((m) => m.id === moduleId);
  if (!mod || !mod.open) notFound();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={`/app/training?program=${program}`} className="text-brand underline-offset-4 hover:underline">
          ← {profile.program === program ? "My Training" : "Coursework"}
        </Link>
        {isStaffRole(profile.role) && (
          <Link href={`/teach/modules/${mod.id}`} className={secondaryButton}>
            Edit this module
          </Link>
        )}
      </div>
      {/* Teachers browsing the coursework are never locked out; students follow the quizzes in order. */}
      <ModuleView
        mod={isStaffRole(profile.role) ? { ...mod, locked: new Set<string>() } : mod}
        doneIds={training.doneIds}
        latest={training.latest}
        quizIds={training.quizIds}
      />
    </div>
  );
}
