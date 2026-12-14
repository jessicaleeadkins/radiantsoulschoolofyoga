"use client";

import { useEffect, useState } from "react";
import { LOG_KINDS } from "@/lib/practice";
import type { SaveResult } from "@/lib/practice";

type Props = { today: string; action: (input: unknown) => Promise<SaveResult> };

export default function LogPracticeForm({ today, action }: Props) {
  const [requestId, setRequestId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  // One id per form, made when it mounts: a double tap or retry sends the same id, so the server saves once.
  useEffect(() => setRequestId(crypto.randomUUID()), []);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || !requestId) return;
    const data = new FormData(event.currentTarget);
    setSubmitting(true);
    setError(null);
    try {
      const result = await action({
        kind: data.get("kind"),
        minutes: data.get("minutes"),
        loggedOn: data.get("loggedOn"),
        note: data.get("note"),
        requestId,
      });
      if (result.ok) setSaved(true);
      else setError(result.error);
    } catch {
      setError("We couldn't save that. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (saved) {
    return (
      <div className="flex flex-col gap-4">
        <p role="status" className="rounded-xl bg-brand-light p-4 text-lg">
          Logged. A teacher will confirm it soon.
        </p>
        <button
          type="button"
          className="btn-primary"
          onClick={() => {
            setSaved(false);
            setRequestId(crypto.randomUUID());
          }}
        >
          Log another
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-lg font-medium">What did you do?</legend>
        <div className="grid grid-cols-2 gap-2">
          {LOG_KINDS.map((k, i) => (
            <label key={k.value} className="flex min-h-[48px] items-center gap-2 rounded-xl border border-stone-300 px-3 has-[:checked]:border-brand has-[:checked]:bg-brand-light">
              <input type="radio" name="kind" value={k.value} defaultChecked={i === 0} className="h-5 w-5 accent-brand" />
              {k.label}
            </label>
          ))}
        </div>
      </fieldset>

      <label className="flex flex-col gap-2">
        <span className="text-lg font-medium">Minutes</span>
        <input name="minutes" type="number" inputMode="numeric" min={1} max={600} step={1} required className="field" />
      </label>

      <label className="flex flex-col gap-2">
        <span className="text-lg font-medium">Date</span>
        <input name="loggedOn" type="date" defaultValue={today} max={today} required className="field" />
      </label>

      <label className="flex flex-col gap-2">
        <span className="text-lg font-medium">Note (optional)</span>
        <textarea name="note" rows={3} maxLength={1000} className="field" />
      </label>

      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}

      <button type="submit" className="btn-primary" disabled={submitting || !requestId}>
        {submitting ? "Saving…" : "Log practice"}
      </button>
    </form>
  );
}
