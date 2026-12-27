import { bellLabel, iconFor, timeAgo } from "@/lib/notifications";

describe("timeAgo", () => {
  const now = new Date("2027-01-15T17:00:00Z");
  it("reads like Facebook", () => {
    expect(timeAgo("2027-01-15T16:59:30Z", now)).toBe("just now");
    expect(timeAgo("2027-01-15T16:55:00Z", now)).toBe("5m");
    expect(timeAgo("2027-01-15T14:00:00Z", now)).toBe("3h");
    expect(timeAgo("2027-01-13T17:00:00Z", now)).toBe("2d");
    expect(timeAgo("2027-01-01T17:00:00Z", now)).toBe("Jan 1");
  });
});

describe("bellLabel", () => {
  it("shows nothing at zero and 9+ past nine", () => {
    expect(bellLabel(0)).toBeNull();
    expect(bellLabel(3)).toBe("3");
    expect(bellLabel(12)).toBe("9+");
  });
});

describe("iconFor", () => {
  it("picks a picture for each kind", () => {
    expect(iconFor("forum_reply")).toBe("chat");
    expect(iconFor("message")).toBe("mail");
    expect(iconFor("payment")).toBe("check");
  });
});
