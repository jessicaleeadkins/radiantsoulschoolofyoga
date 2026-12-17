import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isProtectedPath } from "@/lib/auth-paths";
import { readViewAs, VIEW_AS_ALLOWED_POSTS, VIEW_AS_BLOCKED_HEADER, VIEW_AS_COOKIE } from "@/lib/view-as";

// Refreshes the Supabase session cookie on every request and keeps signed-out people out of /app and /teach.
export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  // Do not put code between createServerClient and getUser: it can sign people out at random.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Viewing as a real person: every page works, but nothing is saved to their account. The database refuses
  // these writes too; this stops them early and lets the page say so.
  if (request.method !== "GET" && request.method !== "HEAD" && !VIEW_AS_ALLOWED_POSTS.includes(request.nextUrl.pathname)) {
    if (user && readViewAs(request.cookies.get(VIEW_AS_COOKIE)?.value, user.id)?.readOnly) {
      return new NextResponse("View as is read-only: nothing was saved.", { status: 403, headers: { [VIEW_AS_BLOCKED_HEADER]: "read-only" } });
    }
  }

  if (!user && isProtectedPath(request.nextUrl.pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    const redirect = NextResponse.redirect(url);
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
