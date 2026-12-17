import { answersError, kindLabel, promptsField, promptsToDb, readAnswerNotes, readAnswers, readPrompts } from "@/lib/guided";

describe("guided reflections", () => {
  const prompts = [
    { id: "a", text: "What did you notice?", minWords: 2, maxWords: 4 },
    { id: "b", text: "What will you change?", minWords: 1, maxWords: 2000 },
  ];

  it("checks every answer against its own prompt's limits", () => {
    expect(answersError(prompts, { a: "my breath", b: "pace" })).toBeNull();
    expect(answersError(prompts, { a: "breath", b: "pace" })?.message).toBe("Prompt 1 needs at least 2 words. It has 1.");
    expect(answersError(prompts, { a: "one two three four five", b: "pace" })?.message).toBe("Prompt 1 can be up to 4 words. It has 5.");
    expect(answersError(prompts, { a: "my breath" })).toEqual({ promptId: "b", message: "Prompt 2 still needs an answer." });
    expect(answersError([prompts[0]], { a: "" })?.message).toBe("Please write your answer before you send it.");
    expect(answersError([prompts[0]], { a: "hi" })?.message).toBe("Your answer needs at least 2 words. It has 1.");
  });

  it("reads prompts from the form, holding each to 2,000 words", () => {
    const ok = promptsField.safeParse(JSON.stringify([{ id: "a", text: " Q ", minWords: "50", maxWords: "2000" }]));
    expect(ok.success && ok.data).toEqual([{ id: "a", text: "Q", minWords: 50, maxWords: 2000 }]);
    expect(promptsField.safeParse(JSON.stringify([{ id: "a", text: "Q", minWords: 50, maxWords: 2001 }])).success).toBe(false);
    expect(promptsField.safeParse(JSON.stringify([{ id: "a", text: "Q", minWords: 400, maxWords: 300 }])).success).toBe(false);
    expect(promptsField.safeParse(JSON.stringify([{ id: "a", text: " ", minWords: 50, maxWords: 300 }])).success).toBe(false);
    expect(promptsField.safeParse("").success).toBe(true);
  });

  it("round-trips prompts, answers and notes through the database shape", () => {
    expect(readPrompts(promptsToDb(prompts))).toEqual(prompts);
    expect(readPrompts([{ nope: true }, null])).toEqual([]);
    expect(readAnswers([{ prompt_id: "a", prompt: "Q", text: "A" }])).toEqual([{ promptId: "a", prompt: "Q", text: "A" }]);
    expect(readAnswerNotes({ a: "Say more.", b: " ", c: 3 })).toEqual({ a: "Say more." });
  });

  it("names each kind", () => {
    expect(kindLabel("guided")).toBe("Guided reflection");
    expect(kindLabel("essay")).toBe("Reflective essay");
  });
});

describe("switching between an essay and a guided reflection", () => {
  it("makes the essay prompt Prompt 1", async () => {
    const { promptsFromEssay } = await import("@/lib/guided");
    expect(promptsFromEssay("  Write about svadhyaya.  ", () => "p1")).toEqual([{ id: "p1", text: "Write about svadhyaya.", minWords: 50, maxWords: 2000 }]);
  });
  it("combines the prompts, numbered, under the introduction", async () => {
    const { essayFromPrompts } = await import("@/lib/guided");
    expect(
      essayFromPrompts("Reflect on week one.", [
        { id: "a", text: "What did you notice?", minWords: 50, maxWords: 2000 },
        { id: "b", text: " ", minWords: 50, maxWords: 2000 },
        { id: "c", text: "What will you change?", minWords: 50, maxWords: 300 },
      ]),
    ).toBe("Reflect on week one.\n\n1. What did you notice?\n\n2. What will you change?");
    expect(essayFromPrompts("", [{ id: "a", text: "Only one", minWords: 50, maxWords: 2000 }])).toBe("1. Only one");
  });
});
