"use client";

import Link from "next/link";
import { useState } from "react";
import { HELP_TOPICS, searchHelp, type HelpTopic } from "@/lib/help";
import { field } from "@/components/ui";

/** Help answers grouped by topic, with a search that narrows them as you type. */
export function HelpSearch({ topics }: { topics: HelpTopic[] }) {
  const [query, setQuery] = useState("");
  const found = searchHelp(topics, query);
  const groups = HELP_TOPICS.map((t) => ({ topic: t, items: found.filter((h) => h.topic === t) })).filter((g) => g.items.length > 0);

  return (
    <div className="flex flex-col gap-6">
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium text-brand">Search help</span>
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Submit an essay" className={field} />
      </label>
      <p className="sr-only" aria-live="polite">
        {found.length} answers
      </p>
      {groups.length === 0 && (
        <p className="text-ink/70">
          Nothing matches that yet. Try another word, or{" "}
          <Link href="/app/community/new" className="font-medium text-brand underline underline-offset-4">
            ask in Community
          </Link>
          .
        </p>
      )}
      {groups.map((g) => (
        <section key={g.topic} className="flex flex-col gap-2" aria-label={g.topic}>
          <h2 className="text-lg font-medium text-ink">{g.topic}</h2>
          <ul className="flex flex-col gap-2">
            {g.items.map((h) => (
              <li key={h.id} id={h.id} className="scroll-mt-24">
                <details open={query.trim().length > 0} className="rounded-2xl bg-white px-5 py-4 ring-1 ring-sand-light">
                  <summary className="cursor-pointer font-medium text-brand">{h.q}</summary>
                  <div className="mt-2 flex flex-col gap-2">
                    {h.a.map((p) => (
                      <p key={p}>{p}</p>
                    ))}
                    {h.href && (
                      <Link href={h.href} className="self-start text-sm font-medium text-brand underline underline-offset-4">
                        {h.link ?? "Open"}
                      </Link>
                    )}
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
