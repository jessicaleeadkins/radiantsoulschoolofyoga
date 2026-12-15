"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { payEnrolment, requestEnrolment } from "./actions";
import { dollars } from "@/lib/stripe-form";
import { TUITION_GIFTS } from "@/lib/pricing";
import { field, mainButton } from "@/components/ui";

type Plan = { value: string; label: string; was: number | null; note: string | null };
type Option = {
  program: string;
  name: string;
  plans: Plan[];
  cohorts: { id: string; name: string }[];
};

const choice = "flex min-h-12 cursor-pointer items-start gap-3 rounded-xl border border-sand bg-white p-3 has-[:checked]:border-brand has-[:checked]:bg-sand-light";

export function EnrolForm({ options }: { options: Option[] }) {
  const router = useRouter();
  const [program, setProgram] = useState(options[0]?.program ?? "");
  const [plan, setPlan] = useState("full");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const o = options.find((x) => x.program === program) ?? options[0];

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setMessage(null);
    start(async () => {
      const r = await requestEnrolment({ program, plan, cohortId: String(data.cohortId ?? ""), note: String(data.note ?? "") });
      if (r.ok) router.refresh();
      else setMessage({ ok: false, text: r.error });
    });
  }

  if (!o) return null;
  const plans = o.plans;

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      {options.length > 1 && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium text-brand">Training</legend>
          {options.map((x) => (
            <label key={x.program} className={choice}>
              <input type="radio" name="program" checked={program === x.program} onChange={() => { setProgram(x.program); setPlan("full"); }} className="mt-1 h-5 w-5 accent-brand" />
              <span>{x.name}</span>
            </label>
          ))}
        </fieldset>
      )}
      {o.cohorts.length > 0 && (
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-brand">Cohort</span>
          <select name="cohortId" key={o.program} className={field}>
            {o.cohorts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium text-brand">How you&rsquo;d like to pay</legend>
        {plans.map((p) => (
          <label key={p.value} className={choice}>
            <input type="radio" name="plan" checked={plan === p.value} onChange={() => setPlan(p.value)} className="mt-1 h-5 w-5 accent-brand" />
            <span>
              {p.label}
              {p.was && (
                <>
                  {" "}
                  <s className="text-ink/50">{dollars(p.was)}</s>
                </>
              )}
              {p.note && <span className="block text-sm text-teal">{p.note}</span>}
            </span>
          </label>
        ))}
      </fieldset>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium text-brand">Anything you&rsquo;d like us to know (optional)</span>
        <textarea name="note" rows={3} maxLength={2000} className={`${field} py-3`} />
      </label>
      <p className="text-sm text-ink/70">Nothing is charged now. You&rsquo;ll pay once your request is approved. Tuition helps fund our scholarships.</p>
      {message && (
        <p role="alert" className="text-red-800">
          {message.text}
        </p>
      )}
      <button type="submit" disabled={pending} className={`${mainButton} self-start`}>
        {pending ? "Sending…" : "Ask to join"}
      </button>
    </form>
  );
}

/** Pay toward tuition. A one-time payment can add a scholarship gift (pay it forward). */
export function PayButton({ enrolmentId, label, amount, gifts = false }: { enrolmentId: string; label: string; amount?: number; gifts?: boolean }) {
  const [error, setError] = useState<string | null>(null);
  const [gift, setGift] = useState(0);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-3">
      {gifts && (
        <fieldset className="flex flex-wrap items-center gap-2">
          <legend className="mb-1 text-sm font-medium text-brand">Pay it forward (optional)</legend>
          {TUITION_GIFTS.map((g) => (
            <label
              key={g}
              className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-sand bg-white px-4 has-[:checked]:border-brand has-[:checked]:text-brand"
            >
              <input type="radio" name={`gift-${enrolmentId}`} checked={gift === g} onChange={() => setGift(g)} className="accent-brand" />
              {g === 0 ? "No gift" : `+${dollars(g)}`}
            </label>
          ))}
          <span className="w-full text-sm text-ink/70">A gift on top of your tuition goes to the Radiant Soul scholarship fund.</span>
        </fieldset>
      )}
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError(null);
            const r = await payEnrolment(enrolmentId, gifts ? gift : 0);
            if (r.ok) window.location.assign(r.url);
            else setError(r.error);
          })
        }
        className={`${mainButton} self-start`}
      >
        {pending ? "Opening checkout…" : gift && amount ? `${label} + ${dollars(gift)} gift (${dollars(amount + gift)})` : label}
      </button>
      {error && (
        <p role="alert" className="text-red-800">
          {error}
        </p>
      )}
    </div>
  );
}
