"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { addReading, deleteReading, setReadingPublished, updateReading } from "@/app/teach/reading/actions";
import { READING_KINDS } from "@/lib/readings";

/** Trainings to choose from (in order), and every training's short name for labels. */
export type ReadingTrainings = { choices: { code: string; shortName: string }[]; names: Record<string, string> };
import { card, field, mainButton, secondaryButton } from "@/components/ui";

export type ReadingRow = {
  id: string;
  title: string;
  author: string | null;
  url: string | null;
  kind: string;
  programs: string[];
  module_id: string | null;
  note: string | null;
  sort: number;
  published: boolean;
};
export type ModuleOption = { id: string; program: string; number: number; title: string };

function ReadingFields({ r, modules, trainings }: { r?: ReadingRow; modules: ModuleOption[]; trainings: ReadingTrainings }) {
  return (
    <>
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">Title</span>
        <input name="title" required maxLength={200} defaultValue={r?.title} className={field} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">Author (optional)</span>
        <input name="author" maxLength={200} defaultValue={r?.author ?? ""} className={field} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">Link (optional)</span>
        <input name="url" type="url" inputMode="url" placeholder="https://…" defaultValue={r?.url ?? ""} className={field} />
        <span className="text-sm text-ink/60">A Google Drive file, a PDF, or where to buy the book. Leave empty for a book students already have.</span>
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">Kind</span>
        <select name="kind" defaultValue={r?.kind ?? "required"} className={field}>
          {READING_KINDS.map((k) => (
            <option key={k.value} value={k.value}>
              {k.label}
            </option>
          ))}
        </select>
      </label>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 font-medium text-brand">Which training</legend>
        {trainings.choices.map((t, i) => (
          <label key={t.code} className="flex min-h-11 items-center gap-3">
            <input type="checkbox" name={`program_${t.code}`} defaultChecked={r ? r.programs.includes(t.code) : i === 0} className="h-5 w-5 accent-brand" />
            {t.shortName}
          </label>
        ))}
        <span className="text-sm text-ink/60">300-hour students also see the 200-hour readings.</span>
      </fieldset>
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">Read for a module (optional)</span>
        <select name="moduleId" defaultValue={r?.module_id ?? ""} className={field}>
          <option value="">Not tied to a module</option>
          {modules.map((m) => (
            <option key={m.id} value={m.id}>
              {trainings.names[m.program] ?? m.program} · Module {m.number}: {m.title}
            </option>
          ))}
        </select>
        <span className="text-sm text-ink/60">It also shows at the end of that module.</span>
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">Note for students (optional)</span>
        <textarea name="note" rows={3} maxLength={1000} defaultValue={r?.note ?? ""} placeholder="Chapters 1–3 before our first weekend." className={`${field} py-3`} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">Order</span>
        <input name="sort" type="number" inputMode="numeric" defaultValue={r?.sort ?? 0} className={`${field} w-28`} />
        <span className="text-sm text-ink/60">Lower numbers show first within their kind.</span>
      </label>
    </>
  );
}

function useSaver() {
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  return { message, setMessage, pending, startTransition };
}

function Message({ m }: { m: { ok: boolean; text: string } | null }) {
  if (!m) return null;
  return (
    <p role={m.ok ? "status" : "alert"} className={m.ok ? "text-teal" : "text-red-800"}>
      {m.text}
    </p>
  );
}

export function AddReadingForm({ modules, trainings }: { modules: ModuleOption[]; trainings: ReadingTrainings }) {
  const router = useRouter();
  const { message, setMessage, pending, startTransition } = useSaver();
  const [formKey, setFormKey] = useState(0);
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    startTransition(async () => {
      const r = await addReading(data);
      if (r.ok) {
        setMessage({ ok: true, text: "Added. Students see it now." });
        setFormKey((k) => k + 1);
        router.refresh();
      } else setMessage({ ok: false, text: r.error });
    });
  }
  return (
    <form key={formKey} onSubmit={onSubmit} className={`${card} flex flex-col gap-4`}>
      <ReadingFields modules={modules} trainings={trainings} />
      <Message m={message} />
      <button type="submit" disabled={pending} className={mainButton}>
        {pending ? "Adding…" : "Add reading"}
      </button>
    </form>
  );
}

function EditReading({ r, modules, trainings }: { r: ReadingRow; modules: ModuleOption[]; trainings: ReadingTrainings }) {
  const router = useRouter();
  const { message, setMessage, pending, startTransition } = useSaver();
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    startTransition(async () => {
      const res = await updateReading(r.id, data);
      setMessage(res.ok ? { ok: true, text: "Saved." } : { ok: false, text: res.error });
      if (res.ok) router.refresh();
    });
  }
  return (
    <details className="w-full">
      <summary className="cursor-pointer text-sm text-brand underline-offset-4 hover:underline">Edit</summary>
      <form onSubmit={onSubmit} className="mt-3 flex flex-col gap-4">
        <ReadingFields r={r} modules={modules} trainings={trainings} />
        <Message m={message} />
        <button type="submit" disabled={pending} className={`${secondaryButton} self-start`}>
          {pending ? "Saving…" : "Save changes"}
        </button>
      </form>
    </details>
  );
}

export function ReadingAdminList({ rows, modules, trainings }: { rows: ReadingRow[]; modules: ModuleOption[]; trainings: ReadingTrainings }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  if (rows.length === 0) return <p>No readings yet. Add the student manual first.</p>;
  const moduleLabel = new Map(modules.map((m) => [m.id, `Module ${m.number}`]));
  const kindLabel = new Map<string, string>(READING_KINDS.map((k) => [k.value, k.label]));
  const run = (fn: () => Promise<unknown>) =>
    startTransition(async () => {
      await fn();
      router.refresh();
    });
  return (
    <ul className="flex flex-col gap-2">
      {rows.map((r) => (
        <li key={r.id} className={`${card} flex flex-wrap items-center justify-between gap-3`}>
          <span className="min-w-0">
            <span className="font-medium text-brand">{r.title}</span>
            <span className="block text-sm text-ink/70">
              {[
                kindLabel.get(r.kind),
                r.programs.map((p) => trainings.names[p] ?? p).join(" and "),
                r.module_id ? moduleLabel.get(r.module_id) : null,
                r.url ? null : "No link",
                r.published ? "Showing" : "Hidden",
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </span>
          <span className="flex gap-2">
            <button type="button" disabled={pending} className={secondaryButton} onClick={() => run(() => setReadingPublished(r.id, !r.published))}>
              {r.published ? "Hide" : "Show"}
            </button>
            <button
              type="button"
              disabled={pending}
              className={`${secondaryButton} border-red-800 text-red-800`}
              aria-label={`Delete ${r.title}`}
              onClick={() => run(() => deleteReading(r.id))}
            >
              Delete
            </button>
          </span>
          <EditReading r={r} modules={modules} trainings={trainings} />
        </li>
      ))}
    </ul>
  );
}
