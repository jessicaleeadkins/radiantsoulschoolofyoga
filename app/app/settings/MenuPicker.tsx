"use client";

import { useState } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { saveMenu } from "./actions";
import { mainButton } from "@/components/ui";

export type MenuChoice = { key: string; label: string; icon: IconName; about: string };

const MAX = 4;

/** Pick which places sit in the menu after Home, and their order. Everything else waits under More. */
export function MenuPicker({
  kind,
  first,
  choices,
  initial,
  usual,
}: {
  kind: "app" | "teach";
  /** The tab that always comes first: Home or Today. */
  first: string;
  choices: MenuChoice[];
  initial: string[];
  usual: string[];
}) {
  const [picks, setPicks] = useState<string[]>(initial);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, setPending] = useState(false);
  const byKey = new Map(choices.map((c) => [c.key, c]));
  const full = picks.length >= MAX;

  function toggle(key: string) {
    setStatus(null);
    setPicks((p) => (p.includes(key) ? p.filter((k) => k !== key) : p.length >= MAX ? p : [...p, key]));
  }
  function move(i: number, by: -1 | 1) {
    setStatus(null);
    setPicks((p) => {
      const j = i + by;
      if (j < 0 || j >= p.length) return p;
      const next = [...p];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  }
  async function save(value: string[] | null) {
    setPending(true);
    setStatus(null);
    const r = await saveMenu(kind, value);
    setPending(false);
    if (r.ok) {
      if (value === null) setPicks(usual);
      setStatus({ ok: true, text: "Menu saved" });
    } else setStatus({ ok: false, text: r.error });
  }

  const left = choices.filter((c) => !picks.includes(c.key));
  return (
    <div className="flex flex-col gap-4">
      {/* A preview of the phone menu. */}
      <div aria-hidden="true" className="flex justify-around rounded-2xl bg-sand-light p-2 text-xs text-ink/70">
        {[first, ...picks.map((k) => byKey.get(k)?.label ?? k)].map((label, i) => (
          <span key={`${label}-${i}`} className={`flex-1 rounded-xl py-2 text-center ${i === 0 ? "text-brand" : ""}`}>
            {label}
          </span>
        ))}
      </div>

      <div>
        <p className="mb-2 text-sm font-medium text-brand">
          In your menu, after {first} ({picks.length} of {MAX})
        </p>
        {picks.length === 0 ? (
          <p className="text-sm text-ink/60">Only {first} for now. Add places below.</p>
        ) : (
          <ol className="flex flex-col gap-1">
            {picks.map((key, i) => {
              const c = byKey.get(key);
              if (!c) return null;
              return (
                <li key={key} className="flex items-center gap-2 rounded-xl bg-sand-light px-3 py-2">
                  <Icon name={c.icon} className="h-5 w-5 shrink-0 text-brand" />
                  <span className="min-w-0 flex-1">{c.label}</span>
                  <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${c.label} earlier`} className="h-10 w-10 rounded-full disabled:opacity-30">
                    ↑
                  </button>
                  <button
                    type="button"
                    onClick={() => move(i, 1)}
                    disabled={i === picks.length - 1}
                    aria-label={`Move ${c.label} later`}
                    className="h-10 w-10 rounded-full disabled:opacity-30"
                  >
                    ↓
                  </button>
                  <button type="button" onClick={() => toggle(key)} aria-label={`Take ${c.label} out of the menu`} className="h-10 w-10 rounded-full">
                    <Icon name="x" className="mx-auto h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      {left.length > 0 && (
        <div>
          <p className="mb-2 text-sm font-medium text-brand">Under More</p>
          <ul className="flex flex-col gap-1">
            {left.map((c) => (
              <li key={c.key} className="flex items-center gap-3 rounded-xl px-3 py-2 ring-1 ring-sand-light">
                <Icon name={c.icon} className="h-5 w-5 shrink-0 text-ink/50" />
                <span className="min-w-0 flex-1">
                  <span className="block">{c.label}</span>
                  <span className="block text-sm text-ink/60">{c.about}</span>
                </span>
                <button
                  type="button"
                  onClick={() => toggle(c.key)}
                  className="min-h-10 rounded-full border border-sand px-4 text-sm font-medium text-brand hover:border-brand"
                  aria-label={`Add ${c.label} to the menu`}
                >
                  {full ? "Menu full" : "Add"}
                </button>
              </li>
            ))}
          </ul>
          {full && <p className="mt-2 text-sm text-ink/60">Your menu holds four places after {first}. Take one out to add another.</p>}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => save(picks)} disabled={pending} className={mainButton}>
          {pending ? "Saving…" : "Save menu"}
        </button>
        <button type="button" onClick={() => save(null)} disabled={pending} className="text-sm text-brand underline underline-offset-4">
          Use the usual menu
        </button>
        {status && (
          <span role="status" className={`text-sm ${status.ok ? "text-teal" : "text-red-800"}`}>
            {status.text}
          </span>
        )}
      </div>
    </div>
  );
}
