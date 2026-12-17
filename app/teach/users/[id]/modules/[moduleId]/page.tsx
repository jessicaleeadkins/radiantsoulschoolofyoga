import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { loadTraining } from "@/lib/training-data";
import { todayInSchoolTz } from "@/lib/practice";
import { ModuleView } from "@/components/ModuleView";

// Read-only: one module exactly as this student sees it, with their progress. Nothing here acts as them.
export default async function ViewAsModule({ params }: { params: Promise<{ id: string; moduleId: string }> }) {
  const { id, moduleId } = await params;
  await requireAdmin();
  const supabase = await createServerClient();
  const { data: person } = await supabase.from("profiles").select("id, full_name, email, program, level").eq("id", id).maybeSingle();
  if (!person?.program) notFound();

  const training = await loadTraining(supabase, person.id, person.program, todayInSchoolTz(new Date()));
  const mod = training.modules.find((m) => m.id === moduleId);
  if (!mod || !mod.open) notFound();
  const name = person.full_name || person.email || "this student";

  return (
    <div className="flex flex-col gap-6">
      <div className="sticky top-0 z-10 -mx-5 flex flex-wrap items-center justify-between gap-3 bg-accent px-5 py-3 text-white">
        <p className="font-medium">{name}&rsquo;s view of this module (read-only)</p>
        <Link href={`/teach/users/${person.id}`} className="underline underline-offset-4">
          Back to {name.split(" ")[0]}&rsquo;s view
        </Link>
      </div>
      <ModuleView mod={mod} doneIds={training.doneIds} latest={training.latest} quizIds={training.quizIds} readOnly />
    </div>
  );
}
