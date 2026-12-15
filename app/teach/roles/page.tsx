import { requireAdmin } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { SubNav } from "@/components/SubNav";
import { accountRole } from "@/lib/sections";
import { AddRole, RoleCard } from "./RolesManager";
import { muted, pageTitle } from "@/components/ui";

const PEOPLE_PAGES = [
  { href: "/teach/users", label: "People" },
  { href: "/teach/payments", label: "Payments" },
  { href: "/teach/roles", label: "Roles" },
];

/** Which sections each role sees, and custom roles. */
export default async function RolesPage() {
  await requireAdmin();
  const supabase = await createServerClient();
  const [{ data: roles }, { data: access }, { data: people }] = await Promise.all([
    supabase.from("access_roles").select("key, name, built_in, sort").order("sort").order("name"),
    supabase.from("section_access").select("role_key, section"),
    supabase.from("profiles").select("role, level, custom_role"),
  ]);
  const count = new Map<string, number>();
  for (const p of people ?? []) {
    const key = p.role !== "admin" && p.custom_role ? p.custom_role : accountRole(p);
    count.set(key, (count.get(key) ?? 0) + 1);
  }
  const sectionsOf = (key: string) => (access ?? []).filter((a) => a.role_key === key).map((a) => a.section);
  const all = roles ?? [];

  return (
    <div className="flex flex-col gap-6">
      <SubNav label="People" items={PEOPLE_PAGES} current="/teach/roles" />
      <div>
        <h1 className={pageTitle}>Roles</h1>
        <p className={muted}>
          Choose which sections each role sees. A section that&rsquo;s off is hidden from their tabs and can&rsquo;t be opened. Changes save as you
          tap. What someone can open inside a section, like the full library or their training&rsquo;s lessons, still follows their account.
        </p>
      </div>
      <ul className="flex flex-col gap-4">
        {all.map((r) => (
          <li key={r.key}>
            <RoleCard
              roleKey={r.key}
              name={r.name}
              builtIn={r.built_in}
              people={count.get(r.key) ?? 0}
              sections={r.key === "admin" ? null : sectionsOf(r.key)}
            />
          </li>
        ))}
      </ul>
      <AddRole roles={all.filter((r) => r.key !== "admin").map((r) => ({ key: r.key, name: r.name }))} />
    </div>
  );
}
