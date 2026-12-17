import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Open a reading: note today as a study day, then go to the reading itself. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const back = new URL("/app/reading", request.url);
  if (!UUID.test(id)) return NextResponse.redirect(back);
  const supabase = await createServerClient();
  const { data: reading } = await supabase.from("readings").select("id, url").eq("id", id).maybeSingle();
  if (!reading?.url) return NextResponse.redirect(back);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) {
    // Once a day per reading; a repeat (or View as) is simply not recorded.
    await supabase.from("reading_opens").insert({ user_id: user.id, reading_id: reading.id });
  }
  return NextResponse.redirect(reading.url);
}
