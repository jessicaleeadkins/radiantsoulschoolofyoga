"use client";

import { useState, useTransition } from "react";
import { startMembership } from "@/app/app/membership/actions";
import { mainButton, secondaryButton } from "@/components/ui";

/** Join Cue Coach: Stripe's checkout page, monthly or yearly. */
export function CoachJoin({ monthly, yearly }: { monthly: string; yearly: string | null }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  function go(interval: "month" | "year") {
    setError(null);
    start(async () => {
      const r = await startMembership(interval, "coach");
      if (r.ok) window.location.assign(r.url);
      else setError(r.error);
    });
  }
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={pending} onClick={() => go("month")} className={mainButton}>
          {pending ? "Opening checkout…" : `Join Cue Coach · ${monthly}/month`}
        </button>
        {yearly && (
          <button type="button" disabled={pending} onClick={() => go("year")} className={secondaryButton}>
            Or {yearly}/year
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-red-800">
          {error}
        </p>
      )}
    </div>
  );
}
