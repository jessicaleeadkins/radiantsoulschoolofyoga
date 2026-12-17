import { POSES } from "@/lib/coach";
import { figureFor, hasFigure, matchPose, poseKeyOf } from "@/lib/poses";

describe("matchPose", () => {
  const m = (s: string) => matchPose(s, POSES);
  it("finds a pose by English name, Sanskrit or a common nickname", () => {
    expect(m("Downward-Facing Dog (Adho Mukha Svanasana)")).toBe("downward-facing-dog");
    expect(m("Down dog, 5 breaths")).toBe("downward-facing-dog");
    expect(m("chaturanga")).toBe("four-limbed-staff");
    expect(m("Savasana")).toBe("corpse-pose");
    expect(m("Uttanasana")).toBe("standing-forward-fold");
  });
  it("tells Warrior I, II and III apart, and seated from standing folds", () => {
    expect(m("Warrior I")).toBe("warrior-i");
    expect(m("Warrior II (Virabhadrasana II)")).toBe("warrior-ii");
    expect(m("warrior 3")).toBe("warrior-iii");
    expect(m("Seated Forward Fold")).toBe("seated-forward-fold");
    expect(m("Revolved Triangle")).toBe("revolved-triangle");
    expect(m("Seated Mountain (chair)")).toBe("seated-mountain");
  });
  it("shows a flow with a pose from it, and gives nothing for what it doesn't know", () => {
    expect(m("Sun Salutation A")).toBe("upward-salute");
    expect(m("Aerial Cocoon (aerial)")).toBeNull();
    expect(m("Spiral down to the mat")).toBeNull();
  });
});

describe("figures", () => {
  it("draws every pose in the Coach's list except the aerial ones", () => {
    const missing = POSES.filter((p) => !hasFigure(poseKeyOf(p)) && !matchPose(p, POSES));
    expect(missing).toEqual(["Aerial Inversion (aerial)", "Aerial Cocoon (aerial)"]);
  });
  it("sits each figure on its floor, inside its box", () => {
    for (const p of POSES) {
      const f = figureFor(poseKeyOf(p));
      if (!f) continue;
      const [x, y, w, h] = f.box;
      const pts = [...f.near.flat(), ...f.far.flat(), ...f.spine];
      for (const [px, py] of pts) {
        expect([p, px >= x && px <= x + w && py >= y && py <= f.floor + 0.01]).toEqual([p, true]);
      }
    }
  });
});
