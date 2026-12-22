"use server";

import { revalidatePath } from "next/cache";
import { createServerClient } from "@/lib/supabase/server";
import { isStaffRoleName, whoAmI, ONLY_TEACHERS } from "@/lib/staff";
import { READING_KINDS, safeLink } from "@/lib/readings";

type Result = { ok: true } | { ok: false; error: string };
const TRY_AGAIN = "We couldn't save that. Please try again.";

function refresh() {
  revalidatePath("/teach/reading");
  revalidatePath("/app/reading");
  revalidatePath("/app/training", "layout");
}

/** Reads and checks the reading form. Returns the row to save, or what to fix. */
function readForm(data: Record<string, unknown>): { ok: true; row: Record<string, unknown> } | { ok: false; error: string } {
  const text = (k: string) => (typeof data[k] === "string" ? (data[k] as string).trim() : "");
  const title = text("title");
  if (!title) return { ok: false, error: "Add a title." };
  if (title.length > 200) return { ok: false, error: "Keep the title under 200 characters." };
  const rawUrl = text("url");
  const url = rawUrl ? safeLink(rawUrl) : null;
  if (rawUrl && !url) return { ok: false, error: "The link should start with https://" };
  const kind = text("kind");
  if (!READING_KINDS.some((k) => k.value === kind)) return { ok: false, error: "Choose what kind of reading this is." };
  const programs = Object.keys(data)
    .filter((k) => data[k] === "on" && /^program_[A-Z0-9][A-Z0-9-]{1,23}$/.test(k))
    .map((k) => k.slice("program_".length));
  if (programs.length === 0) return { ok: false, error: "Choose at least one training." };
  const note = text("note");
  if (note.length > 1000) return { ok: false, error: "Keep the note under 1,000 characters." };
  const sort = Number.parseInt(text("sort") || "0", 10);
  return {
    ok: true,
    row: {
      title,
      author: text("author").slice(0, 200) || null,
      url,
      kind,
      programs,
      module_id: text("moduleId") || null,
      note: note || null,
      sort: Number.isFinite(sort) ? sort : 0,
    },
  };
}

export async function addReading(data: Record<string, unknown>): Promise<Result> {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  if (!me || !isStaffRoleName(me.role)) return { ok: false, error: ONLY_TEACHERS };
  const form = readForm(data);
  if (!form.ok) return form;
  const { error } = await supabase.from("readings").insert(form.row as never);
  if (error) {
    console.error("addReading failed", error.code, error.message);
    return { ok: false, error: TRY_AGAIN };
  }
  refresh();
  return { ok: true };
}

export async function updateReading(id: string, data: Record<string, unknown>): Promise<Result> {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  if (!me || !isStaffRoleName(me.role)) return { ok: false, error: ONLY_TEACHERS };
  const form = readForm(data);
  if (!form.ok) return form;
  const { error } = await supabase.from("readings").update(form.row as never).eq("id", String(id));
  if (error) {
    console.error("updateReading failed", error.code, error.message);
    return { ok: false, error: TRY_AGAIN };
  }
  refresh();
  return { ok: true };
}

export async function setReadingPublished(id: string, published: boolean): Promise<Result> {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  if (!me || !isStaffRoleName(me.role)) return { ok: false, error: ONLY_TEACHERS };
  const { error } = await supabase.from("readings").update({ published: Boolean(published) }).eq("id", String(id));
  if (error) {
    console.error("setReadingPublished failed", error.code, error.message);
    return { ok: false, error: TRY_AGAIN };
  }
  refresh();
  return { ok: true };
}

export async function deleteReading(id: string): Promise<Result> {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  if (!me || !isStaffRoleName(me.role)) return { ok: false, error: ONLY_TEACHERS };
  const { error } = await supabase.from("readings").delete().eq("id", String(id));
  if (error) {
    console.error("deleteReading failed", error.code, error.message);
    return { ok: false, error: "We couldn't remove that. Please try again." };
  }
  refresh();
  return { ok: true };
}
