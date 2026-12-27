"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { replyMessage } from "@/app/app/messages/actions";
import { field, mainButton, muted } from "@/components/ui";

export function ReplyBox({ threadId, note }: { threadId: string; note: string }) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startTransition(async () => {
      const r = await replyMessage(threadId, body);
      if (r.ok) {
        setBody("");
        setError(null);
        router.refresh();
      } else setError(r.error);
    });
  }
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">Your reply</span>
        <textarea required rows={4} maxLength={5000} value={body} onChange={(e) => setBody(e.target.value)} className={`${field} py-3`} />
      </label>
      <p className={muted}>{note}</p>
      {error && (
        <p role="alert" className="text-red-800">
          {error}
        </p>
      )}
      <button type="submit" disabled={pending} className={`${mainButton} self-start`}>
        {pending ? "Sending…" : "Send"}
      </button>
    </form>
  );
}
