import { vi } from "vitest";
vi.mock("@/lib/supabase/server", async () => (await import("@/test/mockServer")).serverMock());
vi.mock("next/cache", async () => (await import("@/test/mockServer")).cacheMock());
import { useFake } from "@/test/mockServer";
import { addContent, setModuleOpensOn } from "@/app/teach/content/actions";

const MOD = "44444444-4444-4444-8444-444444444444";

function setup(role: "teacher" | "student") {
  return useFake({
    user: { id: "me" },
    tables: { profiles: [{ id: "me", role }], lessons: [{ id: "l0", module_id: MOD }], modules: [{ id: MOD }] },
  });
}

afterEach(() => vi.unstubAllGlobals());

describe("addContent", () => {
  it("adds a YouTube lesson at the end of the module", async () => {
    const f = setup("teacher");
    expect(
      await addContent({ type: "youtube", moduleId: MOD, title: "Sun A", url: "https://youtu.be/dQw4w9WgXcQ", contentNote: "" }),
    ).toEqual({ ok: true });
    const row = f.calls.insert[0];
    expect(row.table).toBe("lessons");
    expect(row.row).toMatchObject({ module_id: MOD, title: "Sun A", kind: "youtube", sort: 2, created_by: "me", content_note: null });
  });

  it('rejects a link that is not YouTube with "That doesn\'t look like a YouTube link."', async () => {
    const f = setup("teacher");
    const r = await addContent({ type: "youtube", moduleId: MOD, title: "x", url: "https://vimeo.com/1" });
    expect(r).toEqual({ ok: false, error: "That doesn't look like a YouTube link." });
    expect(f.calls.insert).toHaveLength(0);
  });

  it("follows a canva.link shortlink to the design and stores the clean view link", async () => {
    const f = setup("teacher");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(null, {
          status: 301,
          headers: { location: "https://www.canva.com/design/DAGplWtaPAg/jbGxhUXqYDeN6ZmbvSwRlQ/view?utm_source=x" },
        }),
      ),
    );
    expect(await addContent({ type: "canva", moduleId: MOD, title: "Ethics", url: "https://canva.link/ewa1dm75f7fp9d4" })).toEqual({ ok: true });
    expect(f.calls.insert[0].row).toMatchObject({
      kind: "canva",
      url: "https://www.canva.com/design/DAGplWtaPAg/jbGxhUXqYDeN6ZmbvSwRlQ/view",
    });
  });

  it("adds an assignment with its instructions and due date", async () => {
    const f = setup("teacher");
    expect(
      await addContent({ type: "assignment", moduleId: MOD, title: "Reflection", instructions: "Write 300 words.", dueOn: "2027-01-10" }),
    ).toEqual({ ok: true });
    expect(f.calls.insert[0]).toMatchObject({
      table: "assignments",
      row: { module_id: MOD, title: "Reflection", instructions: "Write 300 words.", due_on: "2027-01-10" },
    });
  });

  it("a reading needs text", async () => {
    setup("teacher");
    expect(await addContent({ type: "reading", moduleId: MOD, title: "Read", body: "  " })).toEqual({
      ok: false,
      error: "Add the reading text.",
    });
  });

  it('a student gets "Only teachers can do that."', async () => {
    const f = setup("student");
    expect(await addContent({ type: "youtube", moduleId: MOD, title: "x", url: "https://youtu.be/dQw4w9WgXcQ" })).toEqual({
      ok: false,
      error: "Only teachers can do that.",
    });
    expect(f.calls.insert).toHaveLength(0);
  });
});

describe("setModuleOpensOn", () => {
  it("sets and clears a module's open date", async () => {
    const f = setup("teacher");
    expect(await setModuleOpensOn(MOD, "2027-01-10")).toEqual({ ok: true });
    expect(await setModuleOpensOn(MOD, "")).toEqual({ ok: true });
    expect(f.calls.update.map((u) => u.values)).toEqual([{ opens_on: "2027-01-10" }, { opens_on: null }]);
  });

  it("a student cannot change dates", async () => {
    setup("student");
    expect(await setModuleOpensOn(MOD, "2027-01-10")).toEqual({ ok: false, error: "Only teachers can do that." });
  });
});
