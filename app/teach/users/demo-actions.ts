"use server";

import { revalidatePath } from "next/cache";
import { adminClient } from "@/lib/supabase/admin";
import { createServerClient } from "@/lib/supabase/server";
import { whoAmI } from "@/lib/staff";
import { DEMO_ACCOUNTS } from "@/lib/demo-accounts";
import { todayInSchoolTz } from "@/lib/practice";

type Result = { ok: true; made: number } | { ok: false; error: string };

/**
 * Make the demo accounts that don't exist yet: one for each kind of person, with a little sample progress.
 * They never get email, and they're only used through View as.
 */
export async function setUpDemoAccounts(): Promise<Result> {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  if (me?.role !== "admin") return { ok: false, error: "Only admins can set up demo accounts." };
  const admin = adminClient();
  if (!admin) return { ok: false, error: "This needs your Supabase secret key in Vercel (SUPABASE_SECRET_KEY) first." };

  const { data: existing } = await admin.from("profiles").select("email").in("email", DEMO_ACCOUNTS.map((d) => d.email));
  const have = new Set((existing ?? []).map((p) => p.email));
  const today = todayInSchoolTz(new Date());
  let made = 0;

  for (const d of DEMO_ACCOUNTS.filter((x) => !have.has(x.email))) {
    const { data: created, error } = await admin.auth.admin.createUser({ email: d.email, email_confirm: true, user_metadata: { full_name: d.name } });
    if (error || !created.user) {
      console.error("demo account failed", d.email, error?.message);
      return { ok: false, error: "We couldn't make one of the demo accounts. Please try again." };
    }
    const id = created.user.id;
    const { data: cohort } = d.program
      ? await admin.from("cohorts").select("id").eq("program", d.program).order("starts_on", { ascending: false }).limit(1).maybeSingle()
      : { data: null };
    await admin
      .from("profiles")
      // A trainee is put in their training (the database adds the training and makes them a Student); the
      // demo member gets the membership from the school.
      .update({ full_name: d.name, level: d.level, program: d.program, cohort_id: cohort?.id ?? null, is_demo: true, membership_comp: d.level === "member" })
      .eq("id", id);

    const program = d.program;
    if (program && d.level === "trainee") {
      // The first few steps of module 1 done, and some hours logged and confirmed.
      const { data: mod } = await admin.from("modules").select("id").eq("program", program).eq("number", 1).maybeSingle();
      const { data: lessons } = mod ? await admin.from("lessons").select("id").eq("module_id", mod.id).eq("published", true).order("sort").limit(3) : { data: [] };
      if (lessons?.length) await admin.from("lesson_progress").insert(lessons.map((l) => ({ user_id: id, lesson_id: l.id })));
      await admin.from("practice_logs").insert(
        (["class", "self_practice", "meditation"] as const).map((kind, i) => ({
          user_id: id,
          program,
          kind,
          minutes: [75, 45, 20][i],
          logged_on: today,
          status: "approved" as const,
          request_id: crypto.randomUUID(),
        })),
      );
    }
    made += 1;
  }
  revalidatePath("/teach/users");
  return { ok: true, made };
}
