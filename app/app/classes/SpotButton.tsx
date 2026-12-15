"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { giveBackSpot, reserveSpot } from "./actions";
import { mainButton, secondaryButton } from "@/components/ui";

/** For members and trainees: reserve an in-person spot (included), or give it back. */
export function SpotButton({ classId, reserved }: { classId: string; reserved: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  function run(action: () => Promise<{ ok: true } | { ok: false; error: string }>) {
    setError(null);
    start(async () => {
      const r = await action();
      if (!r.ok) setError(r.error);
      router.refresh();
    });
  }
  return (
    <div className="flex flex-col gap-2">
      {reserved ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="font-medium text-teal">You have a spot in person. See you there!</p>
          <button type="button" disabled={pending} onClick={() => run(() => giveBackSpot(classId))} className={secondaryButton}>
            {pending ? "Giving it back…" : "Can't make it? Give your spot back"}
          </button>
        </div>
      ) : (
        <button type="button" disabled={pending} onClick={() => run(() => reserveSpot(classId))} className={`${mainButton} self-start`}>
          {pending ? "Saving your spot…" : "Save me a spot in person"}
        </button>
      )}
      {error && (
        <p role="alert" className="text-red-800">
          {error}
        </p>
      )}
    </div>
  );
}
