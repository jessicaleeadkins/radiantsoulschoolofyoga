"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition, type FormEvent } from "react";
import { addModule, deleteModule, setCohortModuleDate } from "@/app/teach/curriculum/actions";
import { opensLabel } from "@/lib/training";
import { card, field, secondaryButton } from "@/components/ui";

type Mod = { id: string; number: number; title: string; count: number; opensOn: string | null };

export function CohortPicker({ program, current, cohorts }: { program: string; current: string; cohorts: { id: string; name: string }[] }) {
  const router = useRouter();
  const id = useId();
  return (
    <label htmlFor={id} className="flex flex-col gap-1">
      <span className="text-sm font-medium text-brand">Showing dates for</span>
      <select
        id={id}
        value={current}
        onChange={(e) => router.push(`/teach/content?program=${program}&cohort=${e.target.value}`)}
        className={field}
      >
        {cohorts.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Every module of the program: open it to edit, and set its date for the chosen cohort right here. */
export function CurriculumList({ modules, cohort, today }: { modules: Mod[]; cohort: { id: string; name: string } | null; today: string }) {
  if (modules.length === 0) return <p className={card}>No modules yet. Add the first one below.</p>;
  return (
    <ul className="flex flex-col gap-2">
      {modules.map((m) => (
        <ModuleRow key={m.id} mod={m} cohort={cohort} today={today} />
      ))}
    </ul>
  );
}

function ModuleRow({ mod, cohort, today }: { mod: Mod; cohort: { id: string; name: string } | null; today: string }) {
  const router = useRouter();
  const id = useId();
  const [date, setDate] = useState(mod.opensOn ?? "");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();

  function saveDate(value: string) {
    if (!cohort) return;
    setDate(value);
    setMessage(null);
    start(async () => {
      const r = await setCohortModuleDate(cohort.id, mod.id, value);
      setMessage(r.ok ? { ok: true, text: "Saved" } : { ok: false, text: r.error });
      if (r.ok) router.refresh();
    });
  }
  function remove() {
    start(async () => {
      const r = await deleteModule(mod.id);
      if (!r.ok) {
        setConfirming(false);
        setMessage({ ok: false, text: r.error });
      } else router.refresh();
    });
  }

  const status = !date ? "Closed" : date <= today ? "Open" : opensLabel(date);

  return (
    <li className={`${card} flex flex-col gap-3 py-4`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <Link href={`/teach/modules/${mod.id}`} className="group flex-1">
          <span className="block text-xs font-medium uppercase tracking-wider text-accent">Module {mod.number}</span>
          <span className="block font-medium text-brand group-hover:underline">{mod.title}</span>
          <span className="text-sm text-ink/60">
            {mod.count === 1 ? "1 step" : `${mod.count} steps`} · Edit
          </span>
        </Link>
        {cohort && (
          <div className="flex flex-col gap-1 sm:items-end">
            <label htmlFor={id} className="text-xs text-ink/60">
              Opens for {cohort.name}
            </label>
            <div className="flex items-center gap-2">
              <input
                id={id}
                type="date"
                value={date}
                disabled={pending}
                onChange={(e) => saveDate(e.target.value)}
                className={`${field} min-h-11 w-44`}
              />
              {date && (
                <button
                  type="button"
                  onClick={() => saveDate("")}
                  disabled={pending}
                  aria-label={`Clear the date for Module ${mod.number}`}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-ink/60 hover:bg-sand-light"
                >
                  ×
                </button>
              )}
            </div>
            <span className={`text-xs ${status === "Open" ? "text-teal" : "text-ink/60"}`}>
              {pending ? "Saving…" : message?.ok ? `${status} · Saved` : status}
            </span>
          </div>
        )}
      </div>
      {message && !message.ok && (
        <p role="alert" className="text-sm text-red-800">
          {message.text}
        </p>
      )}
      {mod.count === 0 &&
        (confirming ? (
          <div role="group" aria-label={`Remove Module ${mod.number}?`} className="flex flex-wrap items-center gap-2 rounded-xl bg-sand-light p-3">
            <span className="flex-1 text-sm">Remove Module {mod.number}, &ldquo;{mod.title}&rdquo;, for every cohort?</span>
            <button type="button" onClick={remove} disabled={pending} className={`${secondaryButton} border-red-800 text-red-800`}>
              Yes, remove
            </button>
            <button type="button" onClick={() => setConfirming(false)} className={secondaryButton}>
              Keep it
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirming(true)} className="self-start text-sm text-brand underline underline-offset-4">
            Remove this empty module
          </button>
        ))}
    </li>
  );
}

export function AddModuleForm({ program }: { program: string }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();
  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    start(async () => {
      const r = await addModule(program, title);
      if (r.ok) {
        setTitle("");
        router.refresh();
      } else setMessage(r.error);
    });
  }
  return (
    <form onSubmit={onSubmit} className={`${card} flex flex-col gap-2`}>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium text-brand">Add a module</span>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Module title" maxLength={120} className={field} />
      </label>
      {message && (
        <p role="alert" className="text-sm text-red-800">
          {message}
        </p>
      )}
      <button type="submit" disabled={pending || !title.trim()} className={`${secondaryButton} self-start`}>
        {pending ? "Adding…" : "Add module"}
      </button>
    </form>
  );
}
