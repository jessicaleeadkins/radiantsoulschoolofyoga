import { SubNav, CLASS_PAGES } from "@/components/SubNav";
import { requireStaff } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { AddLibraryClassForm, LibraryList } from "@/app/teach/library/LibraryAdmin";

export default async function TeachLibraryPage() {
  await requireStaff();
  const supabase = await createServerClient();
  const { data: classes } = await supabase
    .from("library_classes")
    .select("id, title, url, description, style, duration_minutes, access, published")
    .order("created_at", { ascending: false });

  return (
    <div className="flex flex-col gap-8">
      <div>
        <SubNav label="Classes" items={CLASS_PAGES} current="/teach/library" />
        <h1 className="text-2xl font-medium text-brand">Class library</h1>
        <p className="text-ink/70">Recorded classes only. School lectures and virtual classes for training go in Add content.</p>
      </div>
      <AddLibraryClassForm />
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">In the library</h2>
        <LibraryList classes={classes ?? []} />
      </section>
    </div>
  );
}
