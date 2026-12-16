"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { markGuideItem, replayTour, setGuideHidden } from "./actions";
import { Icon } from "@/components/Icon";

const link = "text-sm font-medium text-brand underline underline-offset-4 disabled:opacity-50";

function useAction() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (fn: () => Promise<{ ok: true } | { ok: false; error: string }>, after?: () => void) =>
    start(async () => {
      setError(null);
      const r = await fn();
      if (!r.ok) setError(r.error);
      else if (after) after();
      else router.refresh();
    });
  return { pending, error, run };
}

function Err({ error }: { error: string | null }) {
  return error ? (
    <span role="alert" className="text-sm text-red-800">
      {error}
    </span>
  ) : null;
}

/** Tick an item by hand, or untick one ticked by hand. Items the app saw you do stay ticked. */
export function MarkDone({ itemKey, done, byHand }: { itemKey: string; done: boolean; byHand: boolean }) {
  const { pending, error, run } = useAction();
  if (done && !byHand) return <span className="text-sm text-teal">Done</span>;
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button type="button" disabled={pending} onClick={() => run(() => markGuideItem(itemKey, !done))} className={link}>
        {done ? "Mark as not done" : "Mark as done"}
      </button>
      <Err error={error} />
    </span>
  );
}

export function HideGuide({ hidden, compact = false }: { hidden: boolean; compact?: boolean }) {
  const { pending, error, run } = useAction();
  if (compact) {
    return (
      <button
        type="button"
        disabled={pending}
        onClick={() => run(() => setGuideHidden(true))}
        aria-label="Hide Getting started from Home"
        title={error ?? "Hide from Home. It stays under More."}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink/50 hover:bg-sand-light disabled:opacity-50"
      >
        <Icon name="x" className="h-4 w-4" />
      </button>
    );
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button type="button" disabled={pending} onClick={() => run(() => setGuideHidden(!hidden))} className={link}>
        {hidden ? "Show this list on Home" : "Hide from Home"}
      </button>
      <Err error={error} />
    </span>
  );
}

/** Starts the tour again: a full reload so it opens fresh. */
export function ReplayTour() {
  const { pending, error, run } = useAction();
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button type="button" disabled={pending} onClick={() => run(replayTour, () => window.location.assign("/app"))} className={link}>
        Replay the tour
      </button>
      <Err error={error} />
    </span>
  );
}
