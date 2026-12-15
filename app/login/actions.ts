"use server";

import { createServerClient } from "@/lib/supabase/server";
import { INVALID_EMAIL, isValidEmail } from "@/lib/email";
import { sendMagicLink } from "@/lib/magicLink";

export type SignInResult = { ok: true; pending: boolean } | { ok: false; error: string };

/**
 * Approved people (and everyone who already has an account) get a sign-in link.
 * Anyone else is noted as a request for an admin to approve, and no email is sent.
 */
export async function sendSignInLink(formData: FormData): Promise<SignInResult> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!isValidEmail(email)) return { ok: false, error: INVALID_EMAIL };

  const supabase = await createServerClient();
  const { data: gate, error } = await supabase.rpc("sign_in_gate", { p_email: email });
  if (error) {
    console.error("sign_in_gate failed", error.code, error.message);
    return { ok: false, error: "We couldn't send the link. Please try again in a minute." };
  }
  if (gate === "invalid") return { ok: false, error: INVALID_EMAIL };
  if (gate !== "ok") return { ok: true, pending: true };

  const sent = await sendMagicLink(email);
  return sent.ok ? { ok: true, pending: false } : sent;
}

/** Lets someone waiting for approval tell us who they are. */
export async function requestAccessName(email: string, name: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const e = String(email ?? "").trim().toLowerCase();
  const n = String(name ?? "").trim().slice(0, 120);
  if (!isValidEmail(e) || !n) return { ok: false, error: "Please add your name." };
  const supabase = await createServerClient();
  const { error } = await supabase.rpc("sign_in_gate", { p_email: e, p_name: n });
  if (error) return { ok: false, error: "We couldn't save that. Please try again." };
  return { ok: true };
}
