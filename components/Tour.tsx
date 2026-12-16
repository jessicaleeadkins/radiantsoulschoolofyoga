"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { TourStep } from "@/lib/guide";
import { finishTour } from "@/app/app/guide/actions";

// Where each step points. The menu sits at the bottom on phones and at the top on wider screens.
const TARGETS: Record<NonNullable<TourStep["target"]>, string[]> = {
  menu: ["menu", "menu-top"],
  bell: ["bell"],
  more: ["more"],
};

function findTarget(step: TourStep): DOMRect | null {
  if (!step.target) return null;
  for (const name of TARGETS[step.target]) {
    const el = document.querySelector<HTMLElement>(`[data-tour="${name}"]`);
    const rect = el?.getBoundingClientRect();
    if (rect && rect.width > 0 && rect.height > 0) return rect;
  }
  return null;
}

/** The first sign-in tour, or the What's new note: a few cards, each pointing at a part of the screen. */
export function Tour({ steps, kind }: { steps: TourStep[]; kind: "welcome" | "whats_new" }) {
  const [open, setOpen] = useState(true);
  const [i, setI] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const step = steps[i];
  const last = i === steps.length - 1;

  const close = useCallback(() => {
    setOpen(false);
    // Recorded in the background; if it fails, the tour simply shows once more next time.
    void finishTour(kind).catch(() => undefined);
  }, [kind]);

  useLayoutEffect(() => {
    if (!open || !step) return;
    const place = () => setRect(findTarget(step));
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, step]);

  useEffect(() => {
    if (open) heading.current?.focus();
  }, [open, i]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, close]);

  if (!open || !step) return null;

  // The card sits below what it points at, or above it when that's near the bottom of the screen.
  const pad = 8;
  const below = rect ? rect.bottom + 16 < window.innerHeight - 220 : false;
  const cardStyle: React.CSSProperties = rect
    ? below
      ? { top: rect.bottom + 16 }
      : { bottom: window.innerHeight - rect.top + 16 }
    : { top: "50%", transform: "translateY(-50%)" };

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      {rect ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed rounded-2xl ring-2 ring-white"
          style={{
            top: rect.top - pad,
            left: rect.left - pad,
            width: rect.width + pad * 2,
            height: rect.height + pad * 2,
            boxShadow: "0 0 0 9999px rgba(20, 20, 30, 0.55)",
          }}
        />
      ) : (
        <div aria-hidden="true" className="fixed inset-0 bg-[rgba(20,20,30,0.55)]" />
      )}
      <div className="fixed inset-x-4 mx-auto max-w-sm rounded-2xl bg-white p-5 shadow-xl" style={cardStyle}>
        <p className="text-xs font-medium uppercase tracking-wider text-accent">
          {i + 1} of {steps.length}
        </p>
        <h2 id="tour-title" ref={heading} tabIndex={-1} className="mt-1 text-lg font-medium text-brand outline-none">
          {step.title}
        </h2>
        <p className="mt-2 text-ink/80">{step.body}</p>
        <div className="mt-4 flex items-center gap-3">
          {last ? (
            <span className="mr-auto" />
          ) : (
            <button type="button" onClick={close} className="mr-auto text-sm text-ink/60 underline underline-offset-4">
              Skip
            </button>
          )}
          {i > 0 && (
            <button type="button" onClick={() => setI(i - 1)} className="min-h-11 rounded-full border border-sand px-4 font-medium text-brand">
              Back
            </button>
          )}
          <button
            type="button"
            onClick={() => (last ? close() : setI(i + 1))}
            className="min-h-11 rounded-full bg-brand px-5 font-medium text-white hover:bg-brand-dark"
          >
            {last ? (kind === "welcome" ? "Get started" : "Got it") : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}
