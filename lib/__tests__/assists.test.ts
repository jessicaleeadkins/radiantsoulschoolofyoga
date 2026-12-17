import { assistResult, gradePlacement, parseDrafts, readAnswer, type AssistKey } from "@/lib/assists";
import { regionPoints } from "@/lib/poses";
import { REGIONS } from "@/lib/assists";

const key: AssistKey = {
  should_touch: true,
  regions: ["shoulder-blades", "sacrum"],
  directions: { "shoulder-blades": "lengthen", sacrum: "lengthen" },
  key_cue: "Broaden across your upper back.",
  alternative: "Offer blocks under the hands.",
  why: "Creates space at the neck.",
  contraindications: "Shoulder injury.",
};
const noTouch: AssistKey = { ...key, should_touch: false, regions: [], directions: {} };

describe("readAnswer", () => {
  it("keeps known places and ways only, and none when not touching", () => {
    expect(readAnswer({ touch: true, hands: { sacrum: "lengthen", elbows: "ground", hips: "push" }, consent: " May I? ", cue: "Breathe." })).toEqual({
      touch: true,
      consent: "May I?",
      hands: { sacrum: "lengthen" },
      cue: "Breathe.",
    });
    expect(readAnswer({ touch: false, hands: { sacrum: "lengthen" }, cue: "A block" })?.hands).toEqual({});
  });
});

describe("gradePlacement", () => {
  it("full marks for the right places, the right way", () => {
    const p = gradePlacement({ touch: true, consent: "", cue: "", hands: { "shoulder-blades": "lengthen", sacrum: "lengthen" } }, key);
    expect(p.scores).toEqual({ decision: 5, placement: 5, direction: 5 });
  });
  it("partial marks for a missed place, an extra one, or another direction", () => {
    const p = gradePlacement({ touch: true, consent: "", cue: "", hands: { sacrum: "ground", knees: "ground" } }, key);
    expect(p.matched).toEqual(["sacrum"]);
    expect(p.missed).toEqual(["shoulder-blades"]);
    expect(p.extra).toEqual(["knees"]);
    expect(p.scores).toEqual({ decision: 5, placement: 3, direction: 0 });
  });
  it("no touch when touch fits loses the decision and placement", () => {
    expect(gradePlacement({ touch: false, consent: "", cue: "A block", hands: {} }, key).scores).toEqual({ decision: 0, placement: 0, direction: null });
  });
  it("touching when it shouldn't is flagged; holding back is full marks", () => {
    const touched = gradePlacement({ touch: true, consent: "", cue: "", hands: { sacrum: "steady" } }, noTouch);
    expect(touched.unsafe).toBe(true);
    expect(touched.scores.decision).toBe(0);
    const held = gradePlacement({ touch: false, consent: "", cue: "Bolster", hands: {} }, noTouch);
    expect(held).toMatchObject({ unsafe: false, scores: { decision: 5, placement: null, direction: null } });
  });
});

describe("assistResult", () => {
  const s = { id: "s1", pose: "Downward-Facing Dog", title: "Shoulders", situation: "Shoulders creep up." };
  const a = { touch: true, consent: "May I?", cue: "Breathe.", hands: { "shoulder-blades": "lengthen" as const, sacrum: "lengthen" as const } };
  it("combines the key's scores with the coach's notes and reveals the key", () => {
    const raw = `{"consent":{"score":4,"note":"Clear ask."},"cue":{"score":3,"note":"Add the breath."},"strengths":["Kind"],"improvements":["Shorter"],"safety":""}`;
    const r = assistResult(raw, s, key, a, gradePlacement(a, key))!;
    expect(r.scores!.map((x) => [x.key, x.score])).toEqual([
      ["decision", 5],
      ["placement", 5],
      ["direction", 5],
      ["consent", 4],
      ["cue", 3],
    ]);
    expect(r.overall).toBe(88);
    expect(r.assist?.key.regions).toEqual(["shoulder-blades", "sacrum"]);
  });
  it("needs the coach's scores", () => {
    expect(assistResult("no json", s, key, a, gradePlacement(a, key))).toBeNull();
  });
});

describe("parseDrafts", () => {
  it("keeps sound drafts and drops ones without places or a no-touch option", () => {
    const raw = JSON.stringify({
      scenarios: [
        { title: "Heavy heels", situation: "Heels lift.", should_touch: true, regions: ["hips", "elbows"], directions: { hips: "lengthen" } },
        { title: "No places", situation: "x", should_touch: true, regions: [] },
        { title: "Flinches", situation: "They flinch.", should_touch: false, alternative: "A verbal cue." },
        { title: "No option", situation: "y", should_touch: false },
      ],
    });
    const d = parseDrafts(raw);
    expect(d.map((x) => x.title)).toEqual(["Heavy heels", "Flinches"]);
    expect(d[0].regions).toEqual(["hips"]);
    expect(d[0].directions).toEqual({ hips: "lengthen" });
  });
});

describe("body map", () => {
  it("has a place on the figure for every region", () => {
    const pts = regionPoints("downward-facing-dog")!;
    expect(REGIONS.every((r) => Array.isArray(pts[r.key]))).toBe(true);
  });
});
