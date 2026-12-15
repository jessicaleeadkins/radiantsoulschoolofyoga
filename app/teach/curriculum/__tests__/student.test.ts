import { vi } from "vitest";
vi.mock("@/lib/supabase/server", async () => (await import("@/test/mockServer")).serverMock());
vi.mock("next/cache", async () => (await import("@/test/mockServer")).cacheMock());
import { useFake } from "@/test/mockServer";
import { setStudentCohort, setStudentModuleDate, setTrackChoice } from "@/app/teach/curriculum/actions";

const ANA = "11111111-1111-4111-8111-111111111111";
const M10 = "22222222-2222-4222-8222-222222222222";

function setup(role: "teacher" | "student" = "teacher") {
  return useFake({
    user: { id: "me" },
    tables: { profiles: [{ id: "me", role }], student_module_dates: [], track_choices: [] },
  });
}

describe("setStudentModuleDate", () => {
  it("opens a module for one student on a date", async () => {
    const f = setup();
    expect(await setStudentModuleDate(ANA, M10, "date", "2027-01-05")).toEqual({ ok: true });
    expect(f.tables.student_module_dates).toEqual([{ user_id: ANA, module_id: M10, opens_on: "2027-01-05" }]);
  });
  it("closes a module for one student", async () => {
    const f = setup();
    expect(await setStudentModuleDate(ANA, M10, "closed", "")).toEqual({ ok: true });
    expect(f.tables.student_module_dates).toEqual([{ user_id: ANA, module_id: M10, opens_on: null }]);
  });
  it("goes back to the cohort's date", async () => {
    const f = setup();
    await setStudentModuleDate(ANA, M10, "closed", "");
    expect(await setStudentModuleDate(ANA, M10, "cohort", "")).toEqual({ ok: true });
    expect(f.calls.delete.at(-1)).toEqual({ table: "student_module_dates", filters: [["user_id", ANA], ["module_id", M10]] });
  });
  it("asks for a date", async () => {
    setup();
    expect(await setStudentModuleDate(ANA, M10, "date", "")).toEqual({ ok: false, error: "Please pick a date." });
  });
  it("lets only teachers change it", async () => {
    setup("student");
    expect(await setStudentModuleDate(ANA, M10, "closed", "")).toEqual({ ok: false, error: "Only teachers can do that." });
  });
});

describe("setTrackChoice", () => {
  it("chooses a student's elective track", async () => {
    const f = setup();
    expect(await setTrackChoice(ANA, M10, "Kundalini")).toEqual({ ok: true });
    expect(f.tables.track_choices).toEqual([{ user_id: ANA, module_id: M10, track: "Kundalini" }]);
  });
  it("clears it so they see every track", async () => {
    const f = setup();
    expect(await setTrackChoice(ANA, M10, "")).toEqual({ ok: true });
    expect(f.calls.delete.at(-1)).toEqual({ table: "track_choices", filters: [["user_id", ANA], ["module_id", M10]] });
  });
});

describe("setStudentCohort", () => {
  const W = "33333333-3333-4333-8333-333333333333";
  const E = "44444444-4444-4444-8444-444444444444";
  function cohortSetup() {
    return useFake({
      user: { id: "me" },
      tables: {
        profiles: [{ id: "me", role: "teacher" }, { id: ANA, role: "student", program: "200HR", cohort_id: null }],
        cohorts: [{ id: W, program: "200HR" }, { id: E, program: "300HR" }],
      },
    });
  }
  it("places a student in a cohort of their program", async () => {
    const f = cohortSetup();
    expect(await setStudentCohort(ANA, W)).toEqual({ ok: true });
    expect(f.calls.update[0]).toMatchObject({ table: "profiles", values: { cohort_id: W } });
  });
  it("refuses a cohort from another program", async () => {
    cohortSetup();
    expect(await setStudentCohort(ANA, E)).toEqual({ ok: false, error: "That cohort is for a different program." });
  });
});
