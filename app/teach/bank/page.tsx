import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { BankList, type BankEntry } from "@/app/teach/bank/BankList";
import { mainButton, muted, pageTitle } from "@/components/ui";
import { getTrainings } from "@/lib/trainings-data";
import { activeTrainings, labelMap } from "@/lib/trainings";

export const metadata = { title: "Content bank" };

/** Every lecture, reading and assignment, written once and placed in as many modules as needed. */
export default async function ContentBankPage() {
  await requireStaff();
  const supabase = await createServerClient();
  const [{ data: items }, { data: lessons }, { data: assignments }, { data: modules }, { data: categories }, { data: t1 }, { data: t2 }] = await Promise.all([
    supabase
      .from("content_bank")
      .select("id, item_type, title, lesson_kind, assignment_kind, credit_minutes, quiz, updated_at")
      .order("title"),
    supabase.from("lessons").select("id, bank_id, module_id").not("bank_id", "is", null),
    supabase.from("assignments").select("id, bank_id, module_id").not("bank_id", "is", null),
    supabase.from("modules").select("id, program, number, title").order("program").order("number"),
    supabase.from("ya_categories").select("id, program, name, sort").order("sort"),
    supabase.from("lessons").select("track").not("track", "is", null),
    supabase.from("assignments").select("track").not("track", "is", null),
  ]);
  const tracks = [...new Set([...(t1 ?? []), ...(t2 ?? [])].map((r) => r.track!).filter(Boolean))].sort();
  const trainings = await getTrainings();

  const placedIn = new Map<string, string[]>();
  for (const p of [...(lessons ?? []), ...(assignments ?? [])]) {
    placedIn.set(p.bank_id!, [...(placedIn.get(p.bank_id!) ?? []), p.module_id]);
  }
  const entries: BankEntry[] = (items ?? []).map((i) => ({
    id: i.id,
    type: i.item_type as "lesson" | "assignment",
    kind: (i.item_type === "lesson" ? i.lesson_kind : i.assignment_kind) ?? "",
    title: i.title,
    credit: i.credit_minutes,
    quiz: Array.isArray(i.quiz) ? i.quiz.length : 0,
    modules: placedIn.get(i.id) ?? [],
  }));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <Link href="/teach/content" className="text-brand underline-offset-4 hover:underline">
          ← Curriculum
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className={pageTitle}>Content bank</h1>
          <Link href="/teach/content/add" className={mainButton}>
            Add content
          </Link>
        </div>
        <p className={muted}>
          Every lecture, reading and assignment, written once. Put one in more modules, in either training, and edit it here or in any module: every
          copy updates. Each module keeps its own order, due date, hours and students&rsquo; work.
        </p>
      </div>
      <BankList
        entries={entries}
        modules={modules ?? []}
        categories={categories ?? []}
        tracks={tracks}
        names={{
          active: labelMap(activeTrainings(trainings)),
          short: labelMap(trainings, true),
        }}
      />
    </div>
  );
}
