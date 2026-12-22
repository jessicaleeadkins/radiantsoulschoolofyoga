import Link from "next/link";
import { getTrainings } from "@/lib/trainings-data";
import { labelMap } from "@/lib/trainings";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { BankEditForm } from "@/app/teach/bank/[id]/BankEditForm";
import { card, muted, pageTitle } from "@/components/ui";
import { readPrompts } from "@/lib/guided";

export const metadata = { title: "Edit content" };

/** Edit a bank item once; every module it's placed in shows the change. */
export default async function BankItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireStaff();
  const supabase = await createServerClient();
  const { data: item } = await supabase.from("content_bank").select("*").eq("id", id).maybeSingle();
  if (!item) notFound();
  const [{ data: lessons }, { data: assignments }, { data: modules }] = await Promise.all([
    supabase.from("lessons").select("module_id").eq("bank_id", id),
    supabase.from("assignments").select("module_id").eq("bank_id", id),
    supabase.from("modules").select("id, program, number, title"),
  ]);
  const placed = [...(lessons ?? []), ...(assignments ?? [])].map((p) => (modules ?? []).find((m) => m.id === p.module_id)).filter((m) => m !== undefined);
  const quizCount = Array.isArray(item.quiz) ? item.quiz.length : 0;

  const shortName = labelMap(await getTrainings(), true);
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <Link href="/teach/bank" className="text-brand underline-offset-4 hover:underline">
          ← Content bank
        </Link>
        <h1 className={pageTitle}>{item.title}</h1>
        <p className={muted}>
          {placed.length === 0
            ? "Not in a module yet. Add it to modules from the content bank."
            : `Saving updates it in ${placed.length === 1 ? "its module" : `all ${placed.length} modules`}: ${placed
                .map((m) => `${shortName[m!.program] ?? m!.program} Module ${m!.number}`)
                .join(", ")}.`}
        </p>
      </div>
      <section className={card}>
        <BankEditForm
          item={{
            id: item.id,
            type: item.item_type === "lesson" ? (item.lesson_kind as string) : "assignment",
            assignmentKind: item.assignment_kind ?? "essay",
            title: item.title,
            url: item.url,
            body: item.body,
            summary: item.summary,
            instructions: item.instructions,
            minWords: item.min_words,
            maxWords: item.max_words,
            prompts: readPrompts(item.prompts),
            credit: item.credit_minutes,
            contentNote: item.content_note,
          }}
        />
      </section>
      {item.lesson_kind === "canva" && (
        <p className={muted}>
          {quizCount > 0 ? `This lecture has a ${quizCount}-question quiz.` : "This lecture has no quiz."} Edit the quiz in any module it&rsquo;s in: every copy
          gets the same quiz.
        </p>
      )}
    </div>
  );
}
