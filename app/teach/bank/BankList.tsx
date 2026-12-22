"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition, type FormEvent } from "react";
import { deleteBankItem, placeFromBank } from "@/app/teach/bank/actions";
import { KIND_LABEL, TrackField } from "@/app/teach/content/ContentManager";
import { CategoryPicks, ModulePicker } from "@/app/teach/content/ModulePicker";
import { card, field, mainButton, secondaryButton } from "@/components/ui";

export type BankEntry = {
  id: string;
  type: "lesson" | "assignment";
  kind: string;
  title: string;
  credit: number;
  quiz: number;
  /** Modules it's placed in. */
  modules: string[];
};
type ModuleOption = { id: string; program: string; number: number; title: string };
type CategoryOption = { id: string; program: string; name: string };
/** Training names by code: active ones (in order) for picking, short ones for labels. */
type Names = { active: Record<string, string>; short: Record<string, string> };

const FILTERS = [
  { value: "all", label: "Everything" },
  { value: "lesson", label: "Lectures and lessons" },
  { value: "assignment", label: "Essays and reflections" },
  { value: "unplaced", label: "Not in a module" },
] as const;

const kindLabel = (e: BankEntry) => (e.type === "assignment" && e.kind === "reading" ? KIND_LABEL.assignment_reading : (KIND_LABEL[e.kind] ?? e.kind));

function PlaceForm({ entry, modules, categories, tracks, names }: { entry: BankEntry; modules: ModuleOption[]; categories: CategoryOption[]; tracks: string[]; names: Names }) {
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>([]);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const programs = [...new Set(modules.filter((m) => selected.includes(m.id)).map((m) => m.program))];
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    startTransition(async () => {
      const r = await placeFromBank(entry.id, { ...data, moduleIds: selected });
      if (r.ok) {
        setMessage({ ok: true, text: `Added to ${r.placed} ${r.placed === 1 ? "module" : "modules"}, at the end of each.` });
        setSelected([]);
        router.refresh();
      } else setMessage({ ok: false, text: r.error });
    });
  }
  return (
    <form onSubmit={onSubmit} className="mt-3 flex flex-col gap-4">
      <ModulePicker
        modules={modules.filter((m) => m.program in names.active)}
        selected={selected}
        onChange={setSelected}
        placed={entry.modules}
        legend="Add to these modules"
        names={names.active}
      />
      {entry.type === "assignment" && (
        <>
          <CategoryPicks programs={programs} categories={categories} names={names.short} />
          <label className="flex flex-col gap-1">
            <span className="font-medium text-brand">Credit (minutes)</span>
            <input name="creditMinutes" type="number" min={0} max={600} defaultValue={entry.credit} className={`${field} w-32`} />
          </label>
        </>
      )}
      {programs.includes("300HR") && <TrackField value="" tracks={tracks} id={`place-${entry.id}-track`} />}
      {message && (
        <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-teal" : "text-red-800"}>
          {message.text}
        </p>
      )}
      <button type="submit" disabled={pending || selected.length === 0} className={`${mainButton} self-start`}>
        {pending ? "Adding…" : selected.length > 1 ? `Add to ${selected.length} modules` : "Add to module"}
      </button>
    </form>
  );
}

function RemoveButton({ entry }: { entry: BankEntry }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  if (!confirming) {
    return (
      <button type="button" className={`${secondaryButton} border-red-800 text-red-800`} onClick={() => setConfirming(true)}>
        Remove from bank
      </button>
    );
  }
  return (
    <span className="flex flex-wrap items-center gap-2" role="group" aria-label={`Remove ${entry.title} from the bank?`}>
      <span className="text-sm">
        {entry.modules.length > 0 ? "Modules keep their copies, but they stop updating together." : "It isn't in any module, so it will be gone."}
      </span>
      <button
        type="button"
        disabled={pending}
        className={`${secondaryButton} border-red-800 text-red-800`}
        onClick={() =>
          startTransition(async () => {
            const r = await deleteBankItem(entry.id);
            if (!r.ok) setError(r.error);
            router.refresh();
          })
        }
      >
        {pending ? "Removing…" : "Yes, remove"}
      </button>
      <button type="button" className={secondaryButton} onClick={() => setConfirming(false)}>
        Cancel
      </button>
      {error && (
        <span role="alert" className="text-red-800">
          {error}
        </span>
      )}
    </span>
  );
}

export function BankList({
  entries,
  modules,
  categories,
  tracks,
  names,
}: {
  entries: BankEntry[];
  modules: ModuleOption[];
  categories: CategoryOption[];
  tracks: string[];
  names: Names;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["value"]>("all");
  const moduleName = useMemo(
    () => new Map(modules.map((m) => [m.id, `${names.short[m.program] ?? m.program} · Module ${m.number}`])),
    [modules, names],
  );
  const shown = entries.filter((e) => {
    if (filter === "unplaced" ? e.modules.length > 0 : filter !== "all" && e.type !== filter) return false;
    return !query.trim() || e.title.toLowerCase().includes(query.trim().toLowerCase());
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-3">
        <label className="flex min-w-56 flex-1 flex-col gap-1">
          <span className="text-sm font-medium text-brand">Search</span>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Title" className={field} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-brand">Show</span>
          <select value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} className={field}>
            {FILTERS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="text-sm text-ink/60" role="status">
        {shown.length} of {entries.length}
      </p>
      {shown.length === 0 ? (
        <p className={card}>{entries.length === 0 ? "Nothing in the bank yet. Add content to start." : "Nothing matches. Try another word or show everything."}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {shown.map((e) => (
            <li key={e.id} className={`${card} flex flex-col gap-2`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <span className="min-w-0">
                  <span className="block font-medium text-brand">{e.title}</span>
                  <span className="block text-sm text-ink/70">
                    {kindLabel(e)}
                    {e.quiz > 0 ? ` · Quiz (${e.quiz})` : ""}
                  </span>
                </span>
                <Link href={`/teach/bank/${e.id}`} className={secondaryButton}>
                  Edit
                </Link>
              </div>
              {e.modules.length === 0 ? (
                <p className="text-sm text-ink/60">Not in a module yet.</p>
              ) : (
                <p className="flex flex-wrap gap-2 text-sm">
                  <span className="text-ink/60">In:</span>
                  {e.modules.map((id) => (
                    <Link key={id} href={`/teach/modules/${id}`} className="rounded-full bg-sand-light px-3 py-1 text-brand hover:underline">
                      {moduleName.get(id) ?? "A module"}
                    </Link>
                  ))}
                </p>
              )}
              <details>
                <summary className="cursor-pointer text-sm text-brand underline-offset-4 hover:underline">Add to more modules</summary>
                <PlaceForm entry={e} modules={modules} categories={categories} tracks={tracks} names={names} />
              </details>
              <div>
                <RemoveButton entry={e} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
