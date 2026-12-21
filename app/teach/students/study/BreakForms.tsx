"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { addBreak, removeBreak } from "./actions";
import { field, secondaryButton } from "@/components/ui";

type Message = { ok: boolean; text: string } | null;

export function AddBreakForm({ trainings }: { trainings: { code: string; shortName: string }[] }) {
  const router = useRouter();
  const [message, setMessage] = useState<Message>(null);
  const [pending, start] = useTransition();
  const [key, setKey] = useState(0);
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    start(async () => {
      const r = await addBreak({ program: d.program, startsOn: d.startsOn, endsOn: d.endsOn, label: d.label });
      setMessage(r.ok ? { ok: true, text: "Break added. Study streaks hold through it." } : { ok: false, text: r.error });
      if (r.ok) {
        setKey((k) => k + 1);
        router.refresh();
      }
    });
  }
  return (
    <form key={key} onSubmit={onSubmit} className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-brand">Training</span>
          <select name="program" defaultValue="" className={field}>
            <option value="">Every training</option>
            {trainings.map((t) => (
              <option key={t.code} value={t.code}>
                {t.shortName}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-brand">Name (optional)</span>
          <input name="label" maxLength={120} placeholder="Winter break" className={field} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-brand">First day</span>
          <input name="startsOn" type="date" required className={field} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-brand">Last day</span>
          <input name="endsOn" type="date" required className={field} />
        </label>
      </div>
      {message && (
        <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-teal" : "text-red-800"}>
          {message.text}
        </p>
      )}
      <button type="submit" disabled={pending} className={`${secondaryButton} self-start`}>
        {pending ? "Adding…" : "Add break"}
      </button>
    </form>
  );
}

export function RemoveBreakButton({ id, label }: { id: string; label: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await removeBreak(id);
            if (r.ok) router.refresh();
            else setError(r.error);
          })
        }
        aria-label={`Remove ${label}`}
        className="text-sm font-medium text-brand underline underline-offset-4"
      >
        {pending ? "Removing…" : "Remove"}
      </button>
      {error && (
        <span role="alert" className="text-sm text-red-800">
          {error}
        </span>
      )}
    </span>
  );
}
