"use client";

import { useState } from "react";
import { reviewLog } from "@/app/teach/hours/actions";
import { mainButton, secondaryButton } from "@/components/ui";

export type PendingLog = {
  id: string;
  student: string;
  kind: string;
  minutes: number;
  loggedOn: string;
  note: string | null;
  categories: { id: string; name: string }[];
};

export function ReviewRow({ log }: { log: PendingLog }) {
  const [categoryId, setCategoryId] = useState("");
  const [contact, setContact] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function decide(decision: "approved" | "rejected") {
    setBusy(true);
    setError(null);
    const result = await reviewLog(log.id, decision, categoryId || null, contact).catch(() => ({
      ok: false,
      error: "We couldn't save that. Please try again.",
    }));
    setBusy(false);
    if (result.ok) setDone(decision === "approved" ? "Confirmed" : "Not counted");
    else setError(result.error ?? "We couldn't save that. Please try again.");
  }

  return (
    <li className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-sm">
      <p className="font-semibold">
        {log.student} · {log.kind} · {log.minutes} min · {log.loggedOn}
      </p>
      {log.note && <p className="text-ink/80">“{log.note}”</p>}
      {done ? (
        <p role="status">{done}.</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex flex-col gap-1">
              <span className="sr-only">Category</span>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="min-h-12 rounded-xl border-2 border-plum/40 bg-white px-3 text-lg"
              >
                <option value="">Pick a category</option>
                {log.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={contact}
                onChange={(e) => setContact(e.target.checked)}
                className="h-5 w-5 accent-plum"
              />
              Contact hours
            </label>
          </div>
          {error && (
            <p role="alert" className="text-red-800">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <button type="button" disabled={busy} onClick={() => decide("approved")} className={mainButton}>
              Confirm
            </button>
            <button type="button" disabled={busy} onClick={() => decide("rejected")} className={secondaryButton}>
              Not counted
            </button>
          </div>
        </>
      )}
    </li>
  );
}
