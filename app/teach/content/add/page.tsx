import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { AddContentForm } from "@/app/teach/content/AddContentForm";
import { muted, pageTitle } from "@/components/ui";
import { getTrainings } from "@/lib/trainings-data";
import { activeTrainings, labelMap } from "@/lib/trainings";

/** Add a lecture, class, text lesson, link or assignment to a module. */
export default async function AddContentPage({ searchParams }: { searchParams: Promise<{ module?: string; for?: string }> }) {
  const { module: initialModuleId, for: forId } = await searchParams;
  await requireStaff();
  const supabase = await createServerClient();
  const [{ data: allModules }, { data: categories }, { data: student }, { data: trackRows }, { data: trackRows2 }] = await Promise.all([
    supabase.from("modules").select("id, program, number, title").order("program").order("number"),
    supabase.from("ya_categories").select("id, program, name, sort").order("sort"),
    forId
      ? supabase.from("profiles").select("id, full_name, email, program").eq("id", forId).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("lessons").select("track").not("track", "is", null),
    supabase.from("assignments").select("track").not("track", "is", null),
  ]);
  const tracks = [...new Set([...(trackRows ?? []), ...(trackRows2 ?? [])].map((r) => r.track!).filter(Boolean))].sort();
  const trainings = await getTrainings();
  const live = new Set(activeTrainings(trainings).map((t) => t.code));
  // Extra work for one student: only their program's modules. Otherwise every module of a training that isn't archived.
  const modules = student?.program
    ? (allModules ?? []).filter((m) => m.program === student.program)
    : (allModules ?? []).filter((m) => live.has(m.program) || m.id === initialModuleId);
  const onlyFor = student
    ? {
        id: student.id,
        name: student.full_name || student.email || "this student",
      }
    : null;
  const mod = (modules ?? []).find((m) => m.id === initialModuleId);
  const back = onlyFor ? `/teach/students/${onlyFor.id}` : mod ? `/teach/modules/${mod.id}` : "/teach/content";

  return (
    <div className="flex flex-col gap-6">
      <Link href={back} className="text-brand underline-offset-4 hover:underline">
        ← {onlyFor ? onlyFor.name : mod ? `Module ${mod.number}: ${mod.title}` : "Curriculum"}
      </Link>
      <div>
        <h1 className={pageTitle}>{onlyFor ? `Extra work for ${onlyFor.name}` : "Add content"}</h1>
        <p className={muted}>
          {onlyFor
            ? "It goes at the end of the module. Reorder it in the module's editor."
            : "Write it once and put it in as many modules as you need. It goes at the end of each one; reorder in each module's editor."}
        </p>
      </div>
      <AddContentForm
        modules={modules ?? []}
        categories={categories ?? []}
        initialModuleId={initialModuleId}
        onlyFor={onlyFor}
        tracks={tracks}
        names={labelMap(activeTrainings(trainings))}
        shortNames={labelMap(trainings, true)}
      />
    </div>
  );
}
