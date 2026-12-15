import { vi } from "vitest";
vi.mock("@/lib/supabase/server", async () => (await import("@/test/mockServer")).serverMock());
vi.mock("next/cache", async () => (await import("@/test/mockServer")).cacheMock());
import { useFake } from "@/test/mockServer";
import { createRole, deleteRole, renameRole, setPersonRole, setSectionAccess } from "@/app/teach/roles/actions";

function setup(role = "admin") {
  return useFake({
    user: { id: "me" },
    tables: {
      profiles: [
        { id: "me", role },
        { id: "ana", role: "student", level: "member", custom_role: null },
        { id: "jo", role: "admin", level: "free", custom_role: null },
      ],
      access_roles: [
        { key: "member", name: "Member", built_in: true },
        { key: "teacher", name: "Teacher", built_in: true },
        { key: "c_assist", name: "Assistant teacher", built_in: false },
      ],
      section_access: [
        { role_key: "teacher", section: "teach_review" },
        { role_key: "teacher", section: "library" },
      ],
    },
  });
}

describe("setSectionAccess", () => {
  it("turns a section on or off for a role", async () => {
    const f = setup();
    expect(await setSectionAccess("member", "training", true)).toEqual({ ok: true });
    expect(f.calls.upsert[0]).toMatchObject({ table: "section_access", row: { role_key: "member", section: "training" } });
    expect(await setSectionAccess("teacher", "library", false)).toEqual({ ok: true });
    expect(f.calls.delete[0]).toMatchObject({ table: "section_access", filters: [["role_key", "teacher"], ["section", "library"]] });
  });
  it("leaves admins with everything, and only knows real sections", async () => {
    setup();
    expect(await setSectionAccess("admin", "library", false)).toEqual({ ok: false, error: "Admins always see everything." });
    expect(await setSectionAccess("member", "payroll", true)).toEqual({ ok: false, error: "We don't know that section." });
  });
  it("is for admins", async () => {
    setup("teacher");
    expect(await setSectionAccess("member", "training", true)).toEqual({ ok: false, error: "Only admins can do that." });
  });
});

describe("custom roles", () => {
  it("starts a new role from another role's sections", async () => {
    const f = setup();
    expect(await createRole({ name: " Studio staff ", startFrom: "teacher" })).toEqual({ ok: true });
    const role = f.calls.insert.find((c) => c.table === "access_roles")!.row;
    expect(role).toMatchObject({ name: "Studio staff" });
    expect(String(role.key)).toMatch(/^c_[a-z0-9]{12}$/);
    expect(f.calls.insert.find((c) => c.table === "section_access")!.row).toEqual([
      { role_key: role.key, section: "teach_review" },
      { role_key: role.key, section: "library" },
    ]);
  });
  it("needs a name that isn't taken", async () => {
    setup();
    expect(await createRole({ name: "  ", startFrom: "" })).toEqual({ ok: false, error: "Please give the role a name." });
    expect(await createRole({ name: "assistant TEACHER", startFrom: "" })).toEqual({ ok: false, error: "There's already a role with that name." });
  });
  it("renames and deletes only custom roles", async () => {
    const f = setup();
    expect(await renameRole("c_assist", "Assistant")).toEqual({ ok: true });
    expect(f.calls.update[0]).toMatchObject({ table: "access_roles", values: { name: "Assistant" } });
    expect(await renameRole("member", "Friends")).toEqual({ ok: false, error: "Built-in roles keep their names." });
    expect(await deleteRole("member")).toEqual({ ok: false, error: "Built-in roles can't be deleted." });
    expect(await deleteRole("c_assist")).toEqual({ ok: true });
    expect(f.calls.delete[0]).toMatchObject({ table: "access_roles" });
  });
});

describe("setPersonRole", () => {
  it("puts someone in a custom role, or back on their account's role", async () => {
    const f = setup();
    expect(await setPersonRole("ana", "c_assist")).toEqual({ ok: true });
    expect(f.calls.update[0]).toMatchObject({ table: "profiles", values: { custom_role: "c_assist" } });
    expect(await setPersonRole("ana", "")).toEqual({ ok: true });
    expect(f.calls.update[1]).toMatchObject({ values: { custom_role: null } });
  });
  it("only takes custom roles, and not for admins", async () => {
    setup();
    expect(await setPersonRole("ana", "teacher")).toEqual({ ok: false, error: "Please pick a custom role." });
    expect(await setPersonRole("jo", "c_assist")).toEqual({ ok: false, error: "Admins always see everything." });
  });
});
