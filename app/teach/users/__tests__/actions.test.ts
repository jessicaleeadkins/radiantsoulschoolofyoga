import { vi } from "vitest";
vi.mock("@/lib/supabase/server", async () => (await import("@/test/mockServer")).serverMock());
vi.mock("next/cache", async () => (await import("@/test/mockServer")).cacheMock());
import { useFake } from "@/test/mockServer";
import { removeEnrolment, saveEnrolment, updateUser } from "@/app/teach/users/actions";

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

const details = { fullName: "Ana Lee", role: "person", membershipComp: false };

describe("updateUser", () => {
  it("saves a member's name; Member or Student follows from their trainings", async () => {
    const f = setup("admin");
    expect(await updateUser(ANA, details)).toEqual({ ok: true });
    expect(f.calls.update[0].values).toEqual({ full_name: "Ana Lee", role: "member", membership_comp: false });
    expect(f.calls.update[0].filters).toContainEqual(["id", ANA]);
  });

  it("gives the membership free, and makes teachers", async () => {
    const f = setup("admin");
    await updateUser(ANA, { ...details, membershipComp: true });
    await updateUser(ANA, { ...details, role: "teacher" });
    expect(f.calls.update[0].values).toMatchObject({ membership_comp: true });
    expect(f.calls.update[1].values).toMatchObject({ role: "teacher" });
  });

  it('a teacher gets "Only admins can do that."', async () => {
    const f = setup("teacher");
    expect(await updateUser(ANA, details)).toEqual({ ok: false, error: "Only admins can do that." });
    expect(f.calls.update).toHaveLength(0);
  });

  it("an admin cannot remove their own admin access", async () => {
    setup("admin");
    expect(await updateUser("me", { ...details, role: "teacher" })).toEqual({
      ok: false,
      error: "You can't remove your own admin access.",
    });
  });
});

describe("trainings on a person", () => {
  it("puts someone in a training, with a status and group", async () => {
    const f = setup("admin");
    expect(await saveEnrolment(ANA, { training: "300HR", status: "active", cohortId: COHORT_300 })).toEqual({ ok: true });
    expect(f.calls.upsert[0]).toEqual({
      table: "training_enrolments",
      row: { user_id: ANA, training_code: "300HR", status: "active", cohort_id: COHORT_300 },
    });
  });

  it("checks the training and status", async () => {
    setup("admin");
    expect(await saveEnrolment(ANA, { training: "", status: "active" })).toEqual({ ok: false, error: "Pick a training." });
    expect(await saveEnrolment(ANA, { training: "200HR", status: "done" })).toEqual({ ok: false, error: "Pick in training or graduated." });
  });

  it("only admins change trainings", async () => {
    const f = setup("teacher");
    expect(await saveEnrolment(ANA, { training: "200HR", status: "active" })).toEqual({ ok: false, error: "Only admins can do that." });
    expect(await removeEnrolment(ANA, "200HR")).toEqual({ ok: false, error: "Only admins can do that." });
    expect(f.calls.upsert).toHaveLength(0);
  });

  it("takes someone out of a training", async () => {
    const f = setup("admin");
    expect(await removeEnrolment(ANA, "200HR")).toEqual({ ok: true });
    expect(f.calls.delete[0]).toEqual({ table: "training_enrolments", filters: [["user_id", ANA], ["training_code", "200HR"]] });
  });
});
