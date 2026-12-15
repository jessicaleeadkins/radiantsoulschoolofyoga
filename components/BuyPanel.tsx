"use client";

import { useId, useState, useTransition } from "react";
import { dollars, payOptions } from "@/lib/stripe-form";
import { mainButton } from "@/components/ui";

type Result = { ok: true; url: string } | { ok: false; error: string };

/**
 * Buy one class: choose live stream or in person (when offered), the price or a little more toward the scholarship,
 * then Stripe's checkout.
 */
export function BuyPanel({
  list,
  was = null,
  saleName = null,
  liveStream = true,
  inPerson = false,
  buy,
}: {
  list: number;
  /** The usual price, when a special is running. */
  was?: number | null;
  saleName?: string | null;
  liveStream?: boolean;
  inPerson?: boolean;
  buy: (attendance: "live_stream" | "in_person", amount: number) => Promise<Result>;
}) {
  const id = useId();
  const options = payOptions(list);
  const [attendance, setAttendance] = useState<"live_stream" | "in_person">(liveStream ? "live_stream" : "in_person");
  const [amount, setAmount] = useState(list);
  const [custom, setCustom] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const chosen = custom ? Math.round(Number(custom) * 100) : amount;

  function go() {
    setError(null);
    start(async () => {
      const r = await buy(attendance, chosen);
      if (r.ok) window.location.assign(r.url);
      else setError(r.error);
    });
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl bg-sand-light p-4">
      {was && was > list && (
        <p className="font-medium text-teal">
          {saleName ?? "Special"}: {dollars(list)} <s className="font-normal text-ink/50">{dollars(was)}</s>
        </p>
      )}
      {liveStream && inPerson && (
        <fieldset className="flex flex-wrap gap-2">
          <legend className="mb-1 text-sm font-medium text-brand">How you&rsquo;ll join</legend>
          {(
            [
              ["live_stream", "Live stream"],
              ["in_person", "In person"],
            ] as const
          ).map(([value, label]) => (
            <label key={value} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-sand bg-white px-4 has-[:checked]:border-brand has-[:checked]:text-brand">
              <input type="radio" name={`${id}-att`} checked={attendance === value} onChange={() => setAttendance(value)} className="accent-brand" />
              {label}
            </label>
          ))}
        </fieldset>
      )}
      <fieldset className="flex flex-wrap items-center gap-2">
        <legend className="mb-1 text-sm font-medium text-brand">Pay it forward</legend>
        {options.map((o, i) => (
          <label key={o} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-sand bg-white px-4 has-[:checked]:border-brand has-[:checked]:text-brand">
            <input
              type="radio"
              name={`${id}-amt`}
              checked={!custom && amount === o}
              onChange={() => {
                setCustom("");
                setAmount(o);
              }}
              className="accent-brand"
            />
            {dollars(o)}
            {i === 0 ? "" : ` (+${dollars(o - list)})`}
          </label>
        ))}
        <label className="flex items-center gap-1 text-sm">
          <span className="text-ink/70">Other $</span>
          <input
            inputMode="decimal"
            value={custom}
            onChange={(e) => setCustom(e.target.value.replace(/[^\d.]/g, ""))}
            className="min-h-11 w-20 rounded-xl border border-sand bg-white px-3"
            aria-label="Another amount in dollars"
          />
        </label>
      </fieldset>
      <p className="text-sm text-ink/70">Every class you buy supports the Radiant Soul scholarship fund.</p>
      {error && (
        <p role="alert" className="text-red-800">
          {error}
        </p>
      )}
      <button type="button" disabled={pending} onClick={go} className={`${mainButton} self-start`}>
        {pending ? "Opening checkout…" : `Buy · ${dollars(Number.isFinite(chosen) ? chosen : list)}`}
      </button>
    </div>
  );
}
