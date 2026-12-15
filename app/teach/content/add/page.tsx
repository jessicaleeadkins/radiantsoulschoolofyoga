import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { AddContentForm } from "@/app/teach/content/AddContentForm";
import { muted, pageTitle } from "@/components/ui";

/** Add a lecture, class, text lesson, link or assignment to a module. */
export default async function AddContentPage({ searchParams }: { searchParams: Promise<{ module?: string }> }) {
  const { module: initialModuleId } = await searchParams;
  await requireStaff();
  const supabase = await createServerClient();
  const [{ data: modules }, { data: categories }] = await Promise.all([
    supabase.from("modules").select("id, program, number, title").order("program").order("number"),
    supabase.from("ya_categories").select("id, program, name, sort").order("sort"),
  ]);
  const mod = (modules ?? []).find((m) => m.id === initialModuleId);
  const back = mod ? `/teach/modules/${mod.id}` : "/teach/content";

  return (
    <div className="flex flex-col gap-6">
      <Link href={back} className="text-brand underline-offset-4 hover:underline">
        ← {mod ? `Module ${mod.number}: ${mod.title}` : "Curriculum"}
      </Link>
      <div>
        <h1 className={pageTitle}>Add to a module</h1>
        <p className={muted}>New items go at the end of the module. Reorder them in the module&rsquo;s editor.</p>
      </div>
      <AddContentForm modules={modules ?? []} categories={categories ?? []} initialModuleId={initialModuleId} />
    </div>
  );
}
