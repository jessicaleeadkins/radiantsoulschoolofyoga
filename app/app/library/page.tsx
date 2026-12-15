import { requireProfile, isStaffRole } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { ClassCard } from "@/components/ClassCard";
import { card, muted, pageTitle } from "@/components/ui";

export default async function LibraryPage() {
  const profile = await requireProfile();
  const supabase = await createServerClient();
  // Opening the tab clears its number.
  await supabase.rpc("mark_seen", { p_area: "library" });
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
        // Small cards: 2 across on phones, 3 on tablets, 4 on laptops (the grid widens past the reading column there).
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:-mx-32 lg:grid-cols-4">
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
