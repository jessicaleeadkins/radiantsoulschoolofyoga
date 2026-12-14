"use client";

import { useState } from "react";
import type { Decision, ReviewResult } from "@/lib/review";

type Props = {
  log: { id: string; student: string; kind: string; minutes: number; loggedOn: string; note: string | null };
  categories: { id: string; name: string }[];
  action: (logId: string, decision: Decision, categoryId: string | null, contact: boolean) => Promise<ReviewResult>;
};

export default function ReviewRow({ log, categories, action }: Props) {
  const [categoryId, setCategoryId] = useState("");
  const [contact, setContact] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Decision | null>(null);

  async function decide(decision: Decision) {
    setBusy(true);
    setError(null);
    try {
      const result = await action(log.id, decision, categoryId || null, contact);
      if (result.ok) setDone(decision);
      else setError(result.error ?? "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <li className="rounded-2xl border border-stone-200 p-4 text-stone-600">
        {log.student} · {log.minutes} min — {done === "approved" ? "Confirmed" : "Not counted"}
      </li>
    );
  }

  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-stone-200 p-4">
      <div>
        <p className="font-semibold">{log.student}</p>
        <p>
          {log.kind} · {log.minutes} min · {log.loggedOn}
        </p>
        {log.note && <p className="text-stone-600">“{log.note}”</p>}
      </div>
      <label className="flex flex-col gap-1">
        <span className="sr-only">Category</span>
        <select className="field" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
          <option value="">Category…</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <label className="flex items-center gap-2">
        <input type="checkbox" className="h-5 w-5 accent-brand" checked={contact} onChange={(e) => setContact(e.target.checked)} />
        Contact hours
      </label>
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-primary" disabled={busy} onClick={() => decide("approved")}>
          Confirm
        </button>
        <button type="button" className="btn-secondary" disabled={busy} onClick={() => decide("rejected")}>
          Not counted
        </button>
      </div>
    </li>
  );
}
