"use client";

import { useState, useTransition } from "react";
import { reviewSubmission } from "@/app/teach/review/actions";
import { card, field, mainButton, secondaryButton } from "@/components/ui";
import { countWords } from "@/lib/words";
import { kindLabel, type Answer } from "@/lib/guided";

export type PendingSubmission = {
  id: string;
  student: string;
  assignment: string;
  kind: string;
  module: string;
  body: string;
  /** A guided reflection's answers, prompt by prompt. Empty for an essay or reading. */
  answers: Answer[];
  sentOn: string;
};

export function ReviewCard({ item }: { item: PendingSubmission }) {
  const [feedback, setFeedback] = useState("");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [open, setOpen] = useState<string[]>([]);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function decide(decision: "passed" | "needs_revision") {
    setError(null);
    startTransition(async () => {
      const r = await reviewSubmission(item.id, decision, feedback, notes);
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
          {kindLabel(item.kind)} · {item.module} ·{" "}
          {item.answers.length > 0
            ? `${item.answers.length} ${item.answers.length === 1 ? "answer" : "answers"}, ${item.answers.reduce((n, a) => n + countWords(a.text), 0).toLocaleString("en-US")} words`
            : `${countWords(item.body).toLocaleString("en-US")} words`}{" "}
          · sent {item.sentOn}
        </p>
      </div>
      {item.answers.length === 0 ? (
        <div className="max-h-96 overflow-y-auto whitespace-pre-wrap rounded-xl bg-cream p-4">{item.body}</div>
      ) : (
        <ol className="flex flex-col gap-4">
          {item.answers.map((a, i) => {
            const noteId = `${item.id}-note-${a.promptId}`;
            const showing = open.includes(a.promptId);
            return (
              <li key={a.promptId} className="flex flex-col gap-2 rounded-xl bg-cream p-4">
                <p className="whitespace-pre-wrap font-medium text-brand">
                  {item.answers.length > 1 && `${i + 1}. `}
                  {a.prompt}
                </p>
                <p className="whitespace-pre-wrap">{a.text}</p>
                <p className="text-sm text-ink/70">{countWords(a.text).toLocaleString("en-US")} words</p>
                {!done &&
                  (showing ? (
                    <label htmlFor={noteId} className="flex flex-col gap-1">
                      <span className="text-sm font-medium text-brand">Note on this answer</span>
                      <textarea
                        id={noteId}
                        value={notes[a.promptId] ?? ""}
                        onChange={(e) => setNotes((n) => ({ ...n, [a.promptId]: e.target.value }))}
                        rows={2}
                        className={`${field} bg-white py-3`}
                      />
                    </label>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setOpen((o) => [...o, a.promptId])}
                      className="self-start text-sm font-medium text-brand underline underline-offset-4"
                    >
                      Add a note on this answer
                    </button>
                  ))}
              </li>
            );
          })}
        </ol>
      )}
      {done ? (
        <p role="status" className="font-medium text-teal">
          {done}.
        </p>
      ) : (
        <>
          <label className="flex flex-col gap-1">
            <span className="font-medium text-brand">{item.answers.length > 0 ? "Overall note to the student" : "Note to the student"}</span>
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
