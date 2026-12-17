"use client";

import { useState } from "react";

import { field } from "@/components/ui";

type ModuleOption = { id: string; program: string; number: number; title: string };

const PROGRAM_NAME: Record<string, string> = { "200HR": "Radiance (200HR)", "300HR": "Embodiment (300HR)" };

/** Pick the training first, then tick modules in a short list of that training only. Modules it's already in show as placed. */
export function ModulePicker({
  modules,
  selected,
  onChange,
  placed = [],
  legend = "Modules",
  hint,
}: {
  modules: ModuleOption[];
  selected: string[];
  onChange: (ids: string[]) => void;
  /** Modules this item is already in: shown ticked and locked. */
  placed?: string[];
  legend?: string;
  hint?: string;
}) {
  const programs = (["200HR", "300HR"] as const).filter((p) => modules.some((m) => m.program === p));
  const startOn = modules.find((m) => selected.includes(m.id) || placed.includes(m.id))?.program;
  const [program, setProgram] = useState<string>(startOn ?? programs[0] ?? "200HR");
  const toggle = (id: string, on: boolean) => onChange(on ? [...selected, id] : selected.filter((x) => x !== id));
  const chosenIn = (p: string) => modules.filter((m) => m.program === p && selected.includes(m.id)).length;
  const list = modules.filter((m) => m.program === program);
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 font-medium text-brand">{legend}</legend>
      {hint && <p className="-mt-1 text-sm text-ink/70">{hint}</p>}
      {programs.length > 1 && (
        <div role="group" aria-label="Training" className="flex flex-wrap gap-2">
          {programs.map((p) => {
            const n = chosenIn(p);
            return (
              <button
                key={p}
                type="button"
                aria-pressed={program === p}
                onClick={() => setProgram(p)}
                className={`min-h-10 rounded-full border px-4 text-sm ${program === p ? "border-brand bg-brand text-white" : "border-sand bg-white text-ink/80"}`}
              >
                {PROGRAM_NAME[p]}
                {n > 0 && ` · ${n} chosen`}
              </button>
            );
          })}
        </div>
      )}
      <div className="max-h-72 overflow-y-auto rounded-xl border border-sand px-3 py-1">
        {list.map((m) => {
          const already = placed.includes(m.id);
          return (
            <label key={m.id} className={`flex min-h-11 items-center gap-3 ${already ? "text-ink/50" : "cursor-pointer"}`}>
              <input
                type="checkbox"
                checked={already || selected.includes(m.id)}
                disabled={already}
                onChange={(e) => toggle(m.id, e.target.checked)}
                className="h-5 w-5 shrink-0 accent-brand"
              />
              <span>
                Module {m.number}: {m.title}
                {already && <span className="text-sm"> · already here</span>}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** One "Counts toward" choice per training the item is going into: each training has its own hours categories. */
export function CategoryPicks({
  programs,
  categories,
  defaults = {},
}: {
  programs: string[];
  categories: { id: string; program: string; name: string }[];
  defaults?: Record<string, string>;
}) {
  if (programs.length === 0) return <p className="text-sm text-ink/70">Pick a module to choose which hours this counts toward.</p>;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {(["200HR", "300HR"] as const)
        .filter((p) => programs.includes(p))
        .map((p) => (
          <label key={p} className="flex flex-col gap-1">
            <span className="font-medium text-brand">Counts toward{programs.length > 1 ? ` (${p === "200HR" ? "200-hour" : "300-hour"})` : ""}</span>
            <select name={p === "200HR" ? "categoryId200" : "categoryId300"} defaultValue={defaults[p] ?? ""} className={field}>
              <option value="">No hours</option>
              {categories
                .filter((c) => c.program === p)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
          </label>
        ))}
    </div>
  );
}
