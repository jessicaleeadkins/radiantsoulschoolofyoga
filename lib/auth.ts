import { cache } from "react";
import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import type { Tables } from "@/lib/database.types";

export { isProtectedPath } from "@/lib/auth-paths";

export type Profile = Tables<"profiles">;

export function isStaffRole(role: Profile["role"] | null | undefined): boolean {
  return role === "teacher" || role === "admin";
}

/** The signed-in person's profile, or null. Cached for one request. */
export const getProfile = cache(async (): Promise<Profile | null> => {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from("profiles").select("*").eq("id", user.id).single();
  return data ?? null;
});

/** Redirects to /login when signed out, and to /account-off when an admin turned the account off. */
export async function requireProfile(): Promise<Profile> {
  const profile = await getProfile();
  if (!profile) redirect("/login");
  if (profile.disabled_at) redirect("/account-off");
  return profile;
}

/** Redirects to /app when the person is not a teacher or admin. */
export async function requireStaff(): Promise<Profile> {
  const profile = await requireProfile();
  if (!isStaffRole(profile.role)) redirect("/app");
  return profile;
}

/** Redirects to /teach when the person is not an admin. */
export async function requireAdmin(): Promise<Profile> {
  const profile = await requireStaff();
  if (profile.role !== "admin") redirect("/teach");
  return profile;
}

/** The sections the signed-in person's role sees (Teach → People → Roles). Cached for one request. */
export const getSections = cache(async (): Promise<string[]> => {
  const supabase = await createServerClient();
  const { data, error } = await supabase.rpc("my_sections");
  if (error) {
    console.error("my_sections failed", error.message);
    return [];
  }
  return (data as string[] | null) ?? [];
});

/** Redirects home when this person's role doesn't include the section. */
export async function requireSection(section: string): Promise<Profile> {
  const profile = await requireProfile();
  const sections = await getSections();
  if (profile.role !== "admin" && !sections.includes(section)) redirect(section.startsWith("teach_") ? "/teach" : "/app");
  return profile;
}
