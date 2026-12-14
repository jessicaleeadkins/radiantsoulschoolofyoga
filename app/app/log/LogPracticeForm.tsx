"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { logPractice } from "@/app/app/log/actions";
import { LOG_KINDS } from "@/lib/practice";
import { mainButton, secondaryButton } from "@/components/ui";

const field = "min-h-12 rounded-xl border-2 border-plum/40 bg-white px-4 text-lg";

export function LogPracticeForm({ today }: { today: string }) {
  const [requestId, setRequestId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  // One id per form: a double-tap sends the same id and is saved once.
  useEffect(() => {
    if (!saved) setRequestId(crypto.randomUUID());
  }, [saved]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || !requestId) return;
    const form = new FormData(event.currentTarget);
    setSubmitting(true);
    setError(null);
    try {
      const result = await logPractice({
        kind: form.get("kind"),
        minutes: form.get("minutes"),
        loggedOn: form.get("loggedOn"),
        note: form.get("note") ?? undefined,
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
        <p role="status" className="rounded-xl bg-sand p-5 text-lg">
          Logged. A teacher will confirm it soon.
        </p>
        <Link href="/app" className={mainButton}>
          Back to home
        </Link>
        <button type="button" className={secondaryButton} onClick={() => setSaved(false)}>
          Log another
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-lg font-semibold">What did you do?</legend>
        <div className="grid grid-cols-2 gap-3">
          {LOG_KINDS.map((k, i) => (
            <label
              key={k.value}
              className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border-2 border-plum/30 bg-white px-4 has-[:checked]:border-plum has-[:checked]:bg-sand"
            >
              <input type="radio" name="kind" value={k.value} defaultChecked={i === 0} className="h-5 w-5 accent-plum" />
              {k.label}
            </label>
          ))}
        </div>
      </fieldset>

      <label className="flex flex-col gap-2">
        <span className="text-lg font-semibold">Minutes</span>
        <input name="minutes" type="number" inputMode="numeric" min={1} max={600} required className={field} />
      </label>

      <label className="flex flex-col gap-2">
        <span className="text-lg font-semibold">Date</span>
        <input name="loggedOn" type="date" defaultValue={today} max={today} required className={field} />
      </label>

      <label className="flex flex-col gap-2">
        <span className="text-lg font-semibold">Note (optional)</span>
        <textarea name="note" rows={3} maxLength={1000} className={`${field} py-3`} />
      </label>

      {error && (
        <p role="alert" className="text-lg text-red-800">
          {error}
        </p>
      )}

      <button type="submit" disabled={submitting || !requestId} className={mainButton}>
        {submitting ? "Saving…" : "Save practice"}
      </button>
    </form>
  );
}
