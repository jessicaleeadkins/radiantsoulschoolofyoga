"use client";

import { useState, useTransition } from "react";
import { markContacted } from "./actions";

/** Tick once you've reached out to someone about teacher training. */
export function ContactedToggle({ userId, name, initial }: { userId: string; name: string; initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <span className="flex flex-col items-end gap-1">
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={on}
          disabled={pending}
          aria-label={`Contacted ${name}`}
          onChange={(e) => {
            const next = e.target.checked;
            setOn(next);
            setError(null);
            start(async () => {
              const r = await markContacted(userId, next);
              if (!r.ok) {
                setOn(!next);
                setError(r.error);
              }
            });
          }}
          className="h-5 w-5 accent-brand"
        />
        Contacted
      </label>
      {error && (
        <span role="alert" className="text-xs text-red-800">
          {error}
        </span>
      )}
    </span>
  );
}
