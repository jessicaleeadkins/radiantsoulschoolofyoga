// Stripe's REST API, called from the server only. The secret key never reaches the browser.
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { formEncode, keyProblem } from "@/lib/stripe-form";

export class StripeError extends Error {}

export function stripeReady(): boolean {
  return keyProblem(process.env.STRIPE_SECRET_KEY) === null;
}

/** Why Stripe isn't ready, for the Payments page; null when it is. */
export function stripeKeyProblem(): string | null {
  return keyProblem(process.env.STRIPE_SECRET_KEY);
}

export function stripeTestMode(): boolean {
  return (process.env.STRIPE_SECRET_KEY ?? "").startsWith("sk_test_") || (process.env.STRIPE_SECRET_KEY ?? "").startsWith("rk_test_");
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Params = Record<string, any>;

export async function stripe<T = Record<string, unknown>>(path: string, params: Params = {}, method: "GET" | "POST" | "DELETE" = "POST"): Promise<T> {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key || keyProblem(key)) throw new StripeError(keyProblem(key) ?? "Stripe isn't connected yet.");
  const query = formEncode(params);
  const url = `https://api.stripe.com/v1/${path}${method === "GET" && query ? `?${query}` : ""}`;
  const res = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: method === "GET" ? undefined : query,
    cache: "no-store",
  });
  const json = (await res.json()) as T & { error?: { message?: string } };
  if (!res.ok) throw new StripeError(json.error?.message ?? `Stripe answered ${res.status}`);
  return json;
}

/** A database client with no user session, for recording what Stripe confirmed (the functions check the server's secret). */
export function syncClient() {
  return createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

export function syncSecret(): string {
  return process.env.STRIPE_SYNC_SECRET ?? "";
}
