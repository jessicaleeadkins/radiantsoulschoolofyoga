import { hoursLabel, lengthLabel, recordingSchema, secondsToFinish } from "@/lib/recordings";

describe("recorded lectures", () => {
  it("says how long a recording is and what it adds", () => {
    expect(lengthLabel(45)).toBe("45 min");
    expect(lengthLabel(90)).toBe("1 hr 30 min");
    expect(lengthLabel(120)).toBe("2 hr");
    expect(hoursLabel(90)).toBe("1.5 hours");
    expect(hoursLabel(60)).toBe("1 hour");
  });

  it("counts once 90% has played", () => {
    expect(secondsToFinish(100)).toBe(5400);
    expect(secondsToFinish(100, 6000)).toBe(5400);
    expect(secondsToFinish(100, 1000)).toBe(900);
  });

  it("needs a YouTube link and a length", () => {
    const ok = recordingSchema.safeParse({ title: "Yamas", url: "https://youtu.be/dQw4w9WgXcQ", minutes: "90", categoryId: "", recordedOn: "", published: "on", program: "300HR", moduleId: "" });
    expect(ok.success && ok.data).toMatchObject({ title: "Yamas", minutes: 90, categoryId: null, recordedOn: null, published: true, program: "300HR", moduleId: null });
    const bad = recordingSchema.safeParse({ title: "Yamas", url: "https://vimeo.com/1", minutes: "90", program: "200HR" });
    expect(bad.success).toBe(false);
  });
});
