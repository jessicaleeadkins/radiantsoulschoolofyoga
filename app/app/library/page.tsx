import { requireProfile, isStaffRole } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { ClassCard } from "@/components/ClassCard";
import { card, muted, pageTitle } from "@/components/ui";

export default async function LibraryPage() {
  const profile = await requireProfile();
  const supabase = await createServerClient();
  const { data: classes } = await supabase
    .from("library_classes")
    .select("id, title, url, description, duration_minutes, style")
    .eq("published", true)
    .order("created_at", { ascending: false });

  const fullAccess = isStaffRole(profile.role) || ["member", "trainee", "alumni"].includes(profile.level);
  const list = classes ?? [];

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className={pageTitle}>Class library</h1>
        <p className={muted}>Recorded classes to practice with, any time.</p>
      </div>
      {!fullAccess && <p className={`${card} text-sm`}>You&rsquo;re seeing the free classes. Members get the full library.</p>}
      {list.length === 0 ? (
        <p>New classes are on their way.</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {list.map((c) => (
            <li key={c.id}>
              <ClassCard c={c} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
