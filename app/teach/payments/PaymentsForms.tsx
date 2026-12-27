"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { finishStripeSetup, savePrices } from "./actions";
import { card, field, mainButton, secondaryButton } from "@/components/ui";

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

function Switch({ name, label, checked, hint }: { name: string; label: string; checked: boolean; hint?: string }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3">
      <input type="checkbox" name={name} defaultChecked={checked} className="mt-1 h-5 w-5 accent-brand" />
      <span>
        <span className="font-medium text-brand">{label}</span>
        {hint && <span className="block text-xs text-ink/60">{hint}</span>}
      </span>
    </label>
  );
}

function Day({ name, label, value, hint }: { name: string; label: string; value: string; hint?: string }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-sm font-medium text-brand">{label}</span>
      <input type="date" name={name} defaultValue={value} className={field} />
      {hint && <span className="text-xs text-ink/60">{hint}</span>}
    </label>
  );
}

export function PricesForm({ initial, previews }: { initial: Record<string, string>; previews: Record<string, string> }) {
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
        <Money
          name="teacherMonthly"
          label="Teacher membership, monthly"
          value={initial.teacherMonthly}
          hint="For certified teachers: the membership plus the Cue Coach. Leave empty to hide it."
        />
        <p className="font-medium sm:col-span-2">Cue Coach by Radiant Soul: the Coach on its own</p>
        <Money name="coachMonthly" label="Cue Coach, monthly" value={initial.coachMonthly} hint="Up to 10 practices a day. Leave empty to hide joining." />
        <Money name="coachYearly" label="Cue Coach, yearly (optional)" value={initial.coachYearly} hint="Leave empty to offer monthly only." />
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-brand">Members&rsquo; tuition discount</span>
          <span className="flex items-center gap-2">
            <input name="memberYttPercent" inputMode="numeric" defaultValue={initial.memberYttPercent} className={`${field} w-full`} />
            <span aria-hidden="true" className="text-ink/60">
              %
            </span>
          </span>
          <span className="text-sm text-ink/60">Off teacher training for active members, shown in their invitations. Leave empty for none.</span>
        </label>
      </fieldset>
      <fieldset className={`${card} grid gap-3 sm:grid-cols-2`}>
        <legend className="sr-only">Single classes</legend>
        <p className="font-medium sm:col-span-2">Single classes and workshops</p>
        <Money name="classPrice" label="Class" value={initial.classPrice} hint="People can choose to pay more toward the scholarship." />
        <Money name="workshopPrice" label="Workshop or masterclass" value={initial.workshopPrice} />
        <Money name="rentalPrice" label="One video, 48 hours" value={initial.rentalPrice} hint="For free accounts: watch one class video for two days." />
        <Money name="videoPrice" label="One video, to keep" value={initial.videoPrice} hint="For free accounts: unlimited watching of one class video." />
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-brand">Free classes a month, for free accounts</span>
          <input name="freeClassesPerMonth" inputMode="numeric" defaultValue={initial.freeClassesPerMonth} placeholder="e.g. 5" className={field} />
          <span className="text-xs text-ink/60">Free community classes each free account can take a month. Empty: no limit.</span>
        </label>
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
          <Money
            name={`ytt${p}PifOff`}
            label="Pay-in-full discount"
            value={initial[`ytt${p}PifOff`]}
            hint="Taken off when they pay all at once. Empty: none."
          />
          <div className="flex flex-col gap-3 rounded-xl bg-cream p-3 sm:col-span-3 sm:grid sm:grid-cols-3">
            <div className="sm:col-span-3">
              <Switch name={`ytt${p}EarlyOn`} label="Early bird on" checked={initial[`ytt${p}EarlyOn`] === "on"} hint="Turns itself off after the last day." />
            </div>
            <Money name={`ytt${p}EarlyOff`} label="Early bird: amount off" value={initial[`ytt${p}EarlyOff`]} />
            <Day name={`ytt${p}EarlyUntil`} label="Last day" value={initial[`ytt${p}EarlyUntil`]} />
          </div>
          <p className="rounded-xl bg-sand-light p-3 text-sm sm:col-span-3">{previews[p]}</p>
        </fieldset>
      ))}
      <fieldset className={`${card} grid gap-3 sm:grid-cols-3`}>
        <legend className="sr-only">Special pricing</legend>
        <p className="font-medium sm:col-span-3">Special pricing</p>
        <div className="sm:col-span-3">
          <Switch
            name="specialOn"
            label="Special pricing on"
            checked={initial.specialOn === "on"}
            hint="A percent off for a sale or promotion. If an early bird is also on, students get whichever saves them more."
          />
        </div>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-brand">Name students see</span>
          <input name="specialName" defaultValue={initial.specialName} maxLength={60} placeholder="e.g. Winter special" className={field} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-brand">Percent off</span>
          <span className="flex items-center gap-2">
            <input name="specialPercent" inputMode="numeric" defaultValue={initial.specialPercent} className={`${field} w-full`} />
            <span aria-hidden="true" className="text-ink/60">
              %
            </span>
          </span>
        </label>
        <Day name="specialUntil" label="Last day (optional)" value={initial.specialUntil} hint="Empty: runs until you turn it off." />
        <fieldset className="flex flex-col gap-1 sm:col-span-3">
          <legend className="mb-1 text-sm font-medium text-brand">Applies to</legend>
          <Switch name="specialTuition" label="Teacher training tuition" checked={initial.specialTuition === "on"} />
          <Switch name="specialClasses" label="Classes, workshops and library videos" checked={initial.specialClasses === "on"} />
        </fieldset>
      </fieldset>
      <p className="text-sm text-ink/70">
        Students keep the tuition price they saw when they asked to join, even if an offer ends before you approve them.
      </p>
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
