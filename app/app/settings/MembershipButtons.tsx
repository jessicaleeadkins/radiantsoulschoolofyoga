"use client";

import { useState, useTransition } from "react";
import { openBillingPortal, startMembership } from "@/app/app/membership/actions";
import { billingLine } from "@/lib/membership";
import { mainButton, muted, secondaryButton } from "@/components/ui";

type Result = { ok: true; url: string } | { ok: false; error: string };

function useGo() {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  function go(action: () => Promise<Result>) {
    setError(null);
    start(async () => {
      const r = await action();
      if (r.ok) window.location.assign(r.url);
      else setError(r.error);
    });
  }
  return { error, pending, go };
}

/** Join: Stripe's checkout page, monthly (and yearly when offered). */
export function JoinButtons({ monthly, yearly }: { monthly: string; yearly: string | null }) {
  const { error, pending, go } = useGo();
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={pending} onClick={() => go(() => startMembership("month"))} className={mainButton}>
          {pending ? "Opening checkout…" : `Become a member · ${monthly}/month`}
        </button>
        {yearly && (
          <button type="button" disabled={pending} onClick={() => go(() => startMembership("year"))} className={secondaryButton}>
            Or {yearly}/year
          </button>
        )}
      </div>
      <p className={muted}>{billingLine(monthly, yearly)}</p>
      {error && (
        <p role="alert" className="text-red-800">
          {error}
        </p>
      )}
    </div>
  );
}

/** Stripe's page to change the card, see receipts, or cancel. */
export function ManageButton({ label = "Manage membership" }: { label?: string }) {
  const { error, pending, go } = useGo();
  return (
    <div className="flex flex-col gap-2">
      <button type="button" disabled={pending} onClick={() => go(openBillingPortal)} className={`${secondaryButton} self-start`}>
        {pending ? "Opening…" : label}
      </button>
      {error && (
        <p role="alert" className="text-red-800">
          {error}
        </p>
      )}
    </div>
  );
}

/** The Teacher membership: for certified teachers, who confirm it before checkout. */
export function TeacherJoin({ monthly }: { monthly: string }) {
  const { error, pending, go } = useGo();
  const [certified, setCertified] = useState(false);
  return (
    <div className="flex flex-col gap-2">
      <label className="flex items-start gap-3">
        <input type="checkbox" checked={certified} onChange={(e) => setCertified(e.target.checked)} className="mt-1 h-5 w-5 accent-brand" />
        <span>I&rsquo;m a certified yoga teacher.</span>
      </label>
      <button
        type="button"
        disabled={pending}
        onClick={() => go(() => startMembership("month", "teacher", certified))}
        className={`${secondaryButton} self-start`}
      >
        {pending ? "Opening checkout…" : `Join as a teacher · ${monthly}/month`}
      </button>
      <p className={muted}>{billingLine(monthly)}</p>
      {error && (
        <p role="alert" className="text-red-800">
          {error}
        </p>
      )}
    </div>
  );
}
