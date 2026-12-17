import { vi } from "vitest";
vi.mock("@/lib/supabase/server", async () => (await import("@/test/mockServer")).serverMock());
vi.mock("next/cache", async () => (await import("@/test/mockServer")).cacheMock());
import { useFake } from "@/test/mockServer";
import { addContent, addLibraryClass, deleteContent, moveModuleItem, moveModuleItemTo, moveItemToModule, quickEditItem, saveQuiz, updateModule, setContentPublished, setLibraryPublished, updateContent, updateLibraryClass } from "@/app/teach/content/actions";

const MOD = "44444444-4444-4444-8444-444444444444";

function setup(role: "teacher" | "student") {
  return useFake({
    user: { id: "me" },
    tables: { profiles: [{ id: "me", role }], lessons: [{ id: "l0", module_id: MOD, sort: 1 }], modules: [{ id: MOD }] },
  });
}

afterEach(() => vi.unstubAllGlobals());

/** The lesson or assignment addContent put in a module (it writes the content bank row first). */
function placed(f: { calls: { insert: { table: string; row: unknown }[] } }) {
  const c = f.calls.insert.find((x) => x.table === "lessons" || x.table === "assignments")!;
  return { table: c.table, row: (Array.isArray(c.row) ? c.row[0] : c.row) as Record<string, unknown> };
}

describe("addContent", () => {
  it("adds a YouTube lesson at the end of the module", async () => {
    const f = setup("teacher");
    expect(
      await addContent({ type: "youtube", moduleId: MOD, title: "Sun A", url: "https://youtu.be/dQw4w9WgXcQ", contentNote: "" }),
    ).toEqual({ ok: true });
    expect(f.calls.insert[0]).toMatchObject({ table: "content_bank", row: { item_type: "lesson", lesson_kind: "youtube", title: "Sun A" } });
    const row = placed(f);
    expect(row.table).toBe("lessons");
    expect(row.row).toMatchObject({ module_id: MOD, title: "Sun A", kind: "youtube", sort: 2, created_by: "me", content_note: null, bank_id: "row-1" });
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
    expect(placed(f).row).toMatchObject({
      kind: "canva",
      url: "https://www.canva.com/design/DAGplWtaPAg/jbGxhUXqYDeN6ZmbvSwRlQ/view",
    });
  });

  it("adds an assignment with its instructions and due date", async () => {
    const f = setup("teacher");
    expect(
      await addContent({ type: "assignment", moduleId: MOD, title: "Reflection", instructions: "Write 300 words.", dueOn: "2027-01-10" }),
    ).toEqual({ ok: true });
    expect(placed(f)).toMatchObject({
      table: "assignments",
      row: { module_id: MOD, title: "Reflection", kind: "essay", instructions: "Write 300 words.", due_on: "2027-01-10", credit_minutes: 0 },
    });
  });

  it("adds an essay with word limits and YA credit from form text", async () => {
    const f = setup("teacher");
    const CAT = "88888888-8888-4888-8888-888888888888";
    expect(
      await addContent({
        type: "assignment",
        assignmentKind: "essay",
        moduleId: MOD,
        title: "Parts work",
        instructions: "Reflect.",
        minWords: "300",
        maxWords: "500",
        creditMinutes: "60",
        categoryId: CAT,
        contentNote: "Touches on childhood memories",
      }),
    ).toEqual({ ok: true });
    expect(placed(f).row).toMatchObject({
      kind: "essay",
      min_words: 300,
      max_words: 500,
      credit_minutes: 60,
      category_id: CAT,
      content_note: "Touches on childhood memories",
    });
  });

  it("rejects a minimum above the maximum", async () => {
    setup("teacher");
    expect(await addContent({ type: "assignment", moduleId: MOD, title: "x", minWords: "500", maxWords: "300" })).toEqual({
      ok: false,
      error: "The minimum words can't be more than the maximum.",
    });
  });

  it("saves a guided reflection's prompts, each with its own limits, and no overall limits", async () => {
    const f = setup("teacher");
    const prompts = JSON.stringify([
      { id: "p1", text: "What did you notice?", minWords: 50, maxWords: 2000 },
      { id: "p2", text: "What will you change?", minWords: 50, maxWords: 300 },
    ]);
    expect(await addContent({ type: "assignment", assignmentKind: "guided", moduleId: MOD, title: "Week one", prompts, minWords: "300" })).toEqual({ ok: true });
    expect(placed(f)).toMatchObject({
      table: "assignments",
      row: {
        kind: "guided",
        min_words: null,
        max_words: null,
        prompts: [
          { id: "p1", text: "What did you notice?", min_words: 50, max_words: 2000 },
          { id: "p2", text: "What will you change?", min_words: 50, max_words: 300 },
        ],
      },
    });
  });

  it("a guided reflection needs a prompt, and no prompt over 2,000 words", async () => {
    setup("teacher");
    expect(await addContent({ type: "assignment", assignmentKind: "guided", moduleId: MOD, title: "Week one", prompts: "[]" })).toEqual({
      ok: false,
      error: "Add at least one prompt.",
    });
    const tooLong = JSON.stringify([{ id: "p1", text: "Q", minWords: 50, maxWords: 2500 }]);
    expect(await addContent({ type: "assignment", assignmentKind: "guided", moduleId: MOD, title: "Week one", prompts: tooLong })).toEqual({
      ok: false,
      error: "A prompt can ask for up to 2,000 words.",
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

describe("addContent: write once, place in many modules", () => {
  const M200 = "44444444-4444-4444-8444-444444444201";
  const M300 = "44444444-4444-4444-8444-444444444301";
  const C200 = "88888888-8888-4888-8888-888888888200";
  const C300 = "88888888-8888-4888-8888-888888888300";
  function many() {
    return useFake({
      user: { id: "me" },
      tables: {
        profiles: [{ id: "me", role: "teacher" }],
        modules: [{ id: M200, program: "200HR" }, { id: M300, program: "300HR" }],
        assignments: [{ id: "a1", module_id: M300, sort: 5 }],
      },
    });
  }

  it("places one reflection in a 200-hour and a 300-hour module, each with its own hours category", async () => {
    const f = many();
    expect(
      await addContent({
        type: "assignment",
        assignmentKind: "reading",
        title: "Svadhyaya reflection",
        instructions: "Write about self-study.",
        creditMinutes: "30",
        moduleIds: [M200, M300],
        categoryId200: C200,
        categoryId300: C300,
        track: "Kundalini",
      }),
    ).toEqual({ ok: true });
    expect(f.calls.insert[0]).toMatchObject({ table: "content_bank", row: { item_type: "assignment", assignment_kind: "reading", credit_minutes: 30 } });
    const rows = f.calls.insert[1].row as unknown as Record<string, unknown>[];
    expect(rows).toHaveLength(2);
    expect(rows.map((r) => [r.module_id, r.category_id, r.track, r.sort, r.bank_id])).toEqual([
      [M200, C200, null, 1, "row-1"],
      [M300, C300, "Kundalini", 6, "row-1"],
    ]);
  });

  it("with no modules ticked, saves to the content bank only", async () => {
    const f = many();
    expect(await addContent({ type: "reading", title: "Ahimsa", body: "Non-harming.", moduleIds: [] })).toEqual({ ok: true });
    expect(f.calls.insert.map((c) => c.table)).toEqual(["content_bank"]);
  });

  it("extra work for one student goes into one module, outside the bank", async () => {
    const STUDENT = "99999999-9999-4999-8999-999999999999";
    const f = many();
    expect(await addContent({ type: "assignment", moduleId: M200, title: "Make-up essay", onlyFor: STUDENT })).toEqual({ ok: true });
    expect(f.calls.insert.map((c) => c.table)).toEqual(["assignments"]);
    expect(f.calls.insert[0].row).toMatchObject({ only_for: STUDENT, module_id: M200 });
    expect(f.calls.insert[0].row).not.toHaveProperty("bank_id");
  });
});

describe("library classes", () => {
  it("adds a YouTube class for members by default", async () => {
    const f = setup("teacher");
    expect(
      await addLibraryClass({ title: "Slow flow", url: "https://youtu.be/dQw4w9WgXcQ", durationMinutes: "45", style: "Hatha", description: "" }),
    ).toEqual({ ok: true });
    expect(f.calls.insert[0]).toMatchObject({
      table: "library_classes",
      row: { title: "Slow flow", access: "members", duration_minutes: 45, style: "Hatha", description: null, created_by: "me" },
    });
  });

  it("only takes YouTube links", async () => {
    setup("teacher");
    expect(await addLibraryClass({ title: "x", url: "https://www.canva.com/design/a/b/view" })).toEqual({
      ok: false,
      error: "That doesn't look like a YouTube link.",
    });
  });

  it("hides and shows a class; students cannot", async () => {
    const f = setup("teacher");
    expect(await setLibraryPublished("k1", false)).toEqual({ ok: true });
    expect(f.calls.update[0].values).toEqual({ published: false });
    setup("student");
    expect(await setLibraryPublished("k1", true)).toEqual({ ok: false, error: "Only teachers can do that." });
  });
});

describe("updateLibraryClass", () => {
  it("saves a summary, length and style", async () => {
    const f = setup("teacher");
    expect(await updateLibraryClass("k1", { title: "Deep Stretch", description: "Long holds", durationMinutes: "45", style: "Yin" })).toEqual({ ok: true });
    expect(f.calls.update[0]).toMatchObject({
      table: "library_classes",
      values: { title: "Deep Stretch", description: "Long holds", duration_minutes: 45, style: "Yin" },
    });
  });

  it("changes the video link and who can watch", async () => {
    const f = setup("teacher");
    expect(
      await updateLibraryClass("k1", { title: "Deep Stretch", url: "https://youtu.be/dQw4w9WgXcQ", access: "free" }),
    ).toEqual({ ok: true });
    expect(f.calls.update[0].values).toMatchObject({ url: "https://youtu.be/dQw4w9WgXcQ", access: "free" });
    expect(await updateLibraryClass("k1", { title: "x", url: "https://vimeo.com/1" })).toEqual({
      ok: false,
      error: "That doesn't look like a YouTube link.",
    });
  });

  it("clears the length when left blank; students cannot edit", async () => {
    const f = setup("teacher");
    await updateLibraryClass("k1", { title: "Deep Stretch", description: "", durationMinutes: "", style: "" });
    expect(f.calls.update[0].values).toMatchObject({ description: null, duration_minutes: null, style: null });
    setup("student");
    expect(await updateLibraryClass("k1", { title: "x" })).toEqual({ ok: false, error: "Only teachers can do that." });
  });
});

describe("updateContent", () => {
  it("edits a virtual class's title, link and note, keeping its place", async () => {
    const f = setup("teacher");
    expect(
      await updateContent("l0", { type: "youtube", moduleId: MOD, title: "Sun A, slowly", url: "https://youtu.be/dQw4w9WgXcQ", contentNote: "Go gently" }),
    ).toEqual({ ok: true });
    const u = f.calls.update[0];
    expect(u.table).toBe("lessons");
    expect(u.values).toMatchObject({ title: "Sun A, slowly", url: "https://youtu.be/dQw4w9WgXcQ", content_note: "Go gently", kind: "youtube" });
    expect(u.values).not.toHaveProperty("sort");
  });

  it("edits a reflection's prompt, word targets and credit", async () => {
    const f = setup("teacher");
    expect(
      await updateContent("a1", {
        type: "assignment",
        moduleId: MOD,
        title: "Reflection: Meeting your shadow",
        assignmentKind: "essay",
        instructions: "New prompt",
        minWords: "300",
        maxWords: "600",
        creditMinutes: "45",
      }),
    ).toEqual({ ok: true });
    expect(f.calls.update[0]).toMatchObject({
      table: "assignments",
      values: { title: "Reflection: Meeting your shadow", instructions: "New prompt", min_words: 300, max_words: 600, credit_minutes: 45 },
    });
  });

  it("checks links the same way as adding", async () => {
    setup("teacher");
    expect(await updateContent("l0", { type: "youtube", moduleId: MOD, title: "x", url: "https://vimeo.com/1" })).toEqual({
      ok: false,
      error: "That doesn't look like a YouTube link.",
    });
  });

  it("hides and shows; students cannot", async () => {
    const f = setup("teacher");
    expect(await setContentPublished("lessons", "l0", false)).toEqual({ ok: true });
    expect(f.calls.update[0]).toMatchObject({ table: "lessons", values: { published: false } });
    setup("student");
    expect(await updateContent("l0", { type: "reading", moduleId: MOD, title: "x", body: "y" })).toEqual({ ok: false, error: "Only teachers can do that." });
  });
});

describe("lesson summaries", () => {
  it("saves a summary with a lesson edit", async () => {
    const f = setup("teacher");
    await updateContent("l0", { type: "reading", moduleId: MOD, title: "Intro", body: "Text", summary: "A short welcome." });
    expect(f.calls.update[0].values).toMatchObject({ summary: "A short welcome." });
  });
});

describe("saveQuiz", () => {
  const q = { prompt: "Yoga means", options: ["To stretch", "To yoke"], correctIndex: 1, explanation: "From yuj." };

  it("replaces the lecture's questions and answer keys", async () => {
    const f = setup("teacher");
    expect(await saveQuiz("l0", [q, { ...q, prompt: "Again" }])).toEqual({ ok: true });
    expect(f.calls.delete[0]).toMatchObject({ table: "lesson_quiz_questions", filters: [["lesson_id", "l0"]] });
    const questions = f.calls.insert.find((c) => c.table === "lesson_quiz_questions")!.row as unknown as Record<string, unknown>[];
    expect(questions.map((x) => [x.prompt, x.sort])).toEqual([
      ["Yoga means", 1],
      ["Again", 2],
    ]);
    const keys = f.calls.insert.find((c) => c.table === "lesson_quiz_keys")!.row as unknown as Record<string, unknown>[];
    expect(keys[0]).toEqual({ question_id: questions[0].id, correct_index: 1, explanation: "From yuj." });
  });

  it("a lecture from the content bank saves its quiz there and copies it to every module", async () => {
    const f = useFake({
      user: { id: "me" },
      tables: { profiles: [{ id: "me", role: "teacher" }], lessons: [{ id: "l9", module_id: MOD, sort: 1, bank_id: "b1" }], content_bank: [{ id: "b1" }] },
    });
    expect(await saveQuiz("l9", [q])).toEqual({ ok: true });
    expect(f.calls.update[0]).toMatchObject({
      table: "content_bank",
      values: { quiz: [{ prompt: "Yoga means", options: ["To stretch", "To yoke"], correct: 1, explanation: "From yuj." }] },
    });
    expect(f.calls.rpc).toEqual([{ fn: "sync_bank_quiz", args: { p_bank: "b1" } }]);
    expect(f.calls.delete).toHaveLength(0);
  });

  it("an empty list removes the quiz", async () => {
    const f = setup("teacher");
    expect(await saveQuiz("l0", [])).toEqual({ ok: true });
    expect(f.calls.insert).toHaveLength(0);
  });

  it("checks each question", async () => {
    setup("teacher");
    expect(await saveQuiz("l0", [{ ...q, options: ["Only one"] }])).toEqual({ ok: false, error: "Question 1 needs at least 2 answers." });
    expect(await saveQuiz("l0", [{ ...q, correctIndex: 5 }])).toEqual({ ok: false, error: "Question 1: pick which answer is right." });
    expect(await saveQuiz("l0", [{ ...q, prompt: " " }])).toEqual({ ok: false, error: "Question 1 needs a question." });
  });

  it("only teachers edit quizzes", async () => {
    setup("student");
    expect(await saveQuiz("l0", [q])).toEqual({ ok: false, error: "Only teachers can do that." });
  });
});

describe("one path per module", () => {
  function pathSetup(role: "teacher" | "student" = "teacher") {
    return useFake({
      user: { id: "me" },
      tables: {
        profiles: [{ id: "me", role }],
        modules: [{ id: MOD }],
        lessons: [{ id: "l1", module_id: MOD, sort: 1 }, { id: "l2", module_id: MOD, sort: 3 }],
        assignments: [{ id: "a1", module_id: MOD, sort: 2 }],
      },
    });
  }

  it("adds a new assignment after the last lesson or assignment", async () => {
    const f = pathSetup();
    await addContent({ type: "assignment", moduleId: MOD, title: "Reflection", instructions: "Write." });
    expect(placed(f).row).toMatchObject({ sort: 4 });
  });

  it("moves an assignment above the lesson before it, renumbering both tables", async () => {
    const f = pathSetup();
    expect(await moveModuleItem(MOD, "a1", "up")).toEqual({ ok: true });
    const sorts = Object.fromEntries(f.calls.update.map((u) => [u.filters.find(([c]) => c === "id")?.[1], [u.table, u.values.sort]]));
    expect(sorts).toEqual({ a1: ["assignments", 1], l1: ["lessons", 2] }); // l2 keeps 3: unchanged rows are left alone
  });

  it('says "That\'s already at the top." when the first item moves up', async () => {
    pathSetup();
    expect(await moveModuleItem(MOD, "l1", "up")).toEqual({ ok: false, error: "That's already at the top." });
  });

  it("lets only teachers reorder", async () => {
    const f = pathSetup("student");
    expect(await moveModuleItem(MOD, "a1", "up")).toEqual({ ok: false, error: "Only teachers can do that." });
    expect(f.calls.update.length).toBe(0);
  });

  it("saves a module's title and description", async () => {
    const f = pathSetup();
    expect(await updateModule(MOD, { title: " Foundations ", description: "Where it begins." })).toEqual({ ok: true });
    expect(f.calls.update[0]).toMatchObject({ table: "modules", values: { title: "Foundations", description: "Where it begins." } });
  });

  it('asks for a title: "Please give the module a title."', async () => {
    pathSetup();
    expect(await updateModule(MOD, { title: " ", description: "" })).toEqual({ ok: false, error: "Please give the module a title." });
  });
});

describe("deleteContent", () => {
  function delSetup(role: "teacher" | "student" = "teacher") {
    return useFake({
      user: { id: "me" },
      tables: {
        profiles: [{ id: "me", role }],
        lessons: [{ id: "l1", module_id: MOD }],
        assignments: [{ id: "a1", module_id: MOD }, { id: "a2", module_id: MOD }],
        submissions: [{ id: "s1", assignment_id: "a2" }],
      },
    });
  }

  it("deletes a lesson", async () => {
    const f = delSetup();
    expect(await deleteContent("lessons", "l1")).toEqual({ ok: true });
    expect(f.calls.delete).toEqual([{ table: "lessons", filters: [["id", "l1"]] }]);
  });

  it("deletes an assignment nobody has answered", async () => {
    const f = delSetup();
    expect(await deleteContent("assignments", "a1")).toEqual({ ok: true });
    expect(f.tables.assignments.map((a) => a.id)).toEqual(["a2"]);
  });

  it("keeps an assignment that has student work, and says to hide it instead", async () => {
    const f = delSetup();
    expect(await deleteContent("assignments", "a2")).toEqual({
      ok: false,
      error: "Students have already sent work for this, so it can't be deleted. Hide it instead to keep their work and hours.",
    });
    expect(f.calls.delete.length).toBe(0);
  });

  it("lets only teachers delete", async () => {
    const f = delSetup("student");
    expect(await deleteContent("lessons", "l1")).toEqual({ ok: false, error: "Only teachers can do that." });
    expect(f.calls.delete.length).toBe(0);
  });
});

describe("tracks and extras", () => {
  it("adds an assignment to an elective track, just for one student", async () => {
    const f = setup("teacher");
    f.tables.modules[0].program = "300HR";
    const ANA = "44444444-4444-4444-8444-444444444444";
    expect(
      await addContent({ type: "assignment", moduleId: MOD, title: "Make-up essay", instructions: "Write.", track: " Kundalini ", onlyFor: ANA }),
    ).toEqual({ ok: true });
    expect(f.calls.insert[0].row).toMatchObject({ track: "Kundalini", only_for: ANA });
  });
  it("keeps elective tracks to 300HR modules", async () => {
    const f = setup("teacher");
    f.tables.modules[0].program = "200HR";
    expect(await addContent({ type: "assignment", moduleId: MOD, title: "Essay", instructions: "Write.", track: "Kundalini" })).toEqual({
      ok: false,
      error: "Elective tracks are only for the 300HR program.",
    });
  });
  it("leaves both empty by default", async () => {
    const f = setup("teacher");
    await addContent({ type: "assignment", moduleId: MOD, title: "Essay", instructions: "Write." });
    expect(placed(f).row).toMatchObject({ track: null });
    expect(placed(f).row.only_for ?? null).toBeNull();
  });
});

describe("inline step edits", () => {
  function stepSetup() {
    return useFake({
      user: { id: "me" },
      tables: {
        profiles: [{ id: "me", role: "teacher" }],
        lessons: [
          { id: "l1", module_id: MOD, sort: 1, kind: "canva", url: "https://www.canva.com/design/DAG1/x/view", body: null },
          { id: "l2", module_id: MOD, sort: 3, kind: "youtube", url: "https://youtu.be/dQw4w9WgXcQ", body: null },
        ],
        assignments: [{ id: "a1", module_id: MOD, sort: 2, kind: "essay" }],
      },
    });
  }

  it("moves a step to the number typed", async () => {
    const f = stepSetup();
    expect(await moveModuleItemTo(MOD, "l2", 1)).toEqual({ ok: true });
    const sorts = Object.fromEntries(f.calls.update.map((u) => [u.filters.find(([c]) => c === "id")?.[1], u.values.sort]));
    expect(sorts).toEqual({ l2: 1, l1: 2, a1: 3 });
  });

  it("renames a step in place", async () => {
    const f = stepSetup();
    expect(await quickEditItem("assignments", "a1", { title: " Ethics reflection " })).toEqual({ ok: true });
    expect(f.calls.update[0]).toMatchObject({ table: "assignments", values: { title: "Ethics reflection" } });
  });

  it("changes an assignment's type", async () => {
    const f = stepSetup();
    expect(await quickEditItem("assignments", "a1", { kind: "reading" })).toEqual({ ok: true });
    expect(f.calls.update[0]).toMatchObject({ values: { kind: "reading" } });
  });

  it("changes a lesson's type when its link fits", async () => {
    const f = stepSetup();
    expect(await quickEditItem("lessons", "l2", { kind: "link" })).toEqual({ ok: true });
    expect(f.calls.update[0]).toMatchObject({ table: "lessons", values: { kind: "link" } });
  });

  it("asks to open Edit when the new type needs something the step doesn't have", async () => {
    stepSetup();
    expect(await quickEditItem("lessons", "l1", { kind: "youtube" })).toEqual({
      ok: false,
      error: "That type needs a YouTube link. Open Edit to change the link and the type together.",
    });
    expect(await quickEditItem("lessons", "l1", { kind: "reading" })).toEqual({
      ok: false,
      error: "A text lesson needs its text. Open Edit to add it and change the type together.",
    });
  });

  it("needs a title", async () => {
    stepSetup();
    expect(await quickEditItem("lessons", "l1", { title: "  " })).toEqual({ ok: false, error: "Please give it a title." });
  });
});

describe("moveItemToModule", () => {
  const OTHER = "55555555-5555-4555-8555-555555555555";
  const ADV = "66666666-6666-4666-8666-666666666666";
  function moveSetup(role = "teacher") {
    return useFake({
      user: { id: "me" },
      tables: {
        profiles: [{ id: "me", role }],
        modules: [
          { id: MOD, program: "200HR", number: 1 },
          { id: OTHER, program: "200HR", number: 2 },
          { id: ADV, program: "300HR", number: 1 },
        ],
        lessons: [
          { id: "l1", module_id: MOD, sort: 1, track: null },
          { id: "l9", module_id: OTHER, sort: 4, track: null },
        ],
        assignments: [
          { id: "a1", module_id: MOD, sort: 2, category_id: "cat-200", track: null },
          { id: "a9", module_id: OTHER, sort: 5, category_id: null, track: null },
        ],
      },
    });
  }

  it("puts a step at the end of the other module, keeping its student work and quiz with it", async () => {
    const f = moveSetup();
    expect(await moveItemToModule("lessons", "l1", OTHER)).toEqual({ ok: true });
    expect(f.calls.update).toHaveLength(1);
    expect(f.calls.update[0]).toMatchObject({ table: "lessons", values: { module_id: OTHER, sort: 6 } });
  });
  it("keeps an assignment's hours category within the same training", async () => {
    const f = moveSetup();
    await moveItemToModule("assignments", "a1", OTHER);
    expect(f.calls.update[0].values).toEqual({ module_id: OTHER, sort: 6 });
  });
  it("clears the hours category and elective track when it moves to the other training", async () => {
    const f = moveSetup();
    await moveItemToModule("assignments", "a1", ADV);
    expect(f.calls.update[0].values).toEqual({ module_id: ADV, sort: 1, category_id: null, track: null });
  });
  it("says when it's already there, or the module is gone", async () => {
    moveSetup();
    expect(await moveItemToModule("lessons", "l1", MOD)).toEqual({ ok: false, error: "It's already in that module." });
    expect(await moveItemToModule("lessons", "l1", "77777777-7777-4777-8777-777777777777")).toEqual({
      ok: false,
      error: "We couldn't find that module.",
    });
  });
  it("is for teachers", async () => {
    moveSetup("student");
    expect(await moveItemToModule("lessons", "l1", OTHER)).toEqual({ ok: false, error: "Only teachers can do that." });
  });
});
