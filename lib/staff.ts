import type { createServerClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createServerClient>>;

export const ONLY_TEACHERS = "Only teachers can do that.";
export const ONLY_ADMINS = "Only admins can do that.";

/** The signed-in person's id and role, for server actions that must check who is calling. */
export async function whoAmI(supabase: Client): Promise<{ id: string; role: string } | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  return data ? { id: user.id, role: data.role } : null;
}

export const isStaffRoleName = (role: string | undefined) => role === "teacher" || role === "admin";
