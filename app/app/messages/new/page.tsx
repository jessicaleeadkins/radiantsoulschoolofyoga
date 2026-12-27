import Link from "next/link";
import { isStaffRole, requireProfile } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { getTrainings } from "@/lib/trainings-data";
import { PRIVACY_NOTE } from "@/lib/messages";
import { NewMessageForm, type Option, type OptionGroup } from "@/app/app/messages/new/NewMessageForm";
import { card, pageTitle } from "@/components/ui";

export default async function NewMessagePage({ searchParams }: { searchParams: Promise<{ to?: string }> }) {
  const profile = await requireProfile();
  const { to } = await searchParams;
  const staff = isStaffRole(profile.role);
  const supabase = await createServerClient();

  const back = (
    <Link href="/app/messages" className="text-brand underline-offset-4 hover:underline">
      ← Messages
    </Link>
  );

  if (!staff && profile.role !== "student") {
    return (
      <div className="flex flex-col gap-5">
        {back}
        <h1 className={pageTitle}>Write to a teacher</h1>
        <p className={`${card} text-ink/80`}>
          Writing to the school is for students in a training. When the school sends you a message, you can reply to it from Messages.
        </p>
      </div>
    );
  }

  let groups: OptionGroup[];
  if (staff) {
    const [{ data: people }, { data: cohorts }, trainings] = await Promise.all([
      supabase.from("profiles").select("id, full_name, email, role").in("role", ["member", "student"]).is("disabled_at", null).order("full_name"),
      supabase.from("cohorts").select("id, name, program, ends_on").order("starts_on", { ascending: false }),
      getTrainings(),
    ]);
    const open = trainings.filter((t) => !t.archived);
    const name = (code: string) => open.find((t) => t.code === code)?.shortName ?? code;
    const today = new Date().toISOString().slice(0, 10);
    groups = [
      {
        label: "Groups (each person gets their own private conversation)",
        options: [
          { value: "students", label: "Everyone in a training now" },
          ...open.map((t) => ({ value: `training:${t.code}`, label: `Everyone in the ${t.shortName} now` })),
          ...(cohorts ?? [])
            .filter((c) => !c.ends_on || c.ends_on >= today)
            .map((c) => ({ value: `cohort:${c.id}`, label: `Group: ${c.name} (${name(c.program)})` })),
          ...open.map((t) => ({ value: `graduates:${t.code}`, label: `Graduates of the ${t.shortName}` })),
          { value: "members", label: "Everyone with the membership" },
        ],
      },
      {
        label: "One person",
        options: (people ?? []).map((p) => ({
          value: `person:${p.id}`,
          label: `${p.full_name?.trim() || p.email}${p.role === "student" ? " · Student" : " · Member"}`,
        })),
      },
    ];
  } else {
    const { data: teachers } = await supabase.rpc("message_staff");
    groups = [
      {
        label: "Teachers",
        options: (teachers ?? []).map((t): Option => ({ value: `person:${t.id}`, label: `${t.name} · ${t.role === "admin" ? "Admin" : "Teacher"}` })),
      },
    ];
  }
  const all = groups.flatMap((g) => g.options.map((o) => o.value));
  const chosen = to && all.includes(to) ? to : "";

  return (
    <div className="flex flex-col gap-5">
      {back}
      <h1 className={pageTitle}>{staff ? "New message" : "Write to a teacher"}</h1>
      <NewMessageForm groups={groups} chosen={chosen} staff={staff} note={PRIVACY_NOTE} />
    </div>
  );
}
