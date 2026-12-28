"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition, type FormEvent } from "react";
import { createLab, deleteLab, saveAttendance, updateLab } from "@/app/teach/labs/actions";
import { field, mainButton, muted, secondaryButton } from "@/components/ui";

export type TrainingOption = { code: string; name: string };
export type CohortOption = { id: string; name: string; program: string };
export type LabValues = {
  title: string;
  heldOn: string;
  minutes: number;
  trainings: string[];
  cohortId: string | null;
  guests: number;
  note: string | null;
};

function read(form: HTMLFormElement): Record<string, unknown> {
  const data = new FormData(form);
  return { ...Object.fromEntries(data), trainings: data.getAll("trainings").map(String) };
}

/** Make a lab, or change one. */
export function LabForm({
  id,
  initial,
  trainings,
  cohorts,
}: {
  id?: string;
  initial: LabValues;
  trainings: TrainingOption[];
  cohorts: CohortOption[];
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();
  const [chosen, setChosen] = useState<string[]>(initial.trainings);
  const groups = cohorts.filter((c) => chosen.includes(c.program));

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const input = read(e.currentTarget);
    setSaved(false);
    start(async () => {
      if (id) {
        const r = await updateLab(id, input);
        if (r.ok) {
          setError(null);
          setSaved(true);
          router.refresh();
        } else setError(r.error);
      } else {
        const r = await createLab(input);
        if (r.ok) router.push(`/teach/labs/${r.id}`);
        else setError(r.error);
      }
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="font-medium text-brand">Name</span>
          <input name="title" required maxLength={120} defaultValue={initial.title} className={field} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium text-brand">Date</span>
          <input name="heldOn" type="date" required defaultValue={initial.heldOn} className={field} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium text-brand">Length, in minutes</span>
          <input name="minutes" type="number" inputMode="numeric" min={1} max={600} required defaultValue={initial.minutes} className={field} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium text-brand">Community guests (optional)</span>
          <input name="guests" type="number" inputMode="numeric" min={0} max={500} defaultValue={initial.guests || ""} className={field} />
          <span className={muted}>A headcount only. Guests don&rsquo;t get hours.</span>
        </label>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 font-medium text-brand">Counts toward hours for</legend>
        {trainings.map((t) => (
          <label key={t.code} className="flex items-center gap-3">
            <input
              type="checkbox"
              name="trainings"
              value={t.code}
              checked={chosen.includes(t.code)}
              onChange={(e) => setChosen((c) => (e.target.checked ? [...c, t.code] : c.filter((x) => x !== t.code)))}
              className="h-5 w-5 accent-brand"
            />
            {t.name}
          </label>
        ))}
        <span className={muted}>Students marked present get the full length in Techniques, Training &amp; Practice.</span>
      </fieldset>
      {groups.length > 0 && (
        <label className="flex flex-col gap-1">
          <span className="font-medium text-brand">Group (optional)</span>
          <select name="cohortId" defaultValue={initial.cohortId ?? ""} className={field}>
            <option value="">Everyone in the training</option>
            {groups.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <span className={muted}>Shows only that group on the attendance list.</span>
        </label>
      )}
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">Note (optional)</span>
        <textarea name="note" rows={2} maxLength={500} defaultValue={initial.note ?? ""} className={`${field} py-3`} placeholder="Focus: standing balances" />
      </label>
      {error && (
        <p role="alert" className="text-red-800">
          {error}
        </p>
      )}
      {saved && (
        <p role="status" className="text-teal">
          Saved.
        </p>
      )}
      <button type="submit" disabled={pending} className={`${mainButton} self-start`}>
        {pending ? "Saving…" : id ? "Save changes" : "Create and take attendance"}
      </button>
    </form>
  );
}

export type RosterPerson = { id: string; name: string; group: string | null };

/** Tick who came, then save. */
export function Roster({ labId, people, present }: { labId: string; people: RosterPerson[]; present: string[] }) {
  const router = useRouter();
  const [ticked, setTicked] = useState<Set<string>>(new Set(present));
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [filter, setFilter] = useState("");
  const [pending, start] = useTransition();
  const shown = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return q ? people.filter((p) => p.name.toLowerCase().includes(q)) : people;
  }, [filter, people]);
  const changed = ticked.size !== present.length || present.some((p) => !ticked.has(p));

  function toggle(id: string, on: boolean) {
    setMessage(null);
    setTicked((t) => {
      const next = new Set(t);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function save() {
    start(async () => {
      const r = await saveAttendance(labId, [...ticked]);
      if (r.ok) {
        setMessage({ ok: true, text: `Saved. ${r.count} ${r.count === 1 ? "student" : "students"} present; their hours are updated.` });
        router.refresh();
      } else setMessage({ ok: false, text: r.error });
    });
  }

  if (people.length === 0) return <p className={muted}>No students are in this lab&rsquo;s training yet.</p>;

  return (
    <div className="flex flex-col gap-3">
      {people.length > 8 && (
        <input type="search" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Find a student" aria-label="Find a student" className={field} />
      )}
      <ul className="flex flex-col divide-y divide-sand-light rounded-2xl bg-white ring-1 ring-sand-light">
        {shown.map((p) => (
          <li key={p.id}>
            <label className="flex min-h-14 items-center gap-3 px-4 py-2">
              <input type="checkbox" checked={ticked.has(p.id)} onChange={(e) => toggle(p.id, e.target.checked)} className="h-6 w-6 accent-brand" />
              <span className="flex-1">
                <span className="block font-medium">{p.name}</span>
                {p.group && <span className={muted}>{p.group}</span>}
              </span>
              {ticked.has(p.id) && <span className="text-sm font-medium text-teal">Present</span>}
            </label>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={save} disabled={pending || !changed} className={mainButton}>
          {pending ? "Saving…" : `Save attendance (${ticked.size} present)`}
        </button>
        <button
          type="button"
          onClick={() => setTicked(new Set(people.map((p) => p.id)))}
          disabled={pending}
          className="text-sm font-medium text-brand underline underline-offset-4"
        >
          Mark everyone present
        </button>
      </div>
      {message && (
        <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-teal" : "text-red-800"}>
          {message.text}
        </p>
      )}
    </div>
  );
}

/** Delete a lab, after a second tap. */
export function DeleteLab({ id }: { id: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (!confirming) {
    return (
      <button type="button" onClick={() => setConfirming(true)} className="self-start text-sm font-medium text-red-800 underline underline-offset-4">
        Delete this lab
      </button>
    );
  }
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-red-50 p-4">
      <p>Delete this lab? Students lose the hours it gave them.</p>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await deleteLab(id);
              if (r.ok) router.push("/teach/labs");
              else setError(r.error);
            })
          }
          className={mainButton}
        >
          {pending ? "Deleting…" : "Delete"}
        </button>
        <button type="button" onClick={() => setConfirming(false)} className={secondaryButton}>
          Keep it
        </button>
      </div>
      {error && (
        <p role="alert" className="text-red-800">
          {error}
        </p>
      )}
    </div>
  );
}
