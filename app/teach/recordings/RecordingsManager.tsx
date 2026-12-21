"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { addRecording, deleteRecording, moveRecording, updateRecording } from "./actions";
import { card, field, mainButton, secondaryButton } from "@/components/ui";
import { hoursLabel, lengthLabel, type Recording } from "@/lib/recordings";

type Category = { id: string; name: string };
type ModuleOption = { id: string; number: number; title: string };
/** Where new recordings go: a training, and on a module page, that module. */
type Place = { program: "200HR" | "300HR"; modules: ModuleOption[]; fixedModuleId?: string };
type Message = { ok: boolean; text: string } | null;

const formValues = (form: HTMLFormElement) => {
  const d = Object.fromEntries(new FormData(form)) as Record<string, unknown>;
  d.published = new FormData(form).get("published") === "on";
  return d;
};

/** A module's recorded lectures: add, edit, reorder and remove. */
export function RecordingsManager({ place, recordings, categories }: { place: Place; recordings: Recording[]; categories: Category[] }) {
  const router = useRouter();
  const [adding, setAdding] = useState(recordings.length === 0);
  const [message, setMessage] = useState<Message>(null);
  const [pending, start] = useTransition();
  const [formKey, setFormKey] = useState(0);

  function onAdd(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values = formValues(e.currentTarget);
    start(async () => {
      const r = await addRecording(values);
      setMessage(r.ok ? { ok: true, text: "Recording added." } : { ok: false, text: r.error });
      if (r.ok) {
        setFormKey((k) => k + 1);
        router.refresh();
      }
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {recordings.length > 0 && (
        <ul className={`${card} divide-y divide-sand-light py-1`}>
          {recordings.map((r, i) => (
            <RecordingRow key={r.id} r={r} first={i === 0} last={i === recordings.length - 1} categories={categories} place={place} />
          ))}
        </ul>
      )}
      {adding ? (
        <form key={formKey} onSubmit={onAdd} className={`${card} flex flex-col gap-3`}>
          <h3 className="font-medium text-brand">Add a recording</h3>
          <RecordingFields categories={categories} place={place} />
          {message && (
            <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-teal" : "text-red-800"}>
              {message.text}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={pending} className={mainButton}>
              {pending ? "Adding…" : "Add recording"}
            </button>
            {recordings.length > 0 && (
              <button type="button" onClick={() => setAdding(false)} className={secondaryButton}>
                Done
              </button>
            )}
          </div>
        </form>
      ) : (
        <button type="button" onClick={() => setAdding(true)} className={`${secondaryButton} self-start`}>
          Add a recording
        </button>
      )}
    </div>
  );
}

function RecordingFields({ r, categories, place }: { r?: Recording; categories: Category[]; place: Place }) {
  return (
    <>
      <input type="hidden" name="program" value={place.program} />
      {place.fixedModuleId ? (
        <input type="hidden" name="moduleId" value={r ? (r.moduleId ?? "") : place.fixedModuleId} />
      ) : (
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-brand">Module (optional)</span>
          <select name="moduleId" defaultValue={r?.moduleId ?? ""} className={field}>
            <option value="">None: the whole training, open now</option>
            {place.modules.map((m) => (
              <option key={m.id} value={m.id}>
                Module {m.number}: {m.title}
              </option>
            ))}
          </select>
          <span className="text-xs text-ink/60">In a module, it opens when the module does.</span>
        </label>
      )}
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium text-brand">Title</span>
        <input name="title" required maxLength={200} defaultValue={r?.title} placeholder="Saturday lecture: the yamas" className={field} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium text-brand">YouTube link</span>
        <input name="url" type="url" required defaultValue={r?.url} placeholder="https://youtu.be/…" className={field} />
        <span className="text-xs text-ink/60">Upload it to YouTube as Unlisted, then paste its link here.</span>
      </label>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-brand">Length (minutes)</span>
          <input name="minutes" type="number" min={1} max={600} required defaultValue={r?.minutes} className={field} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-brand">Hours category</span>
          <select name="categoryId" defaultValue={r?.categoryId ?? ""} className={field}>
            <option value="">None</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-brand">Recorded on (optional)</span>
          <input name="recordedOn" type="date" defaultValue={r?.recordedOn ?? ""} className={field} />
        </label>
      </div>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium text-brand">Description (optional)</span>
        <textarea name="description" rows={3} maxLength={4000} defaultValue={r?.description} className={`${field} py-3`} />
      </label>
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" name="published" defaultChecked={r?.published ?? true} className="h-5 w-5 accent-brand" />
        <span>Students can see it</span>
      </label>
    </>
  );
}

function RecordingRow({ r, first, last, categories, place }: { r: Recording; first: boolean; last: boolean; categories: Category[]; place: Place }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<Message>(null);
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: true } | { ok: false; error: string }>, done?: string) =>
    start(async () => {
      const res = await fn();
      setMessage(res.ok ? (done ? { ok: true, text: done } : null) : { ok: false, text: res.error });
      if (res.ok) router.refresh();
    });

  return (
    <li className="flex flex-col gap-2 px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="min-w-0 text-left">
          <span className="block font-medium text-brand">{r.title}</span>
          <span className="text-sm text-ink/60">
            {!place.fixedModuleId && (r.moduleId ? `Module ${place.modules.find((m) => m.id === r.moduleId)?.number ?? "?"} · ` : "Whole training · ")}
            {lengthLabel(r.minutes)} · counts as {hoursLabel(r.minutes)}
            {r.published ? "" : " · hidden from students"}
          </span>
        </button>
        <span className="flex gap-2">
          <button type="button" disabled={first || pending} onClick={() => run(() => moveRecording(r.id, "up"))} aria-label={`Move ${r.title} up`} className={secondaryButton}>
            ↑
          </button>
          <button type="button" disabled={last || pending} onClick={() => run(() => moveRecording(r.id, "down"))} aria-label={`Move ${r.title} down`} className={secondaryButton}>
            ↓
          </button>
        </span>
      </div>
      {open && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const values = formValues(e.currentTarget);
            run(() => updateRecording(r.id, values), "Saved.");
          }}
          className="flex flex-col gap-3"
        >
          <RecordingFields r={r} categories={categories} place={place} />
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={pending} className={mainButton}>
              {pending ? "Saving…" : "Save"}
            </button>
            {confirming ? (
              <>
                <button type="button" disabled={pending} onClick={() => run(() => deleteRecording(r.id))} className={secondaryButton}>
                  Yes, remove it
                </button>
                <button type="button" onClick={() => setConfirming(false)} className={secondaryButton}>
                  Keep it
                </button>
              </>
            ) : (
              <button type="button" onClick={() => setConfirming(true)} className={secondaryButton}>
                Remove
              </button>
            )}
          </div>
          {confirming && <p className="text-sm text-ink/70">Hours trainees already logged from it stay on their record.</p>}
        </form>
      )}
      {message && (
        <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-sm text-teal" : "text-sm text-red-800"}>
          {message.text}
        </p>
      )}
    </li>
  );
}
