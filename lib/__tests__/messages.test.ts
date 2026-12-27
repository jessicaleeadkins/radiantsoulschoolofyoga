import { parseAudience, readThread, sentLine } from "@/lib/messages";

const ID = "11111111-1111-4111-8111-111111111111";

describe("messages", () => {
  it("reads who a message is for", () => {
    expect(parseAudience(`person:${ID}`)).toEqual({ kind: "person", id: ID });
    expect(parseAudience(`cohort:${ID}`)).toEqual({ kind: "cohort", id: ID });
    expect(parseAudience("training:200HR")).toEqual({ kind: "training", code: "200HR" });
    expect(parseAudience("graduates:300HR")).toEqual({ kind: "graduates", code: "300HR" });
    expect(parseAudience("members")).toEqual({ kind: "members" });
    expect(parseAudience("person:nope")).toBeNull();
    expect(parseAudience("everyone")).toBeNull();
    expect(parseAudience(3)).toBeNull();
  });

  it("reads a conversation", () => {
    const t = readThread({
      id: ID,
      subject: "Welcome",
      staff_name: "Tara",
      student_name: "Sam",
      student_id: ID,
      mine: true,
      can_reply: true,
      messages: [{ id: "m1", body: "Hi", created_at: "2026-12-27T15:00:00Z", sender_name: "Tara", from_staff: true, mine: true }, null],
    });
    expect(t?.messages).toHaveLength(1);
    expect(t?.can_reply).toBe(true);
    expect(readThread(null)).toBeNull();
  });

  it("says how a send went", () => {
    expect(sentLine(1)).toBe("Sent.");
    expect(sentLine(12)).toMatch(/^Sent to 12 people\./);
  });
});
