"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { createServerClient } from "@/lib/supabase/server";
import { ONLY_ADMINS, whoAmI } from "@/lib/staff";
import { ALL_SECTIONS } from "@/lib/sections";

type Result = { ok: true } | { ok: false; error: string };
const SAVE_FAILED: Result = { ok: false, error: "We couldn't save that. Please try again." };

async function asAdmin() {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  return { supabase, admin: me?.role === "admin" };
}

function refresh() {
  revalidatePath("/teach/roles");
  revalidatePath("/teach/users", "layout");
  // Everyone's tabs may change.
  revalidatePath("/", "layout");
}

/** Turn one section on or off for a role. Admins always see everything. */
export async function setSectionAccess(roleKey: string, section: string, on: boolean): Promise<Result> {
  const { supabase, admin } = await asAdmin();
  if (!admin) return { ok: false, error: ONLY_ADMINS };
  if (roleKey === "admin") return { ok: false, error: "Admins always see everything." };
  if (!ALL_SECTIONS.includes(section)) return { ok: false, error: "We don't know that section." };
  const { error } = on
    ? await supabase.from("section_access").upsert({ role_key: roleKey, section }, { onConflict: "role_key,section" })
    : await supabase.from("section_access").delete().eq("role_key", roleKey).eq("section", section);
  if (error) {
    console.error("setSectionAccess failed", error.message);
    return SAVE_FAILED;
  }
  refresh();
  return { ok: true };
}

async function nameProblem(supabase: Awaited<ReturnType<typeof createServerClient>>, name: string, except?: string) {
  if (!name) return "Please give the role a name.";
  if (name.length > 40) return "Please keep the name to 40 characters.";
  const { data: roles } = await supabase.from("access_roles").select("key, name");
  if ((roles ?? []).some((r) => r.key !== except && r.name.trim().toLowerCase() === name.toLowerCase())) return "There's already a role with that name.";
  return null;
}

/** A new custom role, starting with the sections of an existing role (or none). */
export async function createRole(input: { name: string; startFrom: string }): Promise<Result> {
  const { supabase, admin } = await asAdmin();
  if (!admin) return { ok: false, error: ONLY_ADMINS };
  const name = String(input.name ?? "").trim();
  const problem = await nameProblem(supabase, name);
  if (problem) return { ok: false, error: problem };

  const key = `c_${randomBytes(6).toString("hex")}`;
  const { error } = await supabase.from("access_roles").insert({ key, name });
  if (error) {
    console.error("createRole failed", error.message);
    return SAVE_FAILED;
  }
  if (input.startFrom) {
    const { data: from } = await supabase.from("section_access").select("section").eq("role_key", input.startFrom);
    const sections = (from ?? []).map((r) => ({ role_key: key, section: r.section }));
    if (sections.length) {
      const copied = await supabase.from("section_access").insert(sections);
      if (copied.error) console.error("createRole: copying sections failed", copied.error.message);
    }
  }
  refresh();
  return { ok: true };
}

export async function renameRole(key: string, typed: string): Promise<Result> {
  const { supabase, admin } = await asAdmin();
  if (!admin) return { ok: false, error: ONLY_ADMINS };
  const { data: role } = await supabase.from("access_roles").select("key, built_in").eq("key", key).maybeSingle();
  if (!role) return { ok: false, error: "We couldn't find that role." };
  if (role.built_in) return { ok: false, error: "Built-in roles keep their names." };
  const name = String(typed ?? "").trim();
  const problem = await nameProblem(supabase, name, key);
  if (problem) return { ok: false, error: problem };
  const { error } = await supabase.from("access_roles").update({ name }).eq("key", key);
  if (error) return SAVE_FAILED;
  refresh();
  return { ok: true };
}

/** Delete a custom role. Its people go back to the role their account gives them. */
export async function deleteRole(key: string): Promise<Result> {
  const { supabase, admin } = await asAdmin();
  if (!admin) return { ok: false, error: ONLY_ADMINS };
  const { data: role } = await supabase.from("access_roles").select("key, built_in").eq("key", key).maybeSingle();
  if (!role) return { ok: false, error: "We couldn't find that role." };
  if (role.built_in) return { ok: false, error: "Built-in roles can't be deleted." };
  const { error } = await supabase.from("access_roles").delete().eq("key", key);
  if (error) {
    console.error("deleteRole failed", error.message);
    return SAVE_FAILED;
  }
  refresh();
  return { ok: true };
}

/** Put someone in a custom role, or (empty) back on the role their account gives them. */
export async function setPersonRole(userId: string, key: string): Promise<Result> {
  const { supabase, admin } = await asAdmin();
  if (!admin) return { ok: false, error: ONLY_ADMINS };
  const { data: person } = await supabase.from("profiles").select("id, role").eq("id", userId).maybeSingle();
  if (!person) return { ok: false, error: "We couldn't find that person." };
  if (key) {
    if (person.role === "admin") return { ok: false, error: "Admins always see everything." };
    const { data: role } = await supabase.from("access_roles").select("key, built_in").eq("key", key).maybeSingle();
    if (!role || role.built_in) return { ok: false, error: "Please pick a custom role." };
  }
  const { error } = await supabase.from("profiles").update({ custom_role: key || null }).eq("id", userId);
  if (error) {
    console.error("setPersonRole failed", error.message);
    return SAVE_FAILED;
  }
  refresh();
  return { ok: true };
}
