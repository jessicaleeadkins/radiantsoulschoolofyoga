"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createServerClient } from "@/lib/supabase/server";
import { isCanvaShortlink, toEmbedUrl } from "@/lib/embeds";
import { ONLY_TEACHERS, isStaffRoleName, whoAmI } from "@/lib/staff";

export type Result = { ok: true } | { ok: false; error: string };

const base = {
  moduleId: z.string().uuid("Pick a module."),
  title: z.string().trim().min(1, "Add a title.").max(200, "Please keep the title under 200 characters."),
  contentNote: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((v) => v || null),
};
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const schema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("youtube"), url: z.string().trim(), ...base }),
  z.object({ type: z.literal("canva"), url: z.string().trim(), ...base }),
  z.object({ type: z.literal("link"), url: z.string().trim().url("That doesn't look like a web link."), ...base }),
  z.object({ type: z.literal("reading"), body: z.string().trim().min(1, "Add the reading text.").max(50000), ...base }),
  z.object({
    type: z.literal("assignment"),
    instructions: z.string().trim().max(10000).default(""),
    dueOn: z
      .string()
      .optional()
      .transform((v) => (v && DATE.test(v) ? v : null)),
    ...base,
  }),
]);

/** canva.link short links redirect to the design; follow one hop and keep the clean view link. */
async function resolveCanva(url: string): Promise<string> {
  let target = url;
  if (isCanvaShortlink(url)) {
    try {
      const res = await fetch(url, { redirect: "manual" });
      target = res.headers.get("location") ?? url;
    } catch {
      return url;
    }
  }
  try {
    const u = new URL(target);
    return `${u.origin}${u.pathname}`;
  } catch {
    return target;
  }
}

export async function addContent(input: unknown): Promise<Result> {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  if (!isStaffRoleName(me?.role)) return { ok: false, error: ONLY_TEACHERS };

  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const v = parsed.data;

  if (v.type === "assignment") {
    const { data: existing } = await supabase.from("assignments").select("id").eq("module_id", v.moduleId);
    const { error } = await supabase.from("assignments").insert({
      module_id: v.moduleId,
      title: v.title,
      instructions: v.instructions,
      due_on: v.dueOn,
      sort: (existing?.length ?? 0) + 1,
    });
    if (error) return failed(error);
    revalidatePath("/teach/content");
    return { ok: true };
  }

  let url: string | null = null;
  if (v.type === "youtube") {
    if (!toEmbedUrl("youtube", v.url)) return { ok: false, error: "That doesn't look like a YouTube link." };
    url = v.url;
  } else if (v.type === "canva") {
    url = await resolveCanva(v.url);
    if (!toEmbedUrl("canva", url)) {
      return {
        ok: false,
        error: "That Canva link can't be shown here. In Canva choose Share, set it to anyone with the link can view, and copy that link.",
      };
    }
  } else if (v.type === "link") {
    url = v.url;
  }

  const { data: existing } = await supabase.from("lessons").select("id").eq("module_id", v.moduleId);
  const { error } = await supabase.from("lessons").insert({
    module_id: v.moduleId,
    title: v.title,
    kind: v.type,
    url,
    body: v.type === "reading" ? v.body : null,
    content_note: v.contentNote,
    sort: (existing?.length ?? 0) + 1,
    created_by: me!.id,
  });
  if (error) return failed(error);

  revalidatePath("/teach/content");
  return { ok: true };
}

export async function setModuleOpensOn(moduleId: string, opensOn: string): Promise<Result> {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  if (!isStaffRoleName(me?.role)) return { ok: false, error: ONLY_TEACHERS };
  if (opensOn && !DATE.test(opensOn)) return { ok: false, error: "Please pick a date." };

  const { error } = await supabase.from("modules").update({ opens_on: opensOn || null }).eq("id", moduleId);
  if (error) return failed(error);
  revalidatePath("/teach/content");
  return { ok: true };
}

function failed(error: { code?: string; message: string }): Result {
  console.error("content action failed", error.code, error.message);
  return { ok: false, error: "We couldn't save that. Please try again." };
}
