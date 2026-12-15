import { requireStaff } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { AddContentForm } from "@/app/teach/content/AddContentForm";
import { ModuleDates } from "@/app/teach/content/ModuleDates";
import { ContentManager } from "@/app/teach/content/ContentManager";
import Link from "next/link";
import { card, secondaryButton } from "@/components/ui";

export default async function ContentPage() {
  await requireStaff();
  const supabase = await createServerClient();
  const [{ data: modules }, { data: lessons }, { data: assignments }, { data: categories }] = await Promise.all([
    supabase.from("modules").select("id, program, number, title, opens_on").order("program").order("number"),
    supabase.from("lessons").select("id, module_id, title, kind, url, body, content_note, sort, published").order("sort"),
    supabase
      .from("assignments")
      .select("id, module_id, title, kind, instructions, min_words, max_words, credit_minutes, category_id, content_note, due_on, sort, published")
      .order("sort"),
    supabase.from("ya_categories").select("id, program, name, sort").order("sort"),
  ]);
  const mods = (modules ?? []).map((m) => ({
    ...m,
    lessonTitles: [
      ...(lessons ?? []).filter((l) => l.module_id === m.id).map((l) => l.title),
      ...(assignments ?? []).filter((a) => a.module_id === m.id).map((a) => `Assignment: ${a.title}`),
    ],
  }));

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <h1 className="text-2xl font-medium text-brand">Add training content</h1>
        <p className="text-ink/70">For lectures, virtual classes and assignments inside a YTT module. Not part of a module?</p>
        <nav aria-label="Other things to add" className="flex flex-wrap gap-2">
          <Link href="/teach/library" className={secondaryButton}>
            Video to the Class Library
          </Link>
          <Link href="/teach/classes" className={secondaryButton}>
            Live class link
          </Link>
          <Link href="/teach/announcements" className={secondaryButton}>
            Announcement
          </Link>
        </nav>
      </div>
      <AddContentForm modules={modules ?? []} categories={categories ?? []} />
      <section className={`${card} flex flex-col gap-2`}>
        <h2 className="text-lg font-medium">When modules open</h2>
        <p className="text-ink/70">Students see a module&rsquo;s lessons from this date on. Leave it empty to keep a module closed.</p>
        <ModuleDates modules={mods} />
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">Edit what&rsquo;s in each module</h2>
        <p className="text-ink/70">Open a module to edit any lecture, class, reading or reflection, or hide it from students.</p>
        <ContentManager modules={modules ?? []} lessons={lessons ?? []} assignments={assignments ?? []} categories={categories ?? []} />
      </section>
    </div>
  );
}
