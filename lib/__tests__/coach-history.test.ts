import { areasFrom, historyHref, isHistoryKind, pageNumber, trendChange } from "@/lib/coach-history";

const s = (label: string, score: number | null, key = label) => ({ key, label, score });

describe("areasFrom", () => {
  it("waits for three scored practices", () => {
    expect(areasFrom([[s("Breath", 5)], [s("Breath", 5)]])).toEqual({ strong: [], work: [] });
  });
  it("finds strengths and what to work on, skipping what wasn't judged enough", () => {
    const card = [s("Language", 5), s("Breath", 4), s("Alignment", 2), s("Clarity", 3), s("Theme", null), s("Meets it", 0, "challenge")];
    const got = areasFrom([card, card, card, [s("Sanskrit", 0)], null]);
    expect(got.strong.map((a) => a.label)).toEqual(["Language", "Breath"]);
    expect(got.work.map((a) => [a.label, a.average])).toEqual([["Alignment", 2], ["Clarity", 3]]);
  });
  it("never calls a low score a strength, or a near-perfect one something to work on", () => {
    expect(areasFrom([[s("A", 1)], [s("A", 1)], [s("A", 1)]])).toMatchObject({ strong: [], work: [{ label: "A" }] });
    const high = [s("A", 5), s("B", 5), s("C", 5)];
    expect(areasFrom([high, high, high]).work).toEqual([]);
  });
});

describe("history addresses", () => {
  it("compares the latest three with the first three", () => {
    expect(trendChange([50, 50, 50, 60, 70, 80])).toBe(20);
    expect(trendChange([50, 90])).toBeNull();
  });
  it("keeps the student while filtering and paging", () => {
    expect(historyHref("/teach/coach?student=x", "cue", 2)).toBe("/teach/coach?student=x&kind=cue&page=2");
    expect(historyHref("/app/coach/history", null)).toBe("/app/coach/history");
  });
  it("ignores odd addresses", () => {
    expect([pageNumber("-1"), pageNumber("x"), pageNumber(undefined), pageNumber("3")]).toEqual([1, 1, 1, 3]);
    expect([isHistoryKind("assist"), isHistoryKind("nope")]).toEqual([true, false]);
  });
});
