"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { addCoachNote } from "@/app/app/coach/actions";
import { card, field, mainButton } from "@/components/ui";

/** A note to the trainee about this practice; they're notified in the bell. */
export function NoteForm({ sessionId, initial }: { sessionId: string; initial: string }) {
  const router = useRouter();
  const [note, setNote] = useState(initial);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  function onSubmit(e: FormEvent) {
    e.preventDefault();
    start(async () => {
      const r = await addCoachNote(sessionId, note);
      setMessage(r.ok ? { ok: true, text: "Sent. They'll see it in their bell." } : { ok: false, text: r.error });
      if (r.ok) router.refresh();
    });
  }
  return (
    <form onSubmit={onSubmit} className={`${card} flex flex-col gap-3`}>
      <label htmlFor="coach-note" className="font-medium text-brand">
        Note to the student
      </label>
      <textarea id="coach-note" value={note} onChange={(e) => setNote(e.target.value)} rows={4} maxLength={4000} className={`${field} py-3`} />
      {message && (
        <p role={message.ok ? "status" : "alert"} className={`text-sm ${message.ok ? "text-teal" : "text-red-800"}`}>
          {message.text}
        </p>
      )}
      <button type="submit" disabled={pending || !note.trim()} className={`${mainButton} self-start`}>
        {pending ? "Sending…" : initial ? "Update note" : "Send note"}
      </button>
    </form>
  );
}
