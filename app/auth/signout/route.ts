import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { adminClient } from "@/lib/supabase/admin";
import { createServerClient } from "@/lib/supabase/server";
import { readViewAs, VIEW_AS_BACK_COOKIE, VIEW_AS_COOKIE } from "@/lib/view-as";

export async function POST(request: NextRequest) {
  const supabase = await createServerClient();
  // Signing out while viewing as someone ends that too.
  const jar = await cookies();
  const viewing = readViewAs(jar.get(VIEW_AS_COOKIE)?.value);
  if (viewing) {
    await adminClient()?.from("view_as_sessions").update({ ended_at: new Date().toISOString() }).eq("id", viewing.id);
    jar.delete(VIEW_AS_COOKIE);
    jar.delete(VIEW_AS_BACK_COOKIE);
  }
  await supabase.auth.signOut(viewing ? { scope: "local" } : undefined);
  return NextResponse.redirect(new URL("/", request.url), { status: 303 });
}
