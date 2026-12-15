import { vi } from "vitest";
vi.mock("@/lib/supabase/server", async () => (await import("@/test/mockServer")).serverMock());
vi.mock("next/cache", async () => (await import("@/test/mockServer")).cacheMock());
import { useFake } from "@/test/mockServer";
import { addModule, createCohort, deleteCohort, deleteModule, setCohortModuleDate, updateCohort } from "@/app/teach/curriculum/actions";

const WINTER = "11111111-1111-4111-8111-111111111111";
const M1 = "22222222-2222-4222-8222-222222222222";
const M2 = "33333333-3333-4333-8333-333333333333";

function setup(role: "teacher" | "student" = "teacher", extra: Record<string, Record<string, unknown>[]> = {}) {
  return useFake({
    user: { id: "me" },
    tables: {
      profiles: [{ id: "me", role }],
      cohorts: [{ id: WINTER, program: "200HR", name: "Winter", starts_on: "2026-01-10" }],
      modules: [
        { id: M1, program: "200HR", number: 1, title: "Philosophy" },
        { id: M2, program: "200HR", number: 2, title: "Asana" },
      ],
      cohort_module_dates: [
        { cohort_id: WINTER, module_id: M1, opens_on: "2026-01-10" },
        { cohort_id: WINTER, module_id: M2, opens_on: "2026-02-07" },
      ],
      ...extra,
    },
  });
}

describe("setCohortModuleDate", () => {
  it("sets when a module opens for one cohort", async () => {
    const f = setup();
    expect(await setCohortModuleDate(WINTER, M2, "2026-02-14")).toEqual({ ok: true });
    expect(f.tables.cohort_module_dates.find((d) => d.module_id === M2)?.opens_on).toBe("2026-02-14");
  });
  it("an empty date closes the module for that cohort", async () => {
    const f = setup();
    expect(await setCohortModuleDate(WINTER, M2, "")).toEqual({ ok: true });
    expect(f.calls.delete[0]).toEqual({ table: "cohort_module_dates", filters: [["cohort_id", WINTER], ["module_id", M2]] });
  });
  it("lets only teachers change dates", async () => {
    setup("student");
    expect(await setCohortModuleDate(WINTER, M2, "2026-02-14")).toEqual({ ok: false, error: "Only teachers can do that." });
  });
});

describe("createCohort", () => {
  it("creates a cohort and copies another cohort's schedule to the new start date", async () => {
    const f = setup();
    const r = await createCohort({ program: "200HR", name: " Spring 2027 ", startsOn: "2027-03-06", copyFrom: WINTER });
    expect(r.ok).toBe(true);
    const created = f.calls.insert.find((c) => c.table === "cohorts")!.row;
    expect(created).toMatchObject({ program: "200HR", name: "Spring 2027", starts_on: "2027-03-06" });
    const dates = f.calls.insert.find((c) => c.table === "cohort_module_dates")!.row as unknown as Record<string, unknown>[];
    expect(dates).toEqual([
      { cohort_id: created.id, module_id: M1, opens_on: "2027-03-06" },
      { cohort_id: created.id, module_id: M2, opens_on: "2027-04-03" },
    ]);
  });
  it("can start with no dates", async () => {
    const f = setup();
    expect((await createCohort({ program: "300HR", name: "Embodiment 2027", startsOn: "" })).ok).toBe(true);
    expect(f.calls.insert.filter((c) => c.table === "cohort_module_dates")).toEqual([]);
  });
  it("won't copy a schedule from another program", async () => {
    setup();
    expect(await createCohort({ program: "300HR", name: "X", startsOn: "2027-01-01", copyFrom: WINTER })).toEqual({
      ok: false,
      error: "Copy dates from a cohort in the same program.",
    });
  });
  it('asks for a name: "Please name the cohort."', async () => {
    setup();
    expect(await createCohort({ program: "200HR", name: "", startsOn: "" })).toEqual({ ok: false, error: "Please name the cohort." });
  });
});

describe("updateCohort and deleteCohort", () => {
  it("renames a cohort and sets its dates", async () => {
    const f = setup();
    expect(await updateCohort(WINTER, { name: "Radiance Winter 2026", startsOn: "2026-01-10", endsOn: "2026-12-01" })).toEqual({ ok: true });
    expect(f.calls.update[0]).toMatchObject({ table: "cohorts", values: { name: "Radiance Winter 2026", starts_on: "2026-01-10", ends_on: "2026-12-01" } });
  });
  it("won't delete a cohort that still has students", async () => {
    const f = setup("teacher", { profiles: [{ id: "me", role: "teacher" }, { id: "s1", cohort_id: WINTER }] });
    expect(await deleteCohort(WINTER)).toEqual({ ok: false, error: "Move its students to another cohort first." });
    expect(f.calls.delete.length).toBe(0);
  });
  it("deletes an empty cohort", async () => {
    const f = setup();
    expect(await deleteCohort(WINTER)).toEqual({ ok: true });
    expect(f.calls.delete[0].table).toBe("cohorts");
  });
});

describe("addModule and deleteModule", () => {
  it("adds a module after the program's last one", async () => {
    const f = setup();
    expect(await addModule("200HR", " Business of Yoga ")).toEqual({ ok: true });
    expect(f.calls.insert[0]).toMatchObject({ table: "modules", row: { program: "200HR", number: 3, title: "Business of Yoga" } });
  });
  it("won't remove a module that still has lessons", async () => {
    setup("teacher", { lessons: [{ id: "l1", module_id: M1 }] });
    expect(await deleteModule(M1)).toEqual({ ok: false, error: "Move or delete its lessons and assignments first." });
  });
  it("removes an empty module", async () => {
    const f = setup();
    expect(await deleteModule(M2)).toEqual({ ok: true });
    expect(f.calls.delete.at(-1)).toEqual({ table: "modules", filters: [["id", M2]] });
  });
});
