"use client";

import { useEffect, useState } from "react";
import { VIEW_AS_BLOCKED_HEADER, type ViewAs } from "@/lib/view-as";

/**
 * Shown at the very top while a teacher views as someone: whose account this is, and an ✕ back to their own.
 * For a real person nothing saves; a short note says so whenever something wasn't saved.
 */
export function ViewAsStrip({ viewing }: { viewing: ViewAs }) {
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    if (!viewing.readOnly) return;
    const original = window.fetch;
    let timer: ReturnType<typeof setTimeout> | undefined;
    window.fetch = async (...args) => {
      const res = await original(...args);
      if (res.status === 403 && res.headers.get(VIEW_AS_BLOCKED_HEADER) === "read-only") {
        setBlocked(true);
        clearTimeout(timer);
        timer = setTimeout(() => setBlocked(false), 5000);
      }
      return res;
    };
    return () => {
      window.fetch = original;
      clearTimeout(timer);
    };
  }, [viewing.readOnly]);

  return (
    <div className="bg-brand text-white">
      <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3 px-5 py-1.5 text-sm">
        <p className="min-w-0 truncate">
          Viewing as <strong className="font-semibold">{viewing.name}</strong>
          <span className="text-white/80">{viewing.readOnly ? " · nothing you do is saved" : " · demo account, changes save"}</span>
        </p>
        <form action="/view-as/exit" method="post" className="shrink-0">
          <button
            type="submit"
            aria-label="Leave View as and return to your own view"
            title="Return to your view"
            className="flex h-8 min-w-8 items-center justify-center gap-1 rounded-full px-2 hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
          >
            <span aria-hidden="true" className="text-lg leading-none">
              ✕
            </span>
          </button>
        </form>
      </div>
      {blocked && (
        <p role="status" className="mx-auto w-full max-w-3xl px-5 pb-1.5 text-sm font-medium">
          Demo view: that wasn&rsquo;t saved to {viewing.name.split(" ")[0]}&rsquo;s account.
        </p>
      )}
    </div>
  );
}
