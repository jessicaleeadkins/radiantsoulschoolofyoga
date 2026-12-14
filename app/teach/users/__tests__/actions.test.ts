import { vi } from "vitest";
vi.mock("@/lib/supabase/server", async () => (await import("@/test/mockServer")).serverMock());
vi.mock("next/cache", async () => (await import("@/test/mockServer")).cacheMock());
import { useFake } from "@/test/mockServer";
import { updateUser } from "@/app/teach/users/actions";

const ANA = "11111111-1111-4111-8111-111111111111";
const COHORT_200 = "22222222-2222-4222-8222-222222222222";
const COHORT_300 = "33333333-3333-4333-8333-333333333333";

function setup(myRole: "admin" | "teacher" | "student") {
  return useFake({
    user: { id: "me" },
    tables: {
      profiles: [
        { id: "me", role: myRole },
        { id: ANA, role: "student", level: "free", program: null, cohort_id: null },
      ],
      cohorts: [
        { id: COHORT_200, program: "200HR" },
        { id: COHORT_300, program: "300HR" },
      ],
    },
  });
}

const enrol = { fullName: "Ana Lee", role: "student", level: "trainee", program: "200HR", cohortId: COHORT_200 };

describe("updateUser", () => {
  it("enrols a student: sets name, level, program and cohort", async () => {
    const f = setup("admin");
    expect(await updateUser(ANA, enrol)).toEqual({ ok: true });
    expect(f.calls.update[0].values).toEqual({
      full_name: "Ana Lee",
      role: "student",
      level: "trainee",
      program: "200HR",
      cohort_id: COHORT_200,
    });
    expect(f.calls.update[0].filters).toContainEqual(["id", ANA]);
  });

  it('a teacher gets "Only admins can do that."', async () => {
    const f = setup("teacher");
    expect(await updateUser(ANA, enrol)).toEqual({ ok: false, error: "Only admins can do that." });
    expect(f.calls.update).toHaveLength(0);
  });

  it("a trainee needs a program", async () => {
    setup("admin");
    expect(await updateUser(ANA, { ...enrol, program: "", cohortId: "" })).toEqual({
      ok: false,
      error: "Pick a program for a trainee or graduate.",
    });
  });

  it("rejects a cohort from the other program", async () => {
    setup("admin");
    expect(await updateUser(ANA, { ...enrol, cohortId: COHORT_300 })).toEqual({
      ok: false,
      error: "That cohort is for a different program.",
    });
  });

  it("an admin cannot remove their own admin access", async () => {
    setup("admin");
    expect(await updateUser("me", { ...enrol, role: "teacher", level: "free", program: "", cohortId: "" })).toEqual({
      ok: false,
      error: "You can't remove your own admin access.",
    });
  });
});
