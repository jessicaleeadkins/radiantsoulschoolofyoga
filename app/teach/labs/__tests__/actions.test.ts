vi.mock("@/lib/supabase/server", async () => (await import("@/test/mockServer")).serverMock());
vi.mock("next/cache", async () => (await import("@/test/mockServer")).cacheMock());
import { useFake } from "@/test/mockServer";
import { createLab, deleteLab, saveAttendance } from "@/app/teach/labs/actions";

const LAB = "11111111-1111-4111-8111-111111111111";
const SAM = "22222222-2222-4222-8222-222222222222";
const RAE = "33333333-3333-4333-8333-333333333333";

function setup(role = "teacher") {
  return useFake({
    user: { id: "me", email: "t@example.com" },
    tables: {
      profiles: [{ id: "me", role }],
      ya_categories: [
        { id: "ttp", program: "200HR", name: "Techniques, Training & Practice", sort: 1 },
        { id: "anat", program: "200HR", name: "Anatomy & Physiology", sort: 2 },
      ],
      session_blocks: [{ id: LAB, title: "Asana Lab", held_on: "2027-01-05", minutes: 90, block_type: "asana_lab" }],
      block_categories: [],
      attendance: [{ id: "a1", block_id: LAB, user_id: SAM }],
    },
  });
}

const FORM = { title: "Asana Lab", heldOn: "2027-01-12", minutes: "90", trainings: ["200HR"], cohortId: "", guests: "4", note: "" };

describe("Asana Labs", () => {
  it("make a lab that counts toward Techniques, Training & Practice", async () => {
    const f = setup();
    const r = await createLab(FORM);
    expect(r.ok).toBe(true);
    expect(f.calls.insert[0]).toMatchObject({ table: "session_blocks", row: { title: "Asana Lab", minutes: 90, block_type: "asana_lab", guests: 4 } });
    expect(f.calls.insert[1]).toMatchObject({ table: "block_categories", row: [{ program: "200HR", category_id: "ttp" }] });
  });

  it("check the form", async () => {
    setup();
    expect(await createLab({ ...FORM, trainings: [] })).toEqual({ ok: false, error: "Pick the training it counts for." });
    expect(await createLab({ ...FORM, minutes: "700" })).toEqual({ ok: false, error: "A lab can be up to 600 minutes." });
    expect(await createLab({ ...FORM, trainings: ["300HR"] })).toEqual({
      ok: false,
      error: "300HR has no hours categories yet. Add them in Curriculum → Trainings.",
    });
  });

  it("save who was there: add the newly ticked, remove the unticked", async () => {
    const f = setup();
    expect(await saveAttendance(LAB, [RAE])).toEqual({ ok: true, count: 1 });
    expect(f.calls.delete[0]).toMatchObject({ table: "attendance" });
    expect(f.calls.insert[0]).toMatchObject({ table: "attendance", row: [{ block_id: LAB, user_id: RAE }] });
  });

  it("are for teachers", async () => {
    setup("student");
    expect(await saveAttendance(LAB, [SAM])).toEqual({ ok: false, error: "Only teachers can do that." });
    expect(await deleteLab(LAB)).toEqual({ ok: false, error: "Only teachers can do that." });
  });
});
