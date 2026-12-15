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
