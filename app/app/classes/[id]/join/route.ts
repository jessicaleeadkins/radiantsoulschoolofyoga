import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Opens a class's live stream, noting that this person joined it (for class streaks). */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const back = new URL("/app/classes", request.url);
  if (!UUID.test(id)) return NextResponse.redirect(back);
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(new URL("/login", request.url));
  // Row-level security returns the link only to people who may join this class.
  let { data: link } = await supabase.from("live_class_links").select("join_url").eq("class_id", id).maybeSingle();
  if (!link) {
    // A free community class: joining takes one of this month's free classes, if any are left.
    const { data: status, error: claimError } = await supabase.rpc("claim_free_class", { p_class: id });
    if (claimError) console.error("free class claim failed", claimError.code, claimError.message);
    if (status === "limit") return NextResponse.redirect(new URL(`/app/classes?limit=${id}#class-${id}`, request.url));
    if (status === "claimed") ({ data: link } = await supabase.from("live_class_links").select("join_url").eq("class_id", id).maybeSingle());
  }
  if (!link?.join_url || !/^https?:\/\//i.test(link.join_url)) return NextResponse.redirect(back);
  // Counted only around class time; joining twice, or early, is fine.
  const { error } = await supabase.from("class_attendance").insert({ class_id: id, user_id: user.id });
  if (error && error.code !== "23505" && error.code !== "42501") console.error("class join not recorded", error.code, error.message);
  return NextResponse.redirect(link.join_url);
}
