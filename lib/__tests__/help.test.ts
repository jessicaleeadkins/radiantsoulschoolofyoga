import { HELP, HELP_TOPICS, helpFor, searchHelp } from "@/lib/help";

describe("help", () => {
  it("files every answer under a known topic, with a unique id", () => {
    expect(HELP.every((h) => (HELP_TOPICS as readonly string[]).includes(h.topic))).toBe(true);
    expect(new Set(HELP.map((h) => h.id)).size).toBe(HELP.length);
  });
  it("shows members no teaching or training answers, and teachers everything", () => {
    const member = helpFor("member").map((h) => h.topic);
    expect(member).not.toContain("Teaching");
    expect(member).not.toContain("Training");
    expect(helpFor("teacher")).toHaveLength(HELP.length);
  });
  it("finds answers containing every word typed", () => {
    const found = searchHelp(helpFor("trainee"), "essay teacher");
    expect(found.map((h) => h.id)).toContain("submit");
    expect(searchHelp(helpFor("trainee"), "  ")).toHaveLength(helpFor("trainee").length);
    expect(searchHelp(helpFor("trainee"), "zzzz")).toHaveLength(0);
  });
});
