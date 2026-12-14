"use client";

import { useState, useTransition } from "react";
import { setModuleOpensOn } from "@/app/teach/content/actions";
import { field, secondaryButton } from "@/components/ui";

type Mod = { id: string; program: string; number: number; title: string; opens_on: string | null; lessonTitles: string[] };

function ModuleDateRow({ mod }: { mod: Mod }) {
  const [value, setValue] = useState(mod.opens_on ?? "");
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <li className="flex flex-col gap-2 border-b border-sand py-3">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-1 flex-col gap-1">
          <span className="font-medium text-brand">
            Module {mod.number}: {mod.title}
          </span>
          <input type="date" value={value} onChange={(e) => setValue(e.target.value)} className={field} aria-label={`Opens on, module ${mod.number}`} />
        </label>
        <button
          type="button"
          disabled={pending}
          className={secondaryButton}
          onClick={() =>
            startTransition(async () => {
              const r = await setModuleOpensOn(mod.id, value);
              setMsg(r.ok ? (value ? "Saved." : "Saved. Not scheduled.") : r.error);
            })
          }
        >
          Save date
        </button>
      </div>
      {msg && <p role="status" className="text-sm">{msg}</p>}
      {mod.lessonTitles.length > 0 && (
        <p className="text-sm text-ink/70">
          {mod.lessonTitles.length} item{mod.lessonTitles.length === 1 ? "" : "s"}: {mod.lessonTitles.join(" · ")}
        </p>
      )}
    </li>
  );
}

export function ModuleDates({ modules }: { modules: Mod[] }) {
  return (
    <div className="flex flex-col gap-6">
      {(["200HR", "300HR"] as const).map((p) => (
        <section key={p}>
          <h3 className="text-lg font-semibold">{p === "200HR" ? "Radiance (200HR)" : "Embodiment (300HR)"}</h3>
          <ul>
            {modules
              .filter((m) => m.program === p)
              .map((m) => (
                <ModuleDateRow key={m.id} mod={m} />
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
