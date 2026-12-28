import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@/lib/supabase/server";
import { NEXT_COOKIE, landingFor, safeNext } from "@/lib/next-path";

// After signing in from an emailed link: the page they asked for on this device, or the one their account was
// made for (the Cue Coach, even when the link opens on another device), or Home.
export async function GET(request: NextRequest) {
  const asked = request.cookies.get(NEXT_COOKIE)?.value;
  let to = safeNext(asked);
  if (!asked) {
    const {
      data: { user },
    } = await (await createServerClient()).auth.getUser();
    to = landingFor(user?.user_metadata);
  }
  const response = NextResponse.redirect(new URL(to, request.url));
  response.cookies.delete(NEXT_COOKIE);
  return response;
}
