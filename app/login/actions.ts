"use server";

import { createServerClient } from "@/lib/supabase/server";
import { INVALID_EMAIL, isValidEmail } from "@/lib/email";
import { siteUrl } from "@/lib/site";

export type SignInResult = { ok: true } | { ok: false; error: string };

export async function sendSignInLink(formData: FormData): Promise<SignInResult> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!isValidEmail(email)) return { ok: false, error: INVALID_EMAIL };

  const supabase = await createServerClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${siteUrl()}/auth/callback` },
  });
  if (error) {
    console.error("sendSignInLink failed", error.status, error.message);
    return { ok: false, error: "We couldn't send the link. Please try again in a minute." };
  }
  return { ok: true };
}
