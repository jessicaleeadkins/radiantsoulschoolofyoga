import { NextResponse, type NextRequest } from "next/server";
import { NEXT_COOKIE, safeNext } from "@/lib/next-path";

// After signing in from an emailed link: the page they signed up for (such as the Cue Coach), or Home.
export async function GET(request: NextRequest) {
  const to = safeNext(request.cookies.get(NEXT_COOKIE)?.value);
  const response = NextResponse.redirect(new URL(to, request.url));
  response.cookies.delete(NEXT_COOKIE);
  return response;
}
