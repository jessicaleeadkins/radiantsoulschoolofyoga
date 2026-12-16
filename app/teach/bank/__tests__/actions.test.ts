import { vi } from "vitest";
vi.mock("@/lib/supabase/server", async () => (await import("@/test/mockServer")).serverMock());
vi.mock("next/cache", async () => (await import("@/test/mockServer")).cacheMock());
import { useFake } from "@/test/mockServer";
import { deleteBankItem, placeFromBank, unlinkPlacement, updateBankItem } from "@/app/teach/bank/actions";

const M200 = "44444444-4444-4444-8444-444444444201";
const M300 = "44444444-4444-4444-8444-444444444301";
const C200 = "88888888-8888-4888-8888-888888888200";
const C300 = "88888888-8888-4888-8888-888888888300";

function setup(role: "teacher" | "student" = "teacher") {
  return useFake({
    user: { id: "me" },
    tables: {
      profiles: [{ id: "me", role }],
      modules: [{ id: M200, program: "200HR" }, { id: M300, program: "300HR" }],
      content_bank: [
        { id: "b1", item_type: "assignment", title: "Svadhyaya", assignment_kind: "reading", instructions: "Write.", min_words: null, max_words: null, credit_minutes: 30, content_note: null },
        { id: "b2", item_type: "lesson", title: "Koshas", lesson_kind: "canva", url: "https://www.canva.com/design/x/y/view", quiz: [{ prompt: "?", options: ["a", "b"], correct: 0 }] },
      ],
      assignments: [{ id: "a1", module_id: M200, bank_id: "b1", sort: 2 }],
      lessons: [],
    },
  });
}

describe("placeFromBank", () => {
  it("adds a reflection to more modules, skipping one it's already in, with each training's hours", async () => {
    const f = setup();
    expect(await placeFromBank("b1", { moduleIds: [M200, M300], categoryId200: C200, categoryId300: C300 })).toEqual({ ok: true, placed: 1 });
    const rows = f.calls.insert[0].row as unknown as Record<string, unknown>[];
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ module_id: M300, bank_id: "b1", title: "Svadhyaya", kind: "reading", category_id: C300, credit_minutes: 30, sort: 1 });
  });

  it("brings a lecture's quiz along", async () => {
    const f = setup();
    expect(await placeFromBank("b2", { moduleIds: [M300] })).toEqual({ ok: true, placed: 1 });
    expect(f.calls.rpc).toEqual([{ fn: "sync_bank_quiz", args: { p_bank: "b2" } }]);
  });

  it("says so when it's already in every module ticked", async () => {
    setup();
    expect(await placeFromBank("b1", { moduleIds: [M200] })).toEqual({ ok: false, error: "It's already in those modules." });
  });

  it("asks for a module, and only teachers can place", async () => {
    setup();
    expect(await placeFromBank("b1", { moduleIds: [] })).toEqual({ ok: false, error: "Tick at least one module." });
    setup("student");
    expect(await placeFromBank("b1", { moduleIds: [M300] })).toEqual({ ok: false, error: "Only teachers can do that." });
  });
});

describe("updateBankItem", () => {
  it("saves what students read once, for every module", async () => {
    const f = setup();
    expect(await updateBankItem("b1", { type: "assignment", assignmentKind: "reading", title: "Svadhyaya: self-study", instructions: "Write more." })).toEqual({ ok: true });
    expect(f.calls.update[0]).toMatchObject({ table: "content_bank", values: { title: "Svadhyaya: self-study", instructions: "Write more." } });
  });

  it("keeps an item's type", async () => {
    setup();
    expect(await updateBankItem("b2", { type: "youtube", title: "Koshas", url: "https://youtu.be/dQw4w9WgXcQ" })).toEqual({
      ok: false,
      error: "Change an item's type from a module's editor.",
    });
  });
});

describe("unlink and remove", () => {
  it("unlinks one module's copy, and removes an item from the bank", async () => {
    const f = setup();
    expect(await unlinkPlacement("assignments", "a1")).toEqual({ ok: true });
    expect(f.calls.update[0]).toMatchObject({ table: "assignments", values: { bank_id: null }, filters: [["id", "a1"]] });
    expect(await deleteBankItem("b2")).toEqual({ ok: true });
    expect(f.calls.delete[0]).toMatchObject({ table: "content_bank", filters: [["id", "b2"]] });
  });
});
