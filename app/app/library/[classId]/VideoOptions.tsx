"use client";

import { useState } from "react";
import { BuyPanel } from "@/components/BuyPanel";
import { buyLibraryClass } from "@/app/app/classes/actions";
import { dollars } from "@/lib/stripe-form";

type Price = { price: number; was: number | null; name: string | null };

/** The two ways a free account can watch one video: 48 hours, or keep it. Rented already: only keeping it. */
export function VideoOptions({ id, rent, own, rented = false }: { id: string; rent: Price | null; own: Price; rented?: boolean }) {
  const [choice, setChoice] = useState<"rent" | "own" | null>(null);
  const options = [
    ...(rent && !rented ? [{ key: "rent" as const, title: "Watch for 48 hours", body: "Watch as often as you like for two days.", p: rent }] : []),
    { key: "own" as const, title: "Keep it forever", body: "Yours to watch any time, as often as you like.", p: own },
  ];
  const chosen = options.find((o) => o.key === choice);
  return (
    <div className="flex flex-col gap-3">
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-2 font-medium text-brand">{rented ? "Want to keep it?" : "How would you like to watch?"}</legend>
        {options.map((o) => (
          <label
            key={o.key}
            className="flex cursor-pointer flex-col gap-1 rounded-2xl border-2 border-sand-light bg-white p-4 has-[:checked]:border-brand"
          >
            <span className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 font-medium text-brand">
                <input type="radio" name={`watch-${id}`} checked={choice === o.key} onChange={() => setChoice(o.key)} className="accent-brand" />
                {o.title}
              </span>
              <span className="font-medium">{dollars(o.p.price)}</span>
            </span>
            <span className="text-sm text-ink/70">{o.body}</span>
          </label>
        ))}
      </fieldset>
      {chosen && (
        <BuyPanel
          key={chosen.key}
          list={chosen.p.price}
          was={chosen.p.was}
          saleName={chosen.p.name}
          buy={(_attendance, amount) => buyLibraryClass(id, amount, chosen.key)}
        />
      )}
    </div>
  );
}
