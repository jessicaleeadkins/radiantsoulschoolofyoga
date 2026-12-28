"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { PEOPLE_FILTERS, inFilter, matches, tagsFor, type PeopleFilter, type PersonSummary } from "@/lib/people";
import { Icon } from "@/components/Icon";
import { card, cardFlush, field } from "@/components/ui";

type Row = PersonSummary & { cohortName: string | null };

/** Everyone, searchable and filtered; each row opens that person's page. */
export function PeopleList({ people, initialQuery = "", programNames }: { people: Row[]; initialQuery?: string; programNames?: Record<string, string> }) {
  const searchId = useId();
  const [query, setQuery] = useState(initialQuery);
  const [filter, setFilter] = useState<PeopleFilter>("all");
  const counts = useMemo(() => Object.fromEntries(PEOPLE_FILTERS.map((f) => [f.key, people.filter((p) => inFilter(p, f.key)).length])), [people]);
  const shown = people.filter((p) => inFilter(p, filter) && matches(p, query));

  return (
    <div className="flex flex-col gap-3">
      <label htmlFor={searchId} className="sr-only">
        Find someone by name, email or phone
      </label>
      <input
        id={searchId}
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Find someone by name, email or phone"
        className={field}
      />
      <div role="group" aria-label="Show" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {PEOPLE_FILTERS.filter((f) => f.key === "all" || counts[f.key] > 0).map((f) => (
          <button
            key={f.key}
            type="button"
            aria-pressed={filter === f.key}
            onClick={() => setFilter(f.key)}
            className={`min-h-10 shrink-0 rounded-full border px-4 text-sm ${filter === f.key ? "border-brand bg-brand text-white" : "border-sand bg-white text-ink/80"}`}
          >
            {f.label} {counts[f.key]}
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <p className={card}>No one matches.</p>
      ) : (
        <ul className={`${cardFlush} divide-y divide-sand-light overflow-hidden`}>
          {shown.map((p) => (
            <li key={p.id}>
              <Link href={`/teach/users/${p.id}/manage`} className="flex items-center gap-3 px-4 py-3 hover:bg-cream">
                <span
                  aria-hidden="true"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sand-light font-medium text-brand"
                >
                  {(p.full_name || p.email || "?").trim().charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-brand">{p.full_name || p.email}</span>
                  <span className="block truncate text-sm text-ink/60">{p.email}</span>
                  <span className="mt-1 flex flex-wrap gap-1">
                    {p.disabled_at && <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-900">Turned off</span>}
                    {!p.email_verified_at && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">Email not verified</span>
                    )}
                    {tagsFor(p, p.cohortName, programNames).map((t) => (
                      <span key={t} className="rounded-full bg-sand-light px-2 py-0.5 text-xs text-ink/80">
                        {t}
                      </span>
                    ))}
                  </span>
                </span>
                <Icon name="chevron" className="h-4 w-4 shrink-0 text-ink/40" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
