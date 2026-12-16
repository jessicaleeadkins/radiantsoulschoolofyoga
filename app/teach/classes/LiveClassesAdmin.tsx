"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { addLiveClass, addRecording, deleteLiveClass, updateLiveClass } from "@/app/teach/community/actions";
import { ACCESS_LABEL } from "@/lib/community";
import { describeRecurrence, WEEKDAY_NAMES, type Recurrence } from "@/lib/recurrence";
import { card, field, mainButton, secondaryButton } from "@/components/ui";

export type AdminClass = {
  id: string;
  title: string;
  description: string | null;
  when: string;
  startsLocal: string;
  durationMinutes: number;
  access: string;
  joinUrl: string | null;
  past: boolean;
  hasRecording: boolean;
  seriesLabel: string | null;
  kind?: string;
  priceDollars?: string;
  inPerson?: boolean;
  location?: string | null;
};

const ORDINAL = ["", "1st", "2nd", "3rd", "4th", "5th"];

/** Form fields → plain object; checkboxes named "weekdays" come through as a list. */
function formData(form: HTMLFormElement): Record<string, unknown> {
  const fd = new FormData(form);
  return { ...Object.fromEntries(fd), weekdays: fd.getAll("weekdays").map(String) };
}

function Message({ m }: { m: { ok: boolean; text: string } | null }) {
  if (!m) return null;
  return (
    <p role={m.ok ? "status" : "alert"} className={m.ok ? "text-teal" : "text-red-800"}>
      {m.text}
    </p>
  );
}

function ClassFields({ c, children }: { c?: AdminClass; children?: ReactNode }) {
  return (
    <>
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">Class title</span>
        <input name="title" required defaultValue={c?.title} className={field} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="font-medium text-brand">Day and time (Eastern)</span>
          <input name="startsAt" type="datetime-local" required defaultValue={c?.startsLocal} className={field} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium text-brand">Length in minutes</span>
          <input name="durationMinutes" type="number" min={5} max={300} defaultValue={c?.durationMinutes ?? 60} required className={field} />
        </label>
      </div>
      {children}
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">Class link (Zoom, YouTube Live…)</span>
        <input name="joinUrl" type="url" required inputMode="url" placeholder="https://…" defaultValue={c?.joinUrl ?? ""} className={field} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">Who can join</span>
        <select name="access" defaultValue={c?.access ?? "members"} className={field}>
          {Object.entries(ACCESS_LABEL).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="font-medium text-brand">Type</span>
          <select name="kind" defaultValue={c?.kind ?? "class"} className={field}>
            <option value="class">Class (included in membership)</option>
            <option value="workshop">Workshop or masterclass (bought separately)</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium text-brand">Price (optional)</span>
          <input name="priceDollars" inputMode="decimal" placeholder="Default price" defaultValue={c?.priceDollars ?? ""} className={field} />
          <span className="text-xs text-ink/60">Empty uses the price set in Payments.</span>
        </label>
      </div>
      <label className="flex items-center gap-3">
        <input type="checkbox" name="inPerson" defaultChecked={c?.inPerson ?? false} className="h-5 w-5 accent-brand" />
        <span>Also in person (people can buy a spot)</span>
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">Where, for in person (optional)</span>
        <input name="location" maxLength={300} defaultValue={c?.location ?? ""} placeholder="e.g. St. Albans Yoga Fitness" className={field} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">Description (optional)</span>
        <textarea name="description" rows={3} defaultValue={c?.description ?? ""} className={`${field} py-3`} />
      </label>
    </>
  );
}

/** Repeat: none, daily, weekly on chosen days, or monthly by date or weekday — every N — until a last day. */
function RepeatFields({ startsAt }: { startsAt: string }) {
  const [repeat, setRepeat] = useState<"none" | Recurrence["freq"]>("none");
  const [every, setEvery] = useState(1);
  const [weekdays, setWeekdays] = useState<number[]>([]);
  const [monthlyBy, setMonthlyBy] = useState<"date" | "weekday">("date");
  const [until, setUntil] = useState("");

  const startDate = startsAt ? new Date(`${startsAt.slice(0, 10)}T12:00:00Z`) : null;
  const unit = { none: "", daily: "day", weekly: "week", monthly: "month" }[repeat];
  const summary =
    repeat !== "none" && startsAt && until ? describeRecurrence(startsAt, { freq: repeat, interval: every, weekdays, monthlyBy, until }) : null;

  return (
    <fieldset className="flex flex-col gap-3 rounded-xl bg-cream p-4">
      <legend className="sr-only">Repeat</legend>
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">Repeat</span>
        <select name="repeat" value={repeat} onChange={(e) => setRepeat(e.target.value as typeof repeat)} className={field}>
          <option value="none">Does not repeat</option>
          <option value="daily">Daily</option>
          <option value="weekly">Weekly</option>
          <option value="monthly">Monthly</option>
        </select>
      </label>
      {repeat !== "none" && (
        <>
          <label className="flex items-center gap-3">
            <span>Every</span>
            <input
              name="every"
              type="number"
              min={1}
              max={52}
              value={every}
              onChange={(e) => setEvery(Math.max(1, Number(e.target.value) || 1))}
              className={`${field} w-24`}
            />
            <span>
              {unit}
              {every > 1 ? "s" : ""}
            </span>
          </label>
          {repeat === "weekly" && (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 text-sm font-medium text-brand">On these days</legend>
              <div className="flex flex-wrap gap-2">
                {WEEKDAY_NAMES.map((name, i) => (
                  <label
                    key={name}
                    className="inline-flex min-h-11 cursor-pointer items-center rounded-full border border-sand bg-white px-3 text-sm has-[:checked]:border-brand has-[:checked]:bg-brand has-[:checked]:text-white has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent"
                  >
                    <input
                      type="checkbox"
                      name="weekdays"
                      value={i}
                      checked={weekdays.includes(i)}
                      onChange={(e) => setWeekdays((w) => (e.target.checked ? [...w, i] : w.filter((d) => d !== i)))}
                      className="sr-only"
                    />
                    {name.slice(0, 3)}
                  </label>
                ))}
              </div>
              <span className="text-xs text-ink/60">None picked repeats on the first class&rsquo;s day.</span>
            </fieldset>
          )}
          {repeat === "monthly" && startDate && (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 text-sm font-medium text-brand">Each month on</legend>
              <label className="flex items-center gap-3">
                <input type="radio" name="monthlyBy" value="date" checked={monthlyBy === "date"} onChange={() => setMonthlyBy("date")} className="h-5 w-5 accent-brand" />
                Day {startDate.getUTCDate()}
              </label>
              <label className="flex items-center gap-3">
                <input
                  type="radio"
                  name="monthlyBy"
                  value="weekday"
                  checked={monthlyBy === "weekday"}
                  onChange={() => setMonthlyBy("weekday")}
                  className="h-5 w-5 accent-brand"
                />
                The {ORDINAL[Math.ceil(startDate.getUTCDate() / 7)]} {WEEKDAY_NAMES[startDate.getUTCDay()]}
              </label>
            </fieldset>
          )}
          {repeat === "monthly" && !startDate && <p className="text-sm text-ink/60">Pick the first class&rsquo;s day to choose how it repeats.</p>}
          <label className="flex flex-col gap-1">
            <span className="font-medium text-brand">Last day it repeats</span>
            <input name="until" type="date" required min={startsAt.slice(0, 10) || undefined} value={until} onChange={(e) => setUntil(e.target.value)} className={field} />
          </label>
          {summary && <p className="text-sm text-teal">{summary}</p>}
        </>
      )}
    </fieldset>
  );
}

export function AddLiveClassForm() {
  const router = useRouter();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const [formKey, setFormKey] = useState(0);
  const [startsAt, setStartsAt] = useState("");

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = formData(event.currentTarget);
    startTransition(async () => {
      const r = await addLiveClass(data);
      if (r.ok) {
        setMessage({ ok: true, text: data.repeat && data.repeat !== "none" ? "Added the series to the schedule." : "Added to the schedule." });
        setFormKey((k) => k + 1);
        setStartsAt("");
        router.refresh();
      } else setMessage({ ok: false, text: r.error });
    });
  }

  return (
    <form
      key={formKey}
      onSubmit={onSubmit}
      onChange={(e) => {
        const t = e.target as unknown as HTMLInputElement;
        if (t.name === "startsAt") setStartsAt(t.value);
      }}
      className={`${card} flex flex-col gap-4`}
    >
      <ClassFields>
        <RepeatFields startsAt={startsAt} />
      </ClassFields>
      <Message m={message} />
      <button type="submit" disabled={pending} className={mainButton}>
        {pending ? "Adding…" : "Add live class"}
      </button>
    </form>
  );
}

function EditClass({ c }: { c: AdminClass }) {
  const router = useRouter();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const [scope, setScope] = useState<"one" | "later">("one");

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = formData(event.currentTarget);
    startTransition(async () => {
      const r = await updateLiveClass(c.id, data, scope);
      setMessage(r.ok ? { ok: true, text: "Saved." } : { ok: false, text: r.error });
      if (r.ok) router.refresh();
    });
  }

  function onDelete() {
    startTransition(async () => {
      const r = await deleteLiveClass(c.id, scope);
      if (r.ok) router.refresh();
      else setMessage({ ok: false, text: r.error });
    });
  }

  return (
    <details className="w-full">
      <summary className="cursor-pointer text-sm text-brand underline-offset-4 hover:underline">Edit</summary>
      <form onSubmit={onSubmit} className="mt-3 flex flex-col gap-4">
        {c.seriesLabel && (
          <fieldset className="flex flex-col gap-2 rounded-xl bg-cream p-4">
            <legend className="mb-1 text-sm font-medium text-brand">This class repeats: {c.seriesLabel}</legend>
            <label className="flex items-center gap-3">
              <input type="radio" checked={scope === "one"} onChange={() => setScope("one")} className="h-5 w-5 accent-brand" />
              Just this class
            </label>
            <label className="flex items-center gap-3">
              <input type="radio" checked={scope === "later"} onChange={() => setScope("later")} className="h-5 w-5 accent-brand" />
              This and all later classes
            </label>
          </fieldset>
        )}
        <ClassFields c={c} />
        <Message m={message} />
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={pending} className={secondaryButton}>
            {pending ? "Saving…" : "Save changes"}
          </button>
          <button type="button" disabled={pending} onClick={onDelete} className={`${secondaryButton} border-red-800 text-red-800`}>
            {c.seriesLabel && scope === "later" ? "Delete this and later classes" : "Delete this class"}
          </button>
        </div>
      </form>
    </details>
  );
}

function RecordingForm({ classId, title }: { classId: string; title: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const url = String(new FormData(event.currentTarget).get("url") ?? "");
    startTransition(async () => {
      const r = await addRecording(classId, url);
      if (r.ok) router.refresh();
      else setError(r.error);
    });
  }
  return (
    <form onSubmit={onSubmit} className="flex w-full flex-col gap-2 sm:flex-row sm:items-end">
      <label className="flex flex-1 flex-col gap-1">
        <span className="text-sm font-medium text-brand">Recording (YouTube link) for {title}</span>
        <input name="url" type="url" required inputMode="url" placeholder="https://youtu.be/…" className={field} />
      </label>
      <button type="submit" disabled={pending} className={secondaryButton}>
        {pending ? "Adding…" : "Add recording"}
      </button>
      {error && (
        <p role="alert" className="text-red-800">
          {error}
        </p>
      )}
    </form>
  );
}

export function LiveClassList({ classes }: { classes: AdminClass[] }) {
  if (classes.length === 0) return <p>Nothing here.</p>;
  return (
    <ul className="flex flex-col gap-2">
      {classes.map((c) => (
        <li key={c.id} className={`${card} flex flex-col gap-2`}>
          <span>
            <span className="font-medium text-brand">{c.title}</span>
            <span className="block text-sm text-ink/70">
              {c.when} · {c.access === "free" ? "Free community class" : "Members"}
              {c.seriesLabel && ` · ${c.seriesLabel}`}
              {c.hasRecording && " · Recording in the library"}
            </span>
          </span>
          {!c.past && <EditClass c={c} />}
          {c.past && !c.hasRecording && <RecordingForm classId={c.id} title={c.title} />}
        </li>
      ))}
    </ul>
  );
}
