import Link from "next/link";
import { ProgressBar } from "@/components/ProgressBar";
import { opensLabel } from "@/lib/training";
import { card } from "@/components/ui";

type ModuleRow = {
  id: string;
  number: number;
  title: string;
  opens_on: string | null;
  open: boolean;
  progress: { done: number; total: number };
  assignments: { id: string }[];
};

/**
 * The module list a student sees. `moduleHref` sets where an open module goes;
 * an admin's View as passes its own read-only address.
 */
export function TrainingOverview({
  modules,
  moduleHref = (id) => `/app/training/${id}`,
}: {
  modules: ModuleRow[];
  moduleHref?: (moduleId: string) => string;
}) {
  return (
    <ul className="flex flex-col gap-4">
      {modules.map((m) => {
        const inner = (
          <>
            <p className="text-sm font-medium uppercase tracking-wide text-accent">Module {m.number}</p>
            <p className="text-xl font-semibold text-brand">{m.title}</p>
            {m.open ? (
              <div className="mt-3 flex flex-col gap-2">
                <p>
                  {m.progress.done} of {m.progress.total} lessons done
                  {m.assignments.length > 0 && ` · ${m.assignments.length} assignment${m.assignments.length === 1 ? "" : "s"}`}
                </p>
                <ProgressBar done={m.progress.done} total={m.progress.total} label={`Module ${m.number} progress`} />
              </div>
            ) : (
              <p className="mt-2 text-ink/70">{opensLabel(m.opens_on)}</p>
            )}
          </>
        );
        return (
          <li key={m.id}>
            {m.open ? (
              <Link href={moduleHref(m.id)} className={`${card} block hover:ring-2 hover:ring-accent`}>
                {inner}
              </Link>
            ) : (
              <div className={`${card} ${m.open ? "" : "opacity-70"}`}>{inner}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
