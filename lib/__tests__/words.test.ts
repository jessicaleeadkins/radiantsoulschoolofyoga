import { countWords, DEFAULT_ESSAY_MAX_WORDS, wordLimitError } from "@/lib/words";

describe("countWords", () => {
  it("counts words across spaces, new lines and punctuation", () => {
    expect(countWords("")).toBe(0);
    expect(countWords("   ")).toBe(0);
    expect(countWords("Breath is the bridge.")).toBe(4);
    expect(countWords("Ahimsa—non-harming\n\nbegins   within.")).toBe(4);
  });
});

describe("wordLimitError", () => {
  it("asks for more words when an essay is too short", () => {
    expect(wordLimitError(212, 300, 500)).toBe("Please write at least 300 words. You have 212.");
  });
  it("accepts anything from the minimum up to the maximum", () => {
    expect(wordLimitError(300, 300, 3000)).toBeNull();
    expect(wordLimitError(3000, 300, 3000)).toBeNull();
    expect(wordLimitError(5, null, null)).toBeNull();
  });
  it("asks for fewer words past the maximum, which is 3,000 unless a teacher raises it", () => {
    expect(DEFAULT_ESSAY_MAX_WORDS).toBe(3000);
    expect(wordLimitError(3214, 300, 3000)).toBe("Please keep it to 3,000 words or fewer. You have 3,214.");
    expect(wordLimitError(3214, 300, 5000)).toBeNull();
  });
});
