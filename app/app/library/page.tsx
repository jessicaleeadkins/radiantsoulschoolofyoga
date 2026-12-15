import Link from "next/link";
import { requireProfile, isStaffRole } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { card } from "@/components/ui";

export default async function LibraryPage() {
  const profile = await requireProfile();
  const supabase = await createServerClient();
  const { data: classes } = await supabase
    .from("library_classes")
    .select("id, title, description, duration_minutes, style, access, published")
    .eq("published", true)
    .order("created_at", { ascending: false });

  const fullAccess = isStaffRole(profile.role) || ["member", "trainee", "alumni"].includes(profile.level);
  const list = classes ?? [];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-semibold">Class library</h1>
        <p className="text-ink/70">Recorded classes to practice with, any time.</p>
      </div>
      {!fullAccess && (
        <p className={`${card} border-l-4 border-accent`}>
          You&rsquo;re seeing the free classes. Members get the full library.
        </p>
      )}
      {list.length === 0 ? (
        <p>New classes are on their way.</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {list.map((c) => (
            <li key={c.id}>
              <Link href={`/app/library/${c.id}`} className={`${card} flex h-full flex-col gap-2 hover:ring-2 hover:ring-accent`}>
                <span className="text-sm font-medium uppercase tracking-wide text-accent">
                  {[c.style, c.duration_minutes ? `${c.duration_minutes} min` : null].filter(Boolean).join(" · ") || "Class"}
                </span>
                <span className="text-lg font-semibold text-brand">{c.title}</span>
                {c.description && <span className="line-clamp-3 text-ink/80">{c.description}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
