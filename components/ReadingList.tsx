import { Icon } from "@/components/Icon";
import { PROGRAM_SHORT, type Reading } from "@/lib/readings";

/** Readings as a list: title, author, note, which training, the module it goes with, and a link to open it. */
export function ReadingList({
  items,
  moduleNumber,
  showPrograms = false,
  programNames = PROGRAM_SHORT,
}: {
  items: Reading[];
  /** The module number each reading goes with, by module id. */
  moduleNumber?: Map<string, number>;
  /** Show which training each reading is for (when both trainings' readings are listed). */
  showPrograms?: boolean;
  /** Short training names by code. */
  programNames?: Record<string, string>;
}) {
  return (
    <ul className="flex flex-col divide-y divide-sand-light rounded-2xl bg-white ring-1 ring-sand-light">
      {items.map((r) => {
        const mod = r.module_id ? moduleNumber?.get(r.module_id) : undefined;
        const details = [
          r.author,
          showPrograms ? r.programs.map((p) => programNames[p] ?? p).join(" and ") : null,
          mod ? `Read for Module ${mod}` : null,
        ].filter(Boolean);
        return (
          <li key={r.id} className="flex items-start gap-3 px-4 py-3">
            <Icon name="reading" className="mt-1 h-5 w-5 shrink-0 text-brand" />
            <span className="min-w-0 flex-1">
              <span className="block font-medium text-ink">{r.title}</span>
              {details.length > 0 && <span className="block text-sm text-ink/60">{details.join(" · ")}</span>}
              {r.note && <span className="mt-1 block whitespace-pre-line text-sm">{r.note}</span>}
            </span>
            {r.url && (
              <a
                href={`/app/reading/open/${r.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full border border-sand px-4 text-sm font-medium text-brand hover:border-brand"
              >
                Open
                <Icon name="external" className="h-4 w-4" />
                <span className="sr-only">{r.title} (opens in a new tab)</span>
              </a>
            )}
          </li>
        );
      })}
    </ul>
  );
}
