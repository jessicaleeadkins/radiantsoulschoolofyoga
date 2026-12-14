"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { submitAssignment } from "@/app/app/training/actions";
import { field, mainButton } from "@/components/ui";

export function SubmitForm({ assignmentId, revision }: { assignmentId: string; revision: boolean }) {
  const router = useRouter();
  const [requestId, setRequestId] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setRequestId(crypto.randomUUID()), []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending || !requestId) return;
    const body = String(new FormData(event.currentTarget).get("body") ?? "");
    setSending(true);
    setError(null);
    try {
      const result = await submitAssignment({ assignmentId, body, requestId });
      if (result.ok) router.refresh();
      else setError(result.error);
    } catch {
      setError("We couldn't send that. Please try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <label htmlFor="body" className="text-lg font-semibold text-brand">
        {revision ? "Your revised work" : "Your work"}
      </label>
      <textarea id="body" name="body" rows={10} required className={`${field} py-3`} />
      {error && (
        <p role="alert" className="text-red-800">
          {error}
        </p>
      )}
      <button type="submit" disabled={sending || !requestId} className={mainButton}>
        {sending ? "Sending…" : "Send to my teacher"}
      </button>
    </form>
  );
}
