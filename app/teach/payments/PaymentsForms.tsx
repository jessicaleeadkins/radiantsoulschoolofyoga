"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { finishStripeSetup, savePrices } from "./actions";
import { card, field, mainButton, secondaryButton } from "@/components/ui";
import { dollars } from "@/lib/stripe-form";

type Message = { ok: boolean; text: string } | null;

function Note({ message }: { message: Message }) {
  if (!message) return null;
  return (
    <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-teal" : "text-red-800"}>
      {message.text}
    </p>
  );
}

function Money({ name, label, value, hint }: { name: string; label: string; value: string; hint?: string }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-sm font-medium text-brand">{label}</span>
      <span className="flex items-center gap-2">
        <span aria-hidden="true" className="text-ink/60">
          $
        </span>
        <input name={name} inputMode="decimal" defaultValue={value} className={`${field} w-full`} />
      </span>
      {hint && <span className="text-xs text-ink/60">{hint}</span>}
    </label>
  );
}

export function PricesForm({ initial }: { initial: Record<string, string> }) {
  const router = useRouter();
  const [message, setMessage] = useState<Message>(null);
  const [pending, start] = useTransition();
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    start(async () => {
      const r = await savePrices(data);
      setMessage(r.ok ? { ok: true, text: "Prices saved." } : { ok: false, text: r.error });
      if (r.ok) router.refresh();
    });
  }
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <fieldset className={`${card} grid gap-3 sm:grid-cols-2`}>
        <legend className="sr-only">Membership</legend>
        <p className="font-medium sm:col-span-2">Membership: live stream, library and Community</p>
        <Money name="membershipMonthly" label="Monthly" value={initial.membershipMonthly} />
        <Money name="membershipYearly" label="Yearly (optional)" value={initial.membershipYearly} hint="Leave empty to offer monthly only." />
      </fieldset>
      <fieldset className={`${card} grid gap-3 sm:grid-cols-2`}>
        <legend className="sr-only">Single classes</legend>
        <p className="font-medium sm:col-span-2">Single classes and workshops</p>
        <Money name="classPrice" label="Class" value={initial.classPrice} hint="People can choose to pay more toward the scholarship." />
        <Money name="workshopPrice" label="Workshop or masterclass" value={initial.workshopPrice} />
      </fieldset>
      {(["200", "300"] as const).map((p) => (
        <fieldset key={p} className={`${card} grid gap-3 sm:grid-cols-3`}>
          <legend className="sr-only">{p}HR tuition</legend>
          <p className="font-medium sm:col-span-3">{p === "200" ? "Radiance (200HR) tuition" : "Embodiment (300HR) tuition"}</p>
          <Money name={`ytt${p}Full`} label="Full price" value={initial[`ytt${p}Full`]} hint="Empty: enrolment stays closed." />
          <Money name={`ytt${p}Deposit`} label="Deposit" value={initial[`ytt${p}Deposit`]} hint="Empty: no deposit option." />
          <label className="flex flex-col gap-1">
            <span className="text-sm font-medium text-brand">Monthly payments</span>
            <input name={`ytt${p}Months`} inputMode="numeric" defaultValue={initial[`ytt${p}Months`]} placeholder="e.g. 6" className={field} />
            <span className="text-xs text-ink/60">2 to 24. Empty: no payment plan.</span>
          </label>
          <PlanPreview full={initial[`ytt${p}Full`]} deposit={initial[`ytt${p}Deposit`]} months={initial[`ytt${p}Months`]} />
        </fieldset>
      ))}
      <Note message={message} />
      <button type="submit" disabled={pending} className={`${mainButton} self-start`}>
        {pending ? "Saving…" : "Save prices"}
      </button>
    </form>
  );
}

export function SetupButton() {
  const router = useRouter();
  const [message, setMessage] = useState<Message>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-2">
      <p className="text-ink/70">One more step: let Stripe tell the app when someone pays or cancels, and set up the page where members manage their plan.</p>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await finishStripeSetup();
            setMessage(r.ok ? { ok: true, text: "Stripe setup is finished." } : { ok: false, text: r.error });
            if (r.ok) router.refresh();
          })
        }
        className={`${secondaryButton} self-start`}
      >
        {pending ? "Setting up…" : "Finish Stripe setup"}
      </button>
      <Note message={message} />
    </div>
  );
}

/** What students will see for the saved tuition. */
function PlanPreview({ full, deposit, months }: { full: string; deposit: string; months: string }) {
  const f = Math.round(Number(full) * 100);
  if (!f) return <p className="text-sm text-ink/60 sm:col-span-3">Enrolment is closed until you set a full price.</p>;
  const d = Math.round(Number(deposit) * 100);
  const m = Number(months);
  const options = [`Pay in full: ${dollars(f)}`];
  if (d && d < f) options.push(`Deposit ${dollars(d)}, then ${dollars(f - d)}`);
  if (m >= 2) options.push(`${m} payments of ${dollars(Math.ceil(f / m))}`);
  return <p className="rounded-xl bg-cream p-3 text-sm sm:col-span-3">Students can choose: {options.join(" · ")}</p>;
}
