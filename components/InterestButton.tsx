"use client";

import { useState, useTransition } from "react";
import { registerInterest } from "@/app/app/_actions/interest";
import { secondaryButton } from "@/components/ui";

/** "Tell me about teacher training": adds you to the interest list, once. */
export function InterestButton({ program = "200HR", already = false, label = "Tell me about teacher training" }: { program?: string; already?: boolean; label?: string }) {
  const [done, setDone] = useState(already);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (done) return <p className="text-teal">Thank you! A teacher will reach out to you soon.</p>;
  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await registerInterest(program);
            if (r.ok) setDone(true);
            else setError(r.error);
          })
        }
        className={`${secondaryButton} self-start`}
      >
        {pending ? "Sending…" : label}
      </button>
      {error && (
        <p role="alert" className="text-sm text-red-800">
          {error}
        </p>
      )}
    </div>
  );
}
