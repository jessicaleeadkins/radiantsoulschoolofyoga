"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { decideEnrolment } from "@/app/teach/users/actions";
import { card, mainButton, secondaryButton } from "@/components/ui";

export type EnrolmentRequest = { id: string; who: string; email: string | null; training: string; cohort: string | null; plan: string; note: string | null; when: string };

export function EnrolmentRequests({ requests }: { requests: EnrolmentRequest[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {requests.map((r) => (
        <Request key={r.id} r={r} />
      ))}
    </ul>
  );
}

function Request({ r }: { r: EnrolmentRequest }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const decide = (d: "approved" | "declined") =>
    start(async () => {
      setError(null);
      const res = await decideEnrolment(r.id, d);
      if (res.ok) router.refresh();
      else setError(res.error);
    });
  return (
    <li className={`${card} flex flex-col gap-2`}>
      <p className="font-medium text-brand">{r.who}</p>
      <p className="text-sm text-ink/70">
        {r.email} · {r.training}
        {r.cohort ? ` · ${r.cohort}` : ""} · {r.plan} · asked {r.when}
      </p>
      {r.note && <p className="whitespace-pre-line rounded-xl bg-cream p-3 text-sm">{r.note}</p>}
      {error && (
        <p role="alert" className="text-red-800">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={pending} onClick={() => decide("approved")} className={mainButton}>
          Approve
        </button>
        <button type="button" disabled={pending} onClick={() => decide("declined")} className={secondaryButton}>
          Decline
        </button>
      </div>
    </li>
  );
}
