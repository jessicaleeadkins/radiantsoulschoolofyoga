// Small helpers for talking to Stripe's API without its SDK, and for showing money.

type Value = string | number | boolean | null | undefined | Value[] | { [key: string]: Value };

/** Stripe's form encoding: a[b][0][c]=1. Undefined and null are left out. */
export function formEncode(params: Record<string, Value>): string {
  const parts: string[] = [];
  const walk = (key: string, value: Value) => {
    if (value === undefined || value === null) return;
    if (Array.isArray(value)) value.forEach((v, i) => walk(`${key}[${i}]`, v));
    else if (typeof value === "object") for (const [k, v] of Object.entries(value)) walk(`${key}[${k}]`, v);
    else parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
  };
  for (const [k, v] of Object.entries(params)) walk(k, v);
  return parts.join("&");
}

export function dollars(amountCents: number): string {
  const whole = amountCents % 100 === 0;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(amountCents / 100);
}

/** A dollar amount typed by a person, in cents; null when empty or not a number. */
export function cents(typed: string): number | null {
  const cleaned = String(typed ?? "").replace(/[$,\s]/g, "");
  if (!cleaned || !/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  return Math.round(Number(cleaned) * 100);
}

/** What a live class costs: its own price, or the default for classes or workshops. */
export function listPrice(c: { kind: string; price_cents: number | null }, settings: { class_cents: number; workshop_cents: number }): number {
  if (c.price_cents !== null && c.price_cents !== undefined) return c.price_cents;
  return c.kind === "workshop" ? settings.workshop_cents : settings.class_cents;
}

/** Pay it forward: the price, then $5 and $10 more toward the scholarship. */
export function payOptions(list: number): number[] {
  return [list, list + 500, list + 1000];
}

/** An amount someone chose: at least the price, and no more than $1,000. */
export function chosenAmount(amount: number, list: number): number | null {
  if (!Number.isInteger(amount) || amount < list || amount > 100_000) return null;
  return amount;
}

type TuitionSettings = {
  ytt200_full_cents: number | null;
  ytt200_deposit_cents: number | null;
  ytt200_plan_months: number | null;
  ytt300_full_cents: number | null;
  ytt300_deposit_cents: number | null;
  ytt300_plan_months: number | null;
};

/** A training's tuition and its payment options; null while no full price is set (enrolment closed). */
export function tuition(s: TuitionSettings, program: string) {
  const p = program === "300HR" ? "300" : "200";
  const full = s[`ytt${p}_full_cents`];
  if (!full) return null;
  const deposit = s[`ytt${p}_deposit_cents`] ?? null;
  const months = s[`ytt${p}_plan_months`] ?? null;
  return {
    full,
    deposit,
    balance: deposit ? full - deposit : null,
    months,
    monthly: months ? Math.ceil(full / months) : null,
  };
}

/** What's wrong with the Stripe key in Vercel, in plain words; null when it's a secret (or restricted) key. */
export function keyProblem(key: string | undefined): string | null {
  const k = (key ?? "").trim();
  if (!k) return "Add STRIPE_SECRET_KEY and STRIPE_SYNC_SECRET in Vercel.";
  if (/^(sk|rk)_(test|live)_/.test(k)) return null;
  if (k.startsWith("pk_")) {
    const mode = k.startsWith("pk_live_") ? "live" : "test";
    return `STRIPE_SECRET_KEY in Vercel holds your publishable key (pk_${mode}_…). Replace it with the secret key, which starts with sk_${mode}_, then redeploy.`;
  }
  return "STRIPE_SECRET_KEY in Vercel doesn't look like a Stripe secret key. It should start with sk_test_ or sk_live_.";
}
