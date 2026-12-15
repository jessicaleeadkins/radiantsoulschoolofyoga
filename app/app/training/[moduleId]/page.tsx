import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { loadTraining } from "@/lib/training-data";
import { todayInSchoolTz } from "@/lib/practice";
import { ModuleView } from "@/components/ModuleView";

export default async function ModulePage({ params }: { params: Promise<{ moduleId: string }> }) {
  const { moduleId } = await params;
  const profile = await requireProfile();
  if (!profile.program) notFound();

  const supabase = await createServerClient();
  const training = await loadTraining(supabase, profile.id, profile.program, todayInSchoolTz(new Date()));
  const mod = training.modules.find((m) => m.id === moduleId);
  if (!mod || !mod.open) notFound();

  return (
    <div className="flex flex-col gap-6">
      <Link href="/app/training" className="text-brand underline-offset-4 hover:underline">
        ← My Training
      </Link>
      <ModuleView mod={mod} doneIds={training.doneIds} latest={training.latest} />
    </div>
  );
}
