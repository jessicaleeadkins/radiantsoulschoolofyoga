"use server";

import { createServerClient } from "@/lib/supabase/server";
import { parseEmail } from "@/lib/routes";

export type SignInResult = { ok: true } | { ok: false; error: string };

export async function sendSignInLink(formData: FormData): Promise<SignInResult> {
  const parsed = parseEmail(formData.get("email"));
  if (!parsed.ok) return parsed;

  const supabase = await createServerClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.email,
    options: { emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/callback` },
  });
  if (error) return { ok: false, error: "We couldn't send your link. Please try again in a minute." };
  return { ok: true };
}
