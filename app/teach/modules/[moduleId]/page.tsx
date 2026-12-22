import Link from "next/link";
import { getTrainings } from "@/lib/trainings-data";
import { labelMap, trainingLabel } from "@/lib/trainings";
import { notFound } from "next/navigation";
import { RecordingsManager } from "@/app/teach/recordings/RecordingsManager";
import { RECORDING_COLUMNS, toRecording } from "@/lib/recordings-data";
import { requireStaff } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { modulePath } from "@/lib/training";
import { EditAssignment, EditLesson, ItemRow } from "@/app/teach/content/ContentManager";
import { ModuleDetailsForm } from "./ModuleDetailsForm";
import { QuizBuilder, type QuizDraft } from "./QuizBuilder";
import { SharedNote } from "@/app/teach/bank/SharedNote";
import { card, secondaryButton } from "@/components/ui";

/** One module's editor: its details, its steps in order with up/down arrows, and each lecture's quiz. */
export default async function ModuleEditorPage({ params }: { params: Promise<{ moduleId: string }> }) {
  const { moduleId } = await params;
  await requireStaff();
  const supabase = await createServerClient();
  const trainings = await getTrainings();
  const shortName = labelMap(trainings, true);

  const { data: mod } = await supabase.from("modules").select("id, program, number, title, description").eq("id", moduleId).maybeSingle();
  if (!mod) notFound();

  const [{ data: lessons }, { data: assignments }, { data: categories }, { data: recordings }, { data: questions }, { data: keys }, { data: allModules }] = await Promise.all([
    supabase.from("lessons").select("id, module_id, bank_id, title, kind, url, body, content_note, summary, track, only_for, sort, published").eq("module_id", mod.id).order("sort"),
    supabase
      .from("assignments")
      .select("id, module_id, bank_id, title, kind, instructions, min_words, max_words, prompts, credit_minutes, category_id, content_note, due_on, track, only_for, sort, published")
      .eq("module_id", mod.id)
      .order("sort"),
    supabase.from("ya_categories").select("id, program, name").eq("program", mod.program).order("sort"),
    supabase.from("lecture_recordings").select(RECORDING_COLUMNS).eq("module_id", mod.id).order("sort").order("created_at"),
    supabase.from("lesson_quiz_questions").select("id, lesson_id, prompt, options, sort").order("sort"),
    supabase.from("lesson_quiz_keys").select("question_id, correct_index, explanation"),
    supabase.from("modules").select("id, program, number, title").order("program").order("number"),
  ]);
  // Where a step can move: this training's modules first, then the other training's.
  const otherModules = (allModules ?? [])
    .filter((m) => m.id !== mod.id)
    .sort((a, b) => Number(b.program === mod.program) - Number(a.program === mod.program))
    .map((m) => ({
      id: m.id,
      label: `${shortName[m.program] ?? m.program} · Module ${m.number}: ${m.title}`,
    }));

  const keyFor = new Map((keys ?? []).map((k) => [k.question_id, k]));
  const quizFor = (lessonId: string): QuizDraft[] =>
    (questions ?? [])
      .filter((q) => q.lesson_id === lessonId)
      .map((q) => ({
        prompt: q.prompt,
        options: q.options,
        correctIndex: keyFor.get(q.id)?.correct_index ?? -1,
        explanation: keyFor.get(q.id)?.explanation ?? "",
      }));

  const path = modulePath(lessons ?? [], assignments ?? []);
  // Elective tracks are a 300HR thing; offer the tracks already used in this module.
  const tracks =
    mod.program === "300HR"
      ? [...new Set([...(lessons ?? []), ...(assignments ?? [])].map((i) => i.track).filter((t): t is string => Boolean(t)))].sort()
      : undefined;
  // Names for items made just for one student.
  const forIds = [...new Set([...(lessons ?? []), ...(assignments ?? [])].map((i) => i.only_for).filter((x): x is string => Boolean(x)))];
  const { data: forPeople } = forIds.length
    ? await supabase.from("profiles").select("id, full_name, email").in("id", forIds)
    : {
        data: [] as {
          id: string;
          full_name: string | null;
          email: string | null;
        }[],
      };
  const forName = new Map((forPeople ?? []).map((p) => [p.id, p.full_name || p.email || "one student"]));
  const tags = (i: { track: string | null; only_for: string | null }) =>
    `${i.track ? ` · Track: ${i.track}` : ""}${i.only_for ? ` · Only for ${forName.get(i.only_for) ?? "one student"}` : ""}`;
  const programName = trainingLabel(trainings, mod.program);

  // Steps from the content bank: the other modules each one is in.
  const lessonBanks = [...new Set((lessons ?? []).map((l) => l.bank_id).filter((x): x is string => Boolean(x)))];
  const assignmentBanks = [...new Set((assignments ?? []).map((a) => a.bank_id).filter((x): x is string => Boolean(x)))];
  const [{ data: lessonCopies }, { data: assignmentCopies }] = await Promise.all([
    lessonBanks.length
      ? supabase.from("lessons").select("bank_id, module_id").in("bank_id", lessonBanks).neq("module_id", mod.id)
      : Promise.resolve({
          data: [] as { bank_id: string | null; module_id: string }[],
        }),
    assignmentBanks.length
      ? supabase.from("assignments").select("bank_id, module_id").in("bank_id", assignmentBanks).neq("module_id", mod.id)
      : Promise.resolve({
          data: [] as { bank_id: string | null; module_id: string }[],
        }),
  ]);
  const moduleLabel = new Map((allModules ?? []).map((m) => [m.id, `${shortName[m.program] ?? m.program} Module ${m.number}`]));
  const elsewhere = (copies: { bank_id: string | null; module_id: string }[] | null, bankId: string) =>
    [...new Set((copies ?? []).filter((c) => c.bank_id === bankId).map((c) => c.module_id))].map((id) => ({ id, label: moduleLabel.get(id) ?? "another module" }));
  const sharedTag = (n: number) => (n > 0 ? ` · Shared with ${n} other ${n === 1 ? "module" : "modules"}` : "");

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <Link href={`/teach/content?program=${mod.program}`} className="text-brand underline-offset-4 hover:underline">
          ← Curriculum
        </Link>
        <p className="text-sm font-medium uppercase tracking-wide text-accent">
          {programName} · Module {mod.number}
        </p>
        <h1 className="text-2xl font-medium text-brand">{mod.title}</h1>
        <div className="flex flex-wrap gap-2">
          <Link href={`/teach/content/add?module=${mod.id}`} className={secondaryButton}>
            Add to this module
          </Link>
          <Link href={`/app/training/${mod.id}`} className={secondaryButton}>
            See it as a student
          </Link>
        </div>
      </div>

      <section className={`${card} flex flex-col gap-3`}>
        <h2 className="text-lg font-medium">Module details</h2>
        <ModuleDetailsForm moduleId={mod.id} title={mod.title} description={mod.description} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">Steps, in the order students follow them</h2>
        <p className="text-ink/70">Move a step with the arrows, or type its new step number. Click a title to rename it, pick a new type, or move it to another module (it goes to the end there, with students&rsquo; work). Changes save as you go. A lecture with a quiz keeps the steps after it locked until the quiz is passed.</p>
        {path.length === 0 ? (
          <p className={card}>Nothing here yet. Use &ldquo;Add to this module&rdquo; to add the first lesson.</p>
        ) : (
          <ul className={`${card} divide-y divide-sand-light py-1`}>
            {path.map((step, i) => {
              const move = { moduleId: mod.id, position: i + 1, first: i === 0, last: i === path.length - 1, total: path.length, modules: otherModules };
              if (step.type === "lesson") {
                const l = step.item;
                const quiz = quizFor(l.id);
                const others = l.bank_id ? elsewhere(lessonCopies, l.bank_id) : [];
                const label = `${quiz.length > 0 ? `Quiz (${quiz.length})` : ""}${tags(l)}${sharedTag(others.length)}`.replace(/^ · /, "");
                return (
                  <ItemRow key={l.id} table="lessons" id={l.id} kindLabel={label} title={l.title} published={l.published} move={move} kind={l.kind}>
                    {l.bank_id && <SharedNote table="lessons" itemId={l.id} bankId={l.bank_id} elsewhere={others} />}
                    <EditLesson l={l} tracks={tracks} />
                    {l.kind === "canva" && <QuizBuilder lessonId={l.id} initial={quiz} />}
                  </ItemRow>
                );
              }
              const a = step.item;
              const others = a.bank_id ? elsewhere(assignmentCopies, a.bank_id) : [];
              return (
                <ItemRow
                  key={a.id}
                  table="assignments"
                  id={a.id}
                  kindLabel={`${tags(a)}${sharedTag(others.length)}`.replace(/^ · /, "")}
                  kind={a.kind}
                  title={a.title}
                  published={a.published}
                  move={move}
                >
                  {a.bank_id && <SharedNote table="assignments" itemId={a.id} bankId={a.bank_id} elsewhere={others} />}
                  <EditAssignment a={a} categories={categories ?? []} tracks={tracks} />
                </ItemRow>
              );
            })}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="recordings-title">
        <h2 id="recordings-title" className="text-lg font-medium">
          Recorded lectures
        </h2>
        <p className="text-ink/70">
          Recordings of this module&rsquo;s sessions, for anyone who missed one, joined by live stream, or trains online. Everyone in this
          training (graduates too) can watch once the module opens. Watching one all the way through logs its hours for you to confirm.
        </p>
        <RecordingsManager
          place={{ program: mod.program, modules: [], fixedModuleId: mod.id }}
          recordings={(recordings ?? []).map(toRecording)}
          categories={categories ?? []}
        />
      </section>
    </div>
  );
}
