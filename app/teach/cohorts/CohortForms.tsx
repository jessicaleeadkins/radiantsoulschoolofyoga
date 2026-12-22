"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { createCohort, deleteCohort, updateCohort } from "@/app/teach/curriculum/actions";
import { card, field, mainButton, secondaryButton } from "@/components/ui";

type Cohort = { id: string; program: string; name: string; starts_on: string | null; ends_on: string | null };

function formatDate(iso: string | null) {
  if (!iso) return null;
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
}

export function CohortRow({ cohort, students }: { cohort: Cohort; students: number }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function onSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    start(async () => {
      const r = await updateCohort(cohort.id, data);
      if (r.ok) {
        setEditing(false);
        setMessage(null);
        router.refresh();
      } else setMessage(r.error);
    });
  }
  function remove() {
    start(async () => {
      const r = await deleteCohort(cohort.id);
      if (r.ok) router.refresh();
      else {
        setConfirming(false);
        setMessage(r.error);
      }
    });
  }

  const dates = [formatDate(cohort.starts_on), formatDate(cohort.ends_on)].filter(Boolean).join(" – ");

  return (
    <li className={`${card} flex flex-col gap-3 py-4`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <span>
          <span className="block font-medium text-brand">{cohort.name}</span>
          <span className="text-sm text-ink/60">
            {dates || "No dates yet"} · {students === 1 ? "1 student" : `${students} students`}
          </span>
        </span>
        <span className="flex flex-wrap gap-2">
          <Link href={`/teach/content?program=${cohort.program}&cohort=${cohort.id}`} className={secondaryButton}>
            Module dates
          </Link>
          {!editing && (
            <button type="button" onClick={() => setEditing(true)} className={secondaryButton}>
              Edit
            </button>
          )}
        </span>
      </div>
      {editing && (
        <form onSubmit={onSave} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-sm font-medium text-brand">Name</span>
            <input name="name" required maxLength={120} defaultValue={cohort.name} className={field} />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="text-sm font-medium text-brand">Starts</span>
              <input name="startsOn" type="date" defaultValue={cohort.starts_on ?? ""} className={field} />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-sm font-medium text-brand">Ends</span>
              <input name="endsOn" type="date" defaultValue={cohort.ends_on ?? ""} className={field} />
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={pending} className={secondaryButton}>
              {pending ? "Saving…" : "Save"}
            </button>
            <button type="button" onClick={() => setEditing(false)} className={secondaryButton}>
              Cancel
            </button>
            {students === 0 && !confirming && (
              <button type="button" onClick={() => setConfirming(true)} className={secondaryButton}>
                Delete cohort
              </button>
            )}
          </div>
        </form>
      )}
      {confirming && (
        <div role="group" aria-label={`Delete ${cohort.name}?`} className="flex flex-wrap items-center gap-2 rounded-xl bg-sand-light p-3">
          <span className="flex-1 text-sm">Delete &ldquo;{cohort.name}&rdquo; and its module dates?</span>
          <button type="button" onClick={remove} disabled={pending} className={`${secondaryButton} border-red-800 text-red-800`}>
            Yes, delete
          </button>
          <button type="button" onClick={() => setConfirming(false)} className={secondaryButton}>
            Keep it
          </button>
        </div>
      )}
      {message && (
        <p role="alert" className="text-sm text-red-800">
          {message}
        </p>
      )}
    </li>
  );
}

export function NewCohortForm({
  program: initialProgram,
  cohorts,
  trainings,
}: {
  program: string;
  cohorts: { id: string; program: string; name: string }[];
  trainings: { code: string; name: string }[];
}) {
  const router = useRouter();
  const [program, setProgram] = useState(initialProgram);
  const [copyFrom, setCopyFrom] = useState(cohorts.find((c) => c.program === initialProgram)?.id ?? "");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [pending, start] = useTransition();
  const sameProgram = cohorts.filter((c) => c.program === program);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setMessage(null);
    start(async () => {
      const r = await createCohort({ ...data, program, copyFrom });
      if (r.ok) {
        setMessage({ ok: true, text: "Cohort created. Set or check its module dates in Curriculum." });
        setFormKey((k) => k + 1);
        router.refresh();
      } else setMessage({ ok: false, text: r.error });
    });
  }

  return (
    <form key={formKey} onSubmit={onSubmit} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium text-brand">Program</span>
        <select
          value={program}
          onChange={(e) => {
            setProgram(e.target.value);
            setCopyFrom(cohorts.find((c) => c.program === e.target.value)?.id ?? "");
          }}
          className={field}
        >
          {trainings.map((t) => (
            <option key={t.code} value={t.code}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium text-brand">Name</span>
        <input name="name" required maxLength={120} placeholder="e.g. Radiance 200 Hour Fall 2027" className={field} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium text-brand">Start date</span>
        <input name="startsOn" type="date" className={`${field} sm:max-w-xs`} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium text-brand">Module dates</span>
        <select value={copyFrom} onChange={(e) => setCopyFrom(e.target.value)} className={field}>
          <option value="">Start with no dates</option>
          {sameProgram.map((c) => (
            <option key={c.id} value={c.id}>
              Copy {c.name}&rsquo;s schedule, moved to this start date
            </option>
          ))}
        </select>
      </label>
      {message && (
        <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-teal" : "text-red-800"}>
          {message.text}
        </p>
      )}
      <button type="submit" disabled={pending} className={`${mainButton} self-start`}>
        {pending ? "Creating…" : "Create cohort"}
      </button>
    </form>
  );
}
