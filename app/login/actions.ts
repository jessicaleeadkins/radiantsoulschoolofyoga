"use server";

import { createServerClient } from "@/lib/supabase/server";
import { INVALID_EMAIL, isValidEmail } from "@/lib/email";
import { sendMagicLink, sendPasswordResetEmail } from "@/lib/magicLink";
import { cookies } from "next/headers";
import { NEXT_COOKIE, safeNext } from "@/lib/next-path";

const ACCOUNT_OFF = "This account is turned off. If you think that's a mistake, please contact the school.";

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
  if (gate === "off") return { ok: false, error: ACCOUNT_OFF };
  if (gate !== "ok") return { ok: true, pending: true };

  const sent = await sendMagicLink(email);
  if (sent.ok) await rememberNext(formData);
  return sent.ok ? { ok: true, pending: false } : sent;
}

/** Where the emailed link should land on this device, such as the Cue Coach. */
async function rememberNext(formData: FormData) {
  const next = safeNext(String(formData.get("next") ?? ""));
  if (next !== "/app") {
    (await cookies()).set(NEXT_COOKIE, next, { httpOnly: true, sameSite: "lax", secure: true, path: "/", maxAge: 60 * 60 * 24 });
  }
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

/** Signs in with a password, for people who set one in Settings. */
export async function signInWithPassword(formData: FormData): Promise<{ ok: true } | { ok: false; error: string }> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!isValidEmail(email)) return { ok: false, error: INVALID_EMAIL };
  if (!password) return { ok: false, error: "Please enter your password." };
  const supabase = await createServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (error.code === "user_banned") return { ok: false, error: ACCOUNT_OFF };
    if (error.code !== "invalid_credentials") console.error("signInWithPassword failed", error.code, error.message);
    return { ok: false, error: "That email and password don't match. Try again, or email yourself a sign-in link." };
  }
  return { ok: true };
}

/** Emails a link to choose a new password. Says the same whether or not the address has an account. */
export async function resetPassword(raw: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const email = String(raw ?? "").trim().toLowerCase();
  if (!isValidEmail(email)) return { ok: false, error: INVALID_EMAIL };
  return sendPasswordResetEmail(email);
}

/** Makes a free account: anyone can register, and gets a sign-in link straight away. */
export async function registerAccount(formData: FormData): Promise<SignInResult> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const name = String(formData.get("name") ?? "").trim().slice(0, 120);
  if (!name) return { ok: false, error: "Please add your name." };
  if (!isValidEmail(email)) return { ok: false, error: INVALID_EMAIL };

  const supabase = await createServerClient();
  const { data: gate, error } = await supabase.rpc("sign_in_gate", { p_email: email, p_name: name });
  if (error) {
    console.error("sign_in_gate failed", error.code, error.message);
    return { ok: false, error: "We couldn't make your account. Please try again in a minute." };
  }
  if (gate === "invalid") return { ok: false, error: INVALID_EMAIL };
  if (gate === "off") return { ok: false, error: ACCOUNT_OFF };
  if (gate !== "ok") return { ok: false, error: "We can't make an account for that email. If you think that's a mistake, please contact the school." };

  // Signing up for the Cue Coach: the account remembers it, so the link opens the Coach on any device.
  const coach = safeNext(String(formData.get("next") ?? "")) === "/app/coach";
  const sent = coach ? await sendMagicLink(email, name, { signup_for: "cue-coach" }) : await sendMagicLink(email, name);
  if (sent.ok) await rememberNext(formData);
  return sent.ok ? { ok: true, pending: false } : sent;
}
