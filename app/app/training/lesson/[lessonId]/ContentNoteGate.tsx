"use client";

import Link from "next/link";
import { useState } from "react";
import { card, mainButton, secondaryButton } from "@/components/ui";

/** Shows a content note first, with a choice to continue or come back later. */
export function ContentNoteGate({ note, backHref, children }: { note: string | null; backHref: string; children: React.ReactNode }) {
  const [ready, setReady] = useState(!note);
  if (ready) return <>{children}</>;
  return (
    <section className={`${card} flex flex-col gap-4 border-l-4 border-accent`}>
      <h2 className="text-xl font-semibold">Content note</h2>
      <p>{note}</p>
      <p>You&rsquo;re welcome to come back to this lesson whenever you&rsquo;re ready.</p>
      <div className="flex flex-wrap gap-3">
        <button type="button" className={mainButton} onClick={() => setReady(true)}>
          I&rsquo;m ready
        </button>
        <Link href={backHref} className={secondaryButton}>
          Skip for now
        </Link>
      </div>
    </section>
  );
}
