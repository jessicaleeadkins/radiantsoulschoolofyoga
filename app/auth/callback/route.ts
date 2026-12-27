import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createServerClient } from "@/lib/supabase/server";

// The emailed link lands here; we swap it for a session and go to the student home.
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  const tokenHash = params.get("token_hash");
  const type = params.get("type") as EmailOtpType | null;

  const supabase = await createServerClient();
  let signedIn = false;
  if (code) {
    signedIn = !(await supabase.auth.exchangeCodeForSession(code)).error;
  } else if (tokenHash && type) {
    signedIn = !(await supabase.auth.verifyOtp({ type, token_hash: tokenHash })).error;
  }

  // A link from sendMagicLink carries the session after the "#", which only the browser can read:
  // send it on to /auth/confirm (browsers keep the "#" part across a redirect).
  if (!code && !tokenHash && !params.get("error")) {
    return NextResponse.redirect(new URL("/auth/confirm", request.url));
  }

  return NextResponse.redirect(new URL(signedIn ? "/auth/continue" : "/login?error=link", request.url));
}
