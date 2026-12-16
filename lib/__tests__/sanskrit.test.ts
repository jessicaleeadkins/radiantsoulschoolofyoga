import { CATEGORIES, DECK, deckStats, dueCards, review } from "@/lib/sanskrit";

describe("the deck", () => {
  it("has a card for every category, each with a pronunciation and meaning, and no repeats", () => {
    for (const c of CATEGORIES) expect(DECK.some((d) => d.category === c)).toBe(true);
    expect(DECK.every((d) => d.say && d.meaning)).toBe(true);
    expect(new Set(DECK.map((d) => d.term)).size).toBe(DECK.length);
    expect(DECK.length > 90).toBe(true);
  });
});

describe("review", () => {
  it("moves a known card up a box and brings it back later", () => {
    expect(review(null, "Prana", true, "2027-01-15")).toEqual({ term: "Prana", box: 1, due_on: "2027-01-15", reviews: 1 });
    expect(review({ term: "Prana", box: 2, due_on: "2027-01-15", reviews: 3 }, "Prana", true, "2027-01-15")).toEqual({
      term: "Prana",
      box: 3,
      due_on: "2027-01-18",
      reviews: 4,
    });
    expect(review({ term: "Prana", box: 5, due_on: "2027-01-15", reviews: 9 }, "Prana", true, "2027-01-15").box).toBe(5);
  });
  it("starts a missed card over today", () => {
    expect(review({ term: "Prana", box: 4, due_on: "2027-01-15", reviews: 5 }, "Prana", false, "2027-01-15")).toEqual({
      term: "Prana",
      box: 1,
      due_on: "2027-01-15",
      reviews: 6,
    });
  });
});

describe("dueCards and deckStats", () => {
  const deck = DECK.slice(0, 5);
  const progress = [
    { term: deck[0].term, box: 3, due_on: "2027-01-14", reviews: 2 },
    { term: deck[1].term, box: 1, due_on: "2027-01-15", reviews: 1 },
    { term: deck[2].term, box: 5, due_on: "2027-02-01", reviews: 6 },
  ];
  it("shows due cards first, lowest box first, then new ones", () => {
    expect(dueCards(deck, progress, "2027-01-15").map((c) => c.term)).toEqual([deck[1].term, deck[0].term, deck[3].term, deck[4].term]);
    expect(dueCards(deck, progress, "2027-01-15", 2)).toHaveLength(2);
  });
  it("counts learned, learning and new", () => {
    expect(deckStats(deck, progress)).toEqual({ learned: 1, learning: 2, fresh: 2 });
  });
});
