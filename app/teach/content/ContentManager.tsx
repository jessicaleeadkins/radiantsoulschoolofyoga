"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { deleteContent, moveItemToModule, moveModuleItem, moveModuleItemTo, quickEditItem, setContentPublished, updateContent } from "@/app/teach/content/actions";
import { PromptsEditor } from "@/app/teach/content/PromptsEditor";
import { card, field, secondaryButton } from "@/components/ui";
import { readPrompts } from "@/lib/guided";

export type Module = { id: string; program: string; number: number; title: string };
export type Lesson = {
  id: string;
  module_id: string;
  title: string;
  kind: string;
  url: string | null;
  body: string | null;
  content_note: string | null;
  summary: string | null;
  track?: string | null;
  only_for?: string | null;
  sort: number;
  published: boolean;
};
export type Assignment = {
  id: string;
  module_id: string;
  title: string;
  kind: string;
  instructions: string;
  min_words: number | null;
  max_words: number | null;
  prompts?: unknown;
  credit_minutes: number;
  category_id: string | null;
  content_note: string | null;
  due_on: string | null;
  track?: string | null;
  only_for?: string | null;
  sort: number;
  published: boolean;
};
export type Category = { id: string; program: string; name: string };

export const KIND_LABEL: Record<string, string> = {
  youtube: "Virtual class",
  canva: "On-demand lecture",
  reading: "Text lesson",
  link: "Link",
  essay: "Reflective essay",
  guided: "Guided reflection",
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

export function EditLesson({ l, tracks }: { l: Lesson; tracks?: string[] }) {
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
        <Label>Brief description (shown on the lesson card)</Label>
        <textarea name="summary" rows={4} defaultValue={l.summary ?? ""} className={`${field} py-3`} />
      </label>
      <label className="flex flex-col gap-1">
        <Label>Content note (optional)</Label>
        <input name="contentNote" defaultValue={l.content_note ?? ""} className={field} />
      </label>
      {tracks && <TrackField value={l.track ?? ""} tracks={tracks} id={`${l.id}-track`} />}
      <SaveRow message={message} pending={pending} />
    </form>
  );
}

export function EditAssignment({ a, categories, tracks }: { a: Assignment; categories: Category[]; tracks?: string[] }) {
  const { message, pending, onSubmit } = useSave(a.id);
  const [kind, setKind] = useState(a.kind);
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
        <select name="assignmentKind" value={kind} onChange={(e) => setKind(e.target.value)} className={field}>
          <option value="essay">Reflective essay</option>
          <option value="guided">Guided reflection</option>
          <option value="reading">Reading</option>
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <Label>{kind === "guided" ? "Introduction (optional)" : "Instructions"}</Label>
        <textarea name="instructions" rows={kind === "guided" ? 4 : 8} defaultValue={a.instructions} className={`${field} py-3`} />
      </label>
      {kind === "guided" && <PromptsEditor initial={readPrompts(a.prompts)} />}
      <div className="grid gap-3 sm:grid-cols-3">
        {kind !== "guided" && (
          <>
            <label className="flex flex-col gap-1">
              <Label>Min words</Label>
              <input name="minWords" type="number" min={1} max={5000} defaultValue={a.min_words ?? ""} className={field} />
            </label>
            <label className="flex flex-col gap-1">
              <Label>Max words</Label>
              <input name="maxWords" type="number" min={1} max={20000} defaultValue={a.max_words ?? ""} placeholder="3000" className={field} />
              <span className="text-xs text-ink/60">Empty means 3,000. Raise it for a longer essay.</span>
            </label>
          </>
        )}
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
      {tracks && <TrackField value={a.track ?? ""} tracks={tracks} id={`${a.id}-track`} />}
      <SaveRow message={message} pending={pending} />
    </form>
  );
}

const TYPE_OPTIONS: Record<"lessons" | "assignments", [string, string][]> = {
  lessons: [
    ["canva", "On-demand lecture"],
    ["youtube", "Virtual class"],
    ["reading", "Text lesson"],
    ["link", "Link"],
  ],
  assignments: [
    ["essay", "Reflective essay"],
    ["guided", "Guided reflection"],
    ["reading", "Reading"],
  ],
};

export function ItemRow({ table, id, kindLabel, title, published, children, move, kind }: {
  table: "lessons" | "assignments";
  id: string;
  /** With `kind`, only the extra tags (quiz, track, only for); otherwise the type and tags. */
  kindLabel: string;
  title: string;
  published: boolean;
  children: React.ReactNode;
  /** Arrows and a typed step number for the module's path. */
  move?: { moduleId: string; position: number; first: boolean; last: boolean; total?: number; modules?: { id: string; label: string }[] };
  /** The item's type, editable in place. */
  kind?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [moveError, setMoveError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  function remove() {
    setMoveError(null);
    startTransition(async () => {
      const r = await deleteContent(table, id);
      if (!r.ok) {
        setConfirming(false);
        setMoveError(r.error);
      }
      router.refresh();
    });
  }
  function shift(direction: "up" | "down") {
    if (!move) return;
    setMoveError(null);
    startTransition(async () => {
      const r = await moveModuleItem(move.moduleId, id, direction);
      if (!r.ok) setMoveError(r.error);
      router.refresh();
    });
  }
  // Inline edits: a typed step number, the title and the type, each saved when you leave the field.
  const [step, setStep] = useState(String(move?.position ?? ""));
  const [name, setName] = useState(title);
  const [saved, setSaved] = useState<string | null>(null);
  useEffect(() => setStep(String(move?.position ?? "")), [move?.position]);
  useEffect(() => setName(title), [title]);
  function run(action: () => Promise<{ ok: true } | { ok: false; error: string }>, done: string, onFail?: () => void) {
    setMoveError(null);
    setSaved(null);
    startTransition(async () => {
      const r = await action();
      if (r.ok) setSaved(done);
      else {
        setMoveError(r.error);
        onFail?.();
      }
      router.refresh();
    });
  }
  function commitStep() {
    if (!move) return;
    const n = Number(step);
    if (!step || !Number.isFinite(n) || n === move.position) return setStep(String(move.position));
    run(() => moveModuleItemTo(move.moduleId, id, n), "Moved.", () => setStep(String(move.position)));
  }
  const [target, setTarget] = useState("");
  function moveToModule() {
    if (!target) return;
    run(() => moveItemToModule(table, id, target), "Moved.", () => setTarget(""));
  }
  function commitName() {
    const t = name.trim();
    if (t === title) return;
    if (!t) return setName(title);
    run(() => quickEditItem(table, id, { title: t }), "Renamed.", () => setName(title));
  }
  return (
    <li className="flex flex-col gap-1 py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {move && (
          <span className="flex flex-col gap-1">
            <button
              type="button"
              disabled={pending || move.first}
              onClick={() => shift("up")}
              aria-label={`Move "${title}" up`}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-sand text-brand hover:bg-sand-light disabled:opacity-30"
            >
              ↑
            </button>
            <button
              type="button"
              disabled={pending || move.last}
              onClick={() => shift("down")}
              aria-label={`Move "${title}" down`}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-sand text-brand hover:bg-sand-light disabled:opacity-30"
            >
              ↓
            </button>
          </span>
        )}
        {move && kind ? (
          <span className="flex min-w-0 flex-1 flex-col gap-2">
            <span className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-1 text-xs text-ink/60">
                Step
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={move.total}
                  value={step}
                  disabled={pending}
                  onChange={(e) => setStep(e.target.value)}
                  onBlur={commitStep}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      (e.target as HTMLInputElement).blur();
                    }
                  }}
                  aria-label={`Step number for "${title}"`}
                  className="h-9 w-14 rounded-lg border border-sand bg-white px-2 text-center text-sm text-ink"
                />
              </label>
              <select
                value={kind}
                disabled={pending}
                onChange={(e) => run(() => quickEditItem(table, id, { kind: e.target.value }), "Type changed.")}
                aria-label={`Type of "${title}"`}
                className="h-9 rounded-lg border border-sand bg-white px-2 text-sm"
              >
                {TYPE_OPTIONS[table].map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              {kindLabel && <span className="text-xs text-ink/60">{kindLabel}</span>}
              {!published && <span className="text-xs text-ink/60">Hidden from students</span>}
              {saved && !pending && (
                <span role="status" className="text-xs text-teal">
                  {saved}
                </span>
              )}
            </span>
            <input
              value={name}
              disabled={pending}
              onChange={(e) => setName(e.target.value)}
              onBlur={commitName}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  (e.target as HTMLInputElement).blur();
                }
                if (e.key === "Escape") setName(title);
              }}
              aria-label={`Title of step ${move.position}`}
              maxLength={200}
              className={`w-full rounded-lg border border-transparent bg-transparent px-2 py-1 font-medium hover:border-sand focus:border-brand focus:bg-white ${published ? "text-brand" : "text-ink/50"}`}
            />
            {move.modules && move.modules.length > 0 && (
              <span className="flex flex-wrap items-center gap-2">
                <select
                  value={target}
                  disabled={pending}
                  onChange={(e) => setTarget(e.target.value)}
                  aria-label={`Move "${title}" to another module`}
                  className="h-9 max-w-full rounded-lg border border-sand bg-white px-2 text-sm"
                >
                  <option value="">Move to another module…</option>
                  {move.modules.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
                {target && (
                  <button type="button" disabled={pending} onClick={moveToModule} className={secondaryButton}>
                    {pending ? "Moving…" : "Move"}
                  </button>
                )}
              </span>
            )}
          </span>
        ) : (
          <span className="flex-1">
            <span className="block text-xs text-ink/60">
              {move && `Step ${move.position} · `}
              {kindLabel}
              {!published && " · Hidden from students"}
            </span>
            <span className={`font-medium ${published ? "text-brand" : "text-ink/50"}`}>{title}</span>
          </span>
        )}
        <span className="flex flex-wrap gap-2">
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
          {!confirming && (
            <button type="button" disabled={pending} className={secondaryButton} onClick={() => setConfirming(true)}>
              Delete
            </button>
          )}
        </span>
      </div>
      {confirming && (
        <div role="group" aria-label={`Delete "${title}"?`} className="flex flex-wrap items-center gap-2 rounded-xl bg-sand-light p-3">
          <span className="flex-1 text-sm">
            Delete &ldquo;{title}&rdquo; for good?{table === "lessons" ? " Students' progress and any quiz on it go too." : ""}
          </span>
          <button type="button" disabled={pending} onClick={remove} className={`${secondaryButton} border-red-800 text-red-800`}>
            {pending ? "Deleting…" : "Yes, delete"}
          </button>
          <button type="button" disabled={pending} onClick={() => setConfirming(false)} className={secondaryButton}>
            Keep it
          </button>
        </div>
      )}
      <details>
        <summary className="cursor-pointer text-sm text-brand underline-offset-4 hover:underline">Edit</summary>
        {children}
      </details>
      {moveError && (
        <p role="alert" className="text-sm text-red-800">
          {moveError}
        </p>
      )}
    </li>
  );
}

/** Every module, each opening its editor: details, the path in order, quizzes. */
export function ModuleList({ modules, counts }: { modules: Module[]; counts: Map<string, number> }) {
  return (
    <ul className="flex flex-col gap-2">
      {modules.map((m) => (
        <li key={m.id}>
          <Link href={`/teach/modules/${m.id}`} className={`${card} flex items-center justify-between gap-3 py-4 hover:ring-2 hover:ring-accent`}>
            <span>
              <span className="text-xs font-medium uppercase tracking-wider text-accent">
                {m.program} · Module {m.number}
              </span>
              <span className="block font-medium text-brand">{m.title}</span>
            </span>
            <span className="text-sm text-ink/60">{counts.get(m.id) ?? 0} items · Edit</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** The elective track an item belongs to (300HR only). Type a new name to start a new track. */
export function TrackField({ value, tracks, id }: { value: string; tracks: string[]; id: string }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-sm font-medium text-brand">Elective track (optional)</span>
      <input name="track" list={`${id}-list`} defaultValue={value} maxLength={60} placeholder="e.g. Kundalini" className={field} />
      <datalist id={`${id}-list`}>
        {tracks.map((t) => (
          <option key={t} value={t} />
        ))}
      </datalist>
      <span className="text-sm text-ink/70">Leave empty for everyone. Pick a track, or type a new name to add one.</span>
    </label>
  );
}
