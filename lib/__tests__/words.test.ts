import { countWords, wordLimitError } from "@/lib/words";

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
  it("accepts anything at or above the minimum, even past the target", () => {
    expect(wordLimitError(300, 300, 500)).toBeNull();
    expect(wordLimitError(640, 300, 500)).toBeNull();
    expect(wordLimitError(5, null, null)).toBeNull();
  });
});
