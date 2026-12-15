"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { setContentPublished, updateContent } from "@/app/teach/content/actions";
import { card, field, secondaryButton } from "@/components/ui";

type Module = { id: string; program: string; number: number; title: string };
type Lesson = { id: string; module_id: string; title: string; kind: string; url: string | null; body: string | null; content_note: string | null; sort: number; published: boolean };
type Assignment = {
  id: string;
  module_id: string;
  title: string;
  kind: string;
  instructions: string;
  min_words: number | null;
  max_words: number | null;
  credit_minutes: number;
  category_id: string | null;
  content_note: string | null;
  due_on: string | null;
  sort: number;
  published: boolean;
};
type Category = { id: string; program: string; name: string };

const KIND_LABEL: Record<string, string> = {
  youtube: "Virtual class",
  canva: "On-demand lecture",
  reading: "Text lesson",
  link: "Link",
  essay: "Reflective essay",
  assignment_reading: "Reading",
};

function Label({ children }: { children: React.ReactNode }) {
  return <span className="text-sm font-medium text-brand">{children}</span>;
}

function useSave(itemId: string) {
  const router = useRouter();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    startTransition(async () => {
      const r = await updateContent(itemId, data);
      setMessage(r.ok ? { ok: true, text: "Saved." } : { ok: false, text: r.error });
      if (r.ok) router.refresh();
    });
  }
  return { message, pending, onSubmit };
}

function SaveRow({ message, pending }: { message: { ok: boolean; text: string } | null; pending: boolean }) {
  return (
    <>
      {message && (
        <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-teal" : "text-red-800"}>
          {message.text}
        </p>
      )}
      <button type="submit" disabled={pending} className={`${secondaryButton} self-start`}>
        {pending ? "Saving…" : "Save changes"}
      </button>
    </>
  );
}

function EditLesson({ l }: { l: Lesson }) {
  const { message, pending, onSubmit } = useSave(l.id);
  return (
    <form onSubmit={onSubmit} className="mt-3 flex flex-col gap-3">
      <input type="hidden" name="type" value={l.kind} />
      <input type="hidden" name="moduleId" value={l.module_id} />
      <label className="flex flex-col gap-1">
        <Label>Title</Label>
        <input name="title" required defaultValue={l.title} className={field} />
      </label>
      {l.kind === "reading" ? (
        <label className="flex flex-col gap-1">
          <Label>Text</Label>
          <textarea name="body" required rows={6} defaultValue={l.body ?? ""} className={`${field} py-3`} />
        </label>
      ) : (
        <label className="flex flex-col gap-1">
          <Label>{l.kind === "youtube" ? "YouTube link" : l.kind === "canva" ? "Canva link" : "Link"}</Label>
          <input name="url" type="url" required inputMode="url" defaultValue={l.url ?? ""} className={field} />
        </label>
      )}
      <label className="flex flex-col gap-1">
        <Label>Content note (optional)</Label>
        <input name="contentNote" defaultValue={l.content_note ?? ""} className={field} />
      </label>
      <SaveRow message={message} pending={pending} />
    </form>
  );
}

function EditAssignment({ a, categories }: { a: Assignment; categories: Category[] }) {
  const { message, pending, onSubmit } = useSave(a.id);
  return (
    <form onSubmit={onSubmit} className="mt-3 flex flex-col gap-3">
      <input type="hidden" name="type" value="assignment" />
      <input type="hidden" name="dueOn" value={a.due_on ?? ""} />
      <input type="hidden" name="moduleId" value={a.module_id} />
      <label className="flex flex-col gap-1">
        <Label>Title</Label>
        <input name="title" required defaultValue={a.title} className={field} />
      </label>
      <label className="flex flex-col gap-1">
        <Label>Type</Label>
        <select name="assignmentKind" defaultValue={a.kind} className={field}>
          <option value="essay">Reflective essay</option>
          <option value="reading">Reading</option>
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <Label>Instructions</Label>
        <textarea name="instructions" rows={8} defaultValue={a.instructions} className={`${field} py-3`} />
      </label>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1">
          <Label>Min words</Label>
          <input name="minWords" type="number" min={1} max={5000} defaultValue={a.min_words ?? ""} className={field} />
        </label>
        <label className="flex flex-col gap-1">
          <Label>Max words</Label>
          <input name="maxWords" type="number" min={1} max={5000} defaultValue={a.max_words ?? ""} className={field} />
        </label>
        <label className="flex flex-col gap-1">
          <Label>Credit (minutes)</Label>
          <input name="creditMinutes" type="number" min={0} max={600} defaultValue={a.credit_minutes} className={field} />
        </label>
      </div>
      <label className="flex flex-col gap-1">
        <Label>Hours category</Label>
        <select name="categoryId" defaultValue={a.category_id ?? ""} className={field}>
          <option value="">None</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <Label>Content note (optional)</Label>
        <input name="contentNote" defaultValue={a.content_note ?? ""} className={field} />
      </label>
      <SaveRow message={message} pending={pending} />
    </form>
  );
}

function ItemRow({ table, id, kindLabel, title, published, children }: {
  table: "lessons" | "assignments";
  id: string;
  kindLabel: string;
  title: string;
  published: boolean;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <li className="flex flex-col gap-1 py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span>
          <span className="block text-xs text-ink/60">
            {kindLabel}
            {!published && " · Hidden from students"}
          </span>
          <span className={`font-medium ${published ? "text-brand" : "text-ink/50"}`}>{title}</span>
        </span>
        <button
          type="button"
          disabled={pending}
          className={secondaryButton}
          onClick={() =>
            startTransition(async () => {
              await setContentPublished(table, id, !published);
              router.refresh();
            })
          }
        >
          {published ? "Hide" : "Show"}
        </button>
      </div>
      <details>
        <summary className="cursor-pointer text-sm text-brand underline-offset-4 hover:underline">Edit</summary>
        {children}
      </details>
    </li>
  );
}

/** Every module's lectures, classes, readings and reflections, each with Edit and Hide/Show. */
export function ContentManager({
  modules,
  lessons,
  assignments,
  categories,
}: {
  modules: Module[];
  lessons: Lesson[];
  assignments: Assignment[];
  categories: Category[];
}) {
  return (
    <div className="flex flex-col gap-2">
      {modules.map((m) => {
        const ls = lessons.filter((l) => l.module_id === m.id).sort((a, b) => a.sort - b.sort);
        const as = assignments.filter((a) => a.module_id === m.id).sort((a, b) => a.sort - b.sort);
        const cats = categories.filter((c) => c.program === m.program);
        return (
          <details key={m.id} className={card}>
            <summary className="cursor-pointer">
              <span className="text-xs font-medium uppercase tracking-wider text-accent">
                {m.program} · Module {m.number}
              </span>
              <span className="block font-medium text-brand">
                {m.title} <span className="text-sm font-normal text-ink/60">({ls.length + as.length} items)</span>
              </span>
            </summary>
            {ls.length + as.length === 0 ? (
              <p className="mt-3 text-sm text-ink/60">Nothing added yet.</p>
            ) : (
              <ul className="mt-2 divide-y divide-sand-light">
                {ls.map((l) => (
                  <ItemRow key={l.id} table="lessons" id={l.id} kindLabel={KIND_LABEL[l.kind] ?? "Lesson"} title={l.title} published={l.published}>
                    <EditLesson l={l} />
                  </ItemRow>
                ))}
                {as.map((a) => (
                  <ItemRow
                    key={a.id}
                    table="assignments"
                    id={a.id}
                    kindLabel={a.kind === "reading" ? KIND_LABEL.assignment_reading : KIND_LABEL.essay}
                    title={a.title}
                    published={a.published}
                  >
                    <EditAssignment a={a} categories={cats} />
                  </ItemRow>
                ))}
              </ul>
            )}
          </details>
        );
      })}
    </div>
  );
}
