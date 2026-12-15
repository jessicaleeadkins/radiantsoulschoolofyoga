"use client";

import { useState } from "react";
import { BuyPanel } from "@/components/BuyPanel";
import { buyLibraryClass } from "@/app/app/classes/actions";
import { dollars } from "@/lib/stripe-form";
import { Icon } from "@/components/Icon";
import { secondaryButton } from "@/components/ui";

/** A members' video someone can buy on its own. */
export function LockedClass({
  id,
  title,
  minutes,
  style,
  price,
  was = null,
  saleName = null,
}: {
  id: string;
  title: string;
  minutes: number | null;
  style: string | null;
  price: number;
  was?: number | null;
  saleName?: string | null;
}) {
  const [open, setOpen] = useState(false);
  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-sand-light bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="flex items-start gap-3">
          <Icon name="lock" className="mt-1 h-4 w-4 shrink-0 text-ink/50" />
          <span>
            <span className="block font-medium text-brand">{title}</span>
            <span className="text-sm text-ink/60">{[minutes ? `${minutes} min` : null, style].filter(Boolean).join(" · ")}</span>
          </span>
        </span>
        {!open && (
          <button type="button" onClick={() => setOpen(true)} className={secondaryButton}>
            Buy · {dollars(price)}
          </button>
        )}
      </div>
      {open && <BuyPanel list={price} was={was} saleName={saleName} buy={(_attendance, amount) => buyLibraryClass(id, amount)} />}
    </li>
  );
}
