import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { createServerClient } from "@/lib/supabase/server";
import { readViewAs, VIEW_AS_BACK_COOKIE, VIEW_AS_COOKIE } from "@/lib/view-as";

/** Leave View as: close the session opened for them and sign the teacher back in as themselves. */
export async function POST(request: NextRequest) {
  const jar = await cookies();
  const viewing = readViewAs(jar.get(VIEW_AS_COOKIE)?.value);
  const back = jar.get(VIEW_AS_BACK_COOKIE)?.value;
  const supabase = await createServerClient();

  if (viewing) {
    await adminClient()?.from("view_as_sessions").update({ ended_at: new Date().toISOString() }).eq("id", viewing.id);
  }
  await supabase.auth.signOut({ scope: "local" });
  jar.delete(VIEW_AS_COOKIE);
  jar.delete(VIEW_AS_BACK_COOKIE);

  const { error } = back ? await supabase.auth.refreshSession({ refresh_token: back }) : { error: true };
  const to = error ? "/login" : (viewing?.back ?? "/teach");
  return NextResponse.redirect(new URL(to, request.url), { status: 303 });
}
