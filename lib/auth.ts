import "server-only";
import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import type { Tables } from "@/lib/database.types";

export { isProtectedPath } from "@/lib/routes";

export type Profile = Tables<"profiles">;

/** The signed-in person's profile; sends them to /login when signed out. */
export async function requireProfile(): Promise<Profile> {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single();
  if (!profile) redirect("/login");
  return profile;
}

/** Teachers and admins only; everyone else goes to their own home. */
export async function requireStaff(): Promise<Profile> {
  const profile = await requireProfile();
  if (!isStaff(profile)) redirect("/app");
  return profile;
}

export function isStaff(profile: Pick<Profile, "role">): boolean {
  return profile.role === "teacher" || profile.role === "admin";
}
