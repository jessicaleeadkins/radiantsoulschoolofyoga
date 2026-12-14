"use client";

import { useState, useTransition } from "react";
import { reviewSubmission } from "@/app/teach/review/actions";
import { card, field, mainButton, secondaryButton } from "@/components/ui";
import { countWords } from "@/lib/words";

export type PendingSubmission = {
  id: string;
  student: string;
  assignment: string;
  kind: string;
  module: string;
  body: string;
  sentOn: string;
};

export function ReviewCard({ item }: { item: PendingSubmission }) {
  const [feedback, setFeedback] = useState("");
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function decide(decision: "passed" | "needs_revision") {
    setError(null);
    startTransition(async () => {
      const r = await reviewSubmission(item.id, decision, feedback);
      if (r.ok) setDone(decision === "passed" ? "Passed" : "Sent back for revision");
      else setError(r.error);
    });
  }

  return (
    <li className={`${card} flex flex-col gap-3`}>
      <div>
        <p className="font-semibold text-brand">
          {item.student} · {item.assignment}
        </p>
        <p className="text-sm text-ink/70">
          {item.kind === "reading" ? "Reading" : "Essay"} · {item.module} · {countWords(item.body)} words · sent {item.sentOn}
        </p>
      </div>
      <div className="max-h-96 overflow-y-auto whitespace-pre-wrap rounded-xl bg-cream p-4">{item.body}</div>
      {done ? (
        <p role="status" className="font-medium text-teal">
          {done}.
        </p>
      ) : (
        <>
          <label className="flex flex-col gap-1">
            <span className="font-medium text-brand">Note to the student</span>
            <textarea value={feedback} onChange={(e) => setFeedback(e.target.value)} rows={3} className={`${field} py-3`} />
          </label>
          {error && (
            <p role="alert" className="text-red-800">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <button type="button" disabled={pending} onClick={() => decide("passed")} className={mainButton}>
              Pass
            </button>
            <button type="button" disabled={pending} onClick={() => decide("needs_revision")} className={secondaryButton}>
              Needs revision
            </button>
          </div>
        </>
      )}
    </li>
  );
}
