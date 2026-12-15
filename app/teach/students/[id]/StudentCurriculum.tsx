"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { setStudentCohort, setStudentModuleDate, setTrackChoice } from "@/app/teach/curriculum/actions";
import { opensLabel } from "@/lib/training";
import { card, field } from "@/components/ui";

type Result = { ok: true } | { ok: false; error: string };

function useSave() {
  const router = useRouter();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  function save(action: () => Promise<Result>) {
    setMessage(null);
    start(async () => {
      const r = await action();
      setMessage(r.ok ? { ok: true, text: "Saved" } : { ok: false, text: r.error });
      if (r.ok) router.refresh();
    });
  }
  return { message, pending, save };
}

function Note({ message, pending }: { message: { ok: boolean; text: string } | null; pending: boolean }) {
  if (pending) return <span className="text-xs text-ink/60">Saving…</span>;
  if (!message) return null;
  return (
    <span role={message.ok ? "status" : "alert"} className={`text-xs ${message.ok ? "text-teal" : "text-red-800"}`}>
      {message.text}
    </span>
  );
}

export function CohortSelect({ userId, current, cohorts }: { userId: string; current: string | null; cohorts: { id: string; name: string }[] }) {
  const id = useId();
  const { message, pending, save } = useSave();
  return (
    <label htmlFor={id} className="flex flex-col gap-1">
      <span className="text-sm font-medium text-brand">Cohort</span>
      <select
        id={id}
        defaultValue={current ?? ""}
        disabled={pending}
        onChange={(e) => e.target.value && save(() => setStudentCohort(userId, e.target.value))}
        className={field}
      >
        {!current && <option value="">Pick a cohort</option>}
        {cohorts.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
      <Note message={message} pending={pending} />
    </label>
  );
}

export function ModuleSetting({
  userId,
  today,
  mod,
  cohortDate,
  own,
  tracks,
  chosenTrack,
  isGraduate,
}: {
  userId: string;
  today: string;
  mod: { id: string; number: number; title: string };
  cohortDate: string | null;
  own: { opensOn: string | null } | null;
  tracks: string[];
  chosenTrack: string;
  isGraduate: boolean;
}) {
  const modeId = useId();
  const trackId = useId();
  const initialMode = own ? (own.opensOn ? "date" : "closed") : "cohort";
  const [mode, setMode] = useState<"cohort" | "date" | "closed">(initialMode);
  const [date, setDate] = useState(own?.opensOn ?? today);
  const dates = useSave();
  const track = useSave();

  const cohortLabel = cohortDate ? (cohortDate <= today ? "open" : opensLabel(cohortDate).toLowerCase()) : "not scheduled";

  function choose(next: "cohort" | "date" | "closed") {
    setMode(next);
    dates.save(() => setStudentModuleDate(userId, mod.id, next, next === "date" ? date : ""));
  }

  return (
    <li className={`${card} flex flex-col gap-3 py-4`}>
      <div>
        <span className="block text-xs font-medium uppercase tracking-wider text-accent">Module {mod.number}</span>
        <span className="block font-medium text-brand">{mod.title}</span>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <label htmlFor={modeId} className="flex flex-col gap-1">
          <span className="text-xs text-ink/60">When it opens for them</span>
          <select id={modeId} value={mode} disabled={dates.pending} onChange={(e) => choose(e.target.value as typeof mode)} className={field}>
            <option value="cohort">{isGraduate ? "Open (graduate)" : `Follow their cohort (${cohortLabel})`}</option>
            <option value="date">Open on a date just for them</option>
            <option value="closed">Closed for them</option>
          </select>
        </label>
        {mode === "date" && (
          <label className="flex flex-col gap-1">
            <span className="text-xs text-ink/60">Opens</span>
            <input
              type="date"
              value={date}
              disabled={dates.pending}
              onChange={(e) => {
                setDate(e.target.value);
                if (e.target.value) dates.save(() => setStudentModuleDate(userId, mod.id, "date", e.target.value));
              }}
              className={field}
            />
          </label>
        )}
        <Note message={dates.message} pending={dates.pending} />
      </div>
      {tracks.length > 0 && (
        <div className="flex flex-wrap items-end gap-3">
          <label htmlFor={trackId} className="flex flex-col gap-1">
            <span className="text-xs text-ink/60">Elective track</span>
            <select
              id={trackId}
              defaultValue={chosenTrack}
              disabled={track.pending}
              onChange={(e) => track.save(() => setTrackChoice(userId, mod.id, e.target.value))}
              className={field}
            >
              <option value="">Not chosen yet (sees every track)</option>
              {tracks.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <Note message={track.message} pending={track.pending} />
        </div>
      )}
    </li>
  );
}
