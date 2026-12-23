vi.mock("@/lib/supabase/server", async () => (await import("@/test/mockServer")).serverMock());
vi.mock("next/cache", async () => (await import("@/test/mockServer")).cacheMock());
import { useFake } from "@/test/mockServer";
import {
  addLiveClass,
  addRecording,
  deleteAnnouncement,
  deleteLiveClass,
  postAnnouncement,
  setAnnouncementPublished,
  updateAnnouncement,
  updateLiveClass,
} from "@/app/teach/community/actions";

const CLASS = "55555555-5555-4555-8555-555555555555";

function setup(role: "teacher" | "student") {
  return useFake({
    user: { id: "me" },
    tables: {
      profiles: [{ id: "me", role }],
      live_classes: [{ id: CLASS, title: "Sunday flow", access: "free", recording_class_id: null }],
    },
  });
}

describe("postAnnouncement", () => {
  it("posts to the audience chosen", async () => {
    const f = setup("teacher");
    expect(await postAnnouncement({ title: "New workshop", body: "Join us Saturday", audience: "members", linkUrl: "" })).toEqual({ ok: true });
    expect(f.calls.insert[0]).toMatchObject({
      table: "announcements",
      row: { title: "New workshop", body: "Join us Saturday", audience: "members", link_url: null, created_by: "me" },
    });
  });

  it('needs a message: "Write the announcement."', async () => {
    setup("teacher");
    expect(await postAnnouncement({ title: "Hi", body: " ", audience: "everyone" })).toEqual({ ok: false, error: "Write the announcement." });
  });

  it("only takes https links", async () => {
    setup("teacher");
    expect(await postAnnouncement({ title: "Hi", body: "x", audience: "everyone", linkUrl: "javascript:alert(1)" })).toEqual({
      ok: false,
      error: "Links need to start with https://",
    });
  });

  it("students cannot post, hide or delete", async () => {
    setup("student");
    const no = { ok: false, error: "Only teachers can do that." };
    expect(await postAnnouncement({ title: "Hi", body: "x", audience: "everyone" })).toEqual(no);
    expect(await setAnnouncementPublished("a1", false)).toEqual(no);
    expect(await deleteAnnouncement("a1")).toEqual(no);
  });

  it("hides and deletes", async () => {
    const f = setup("teacher");
    expect(await setAnnouncementPublished("a1", false)).toEqual({ ok: true });
    expect(f.calls.update[0]).toMatchObject({ table: "announcements", values: { published: false } });
    expect(await deleteAnnouncement("a1")).toEqual({ ok: true });
    expect(f.calls.delete[0]).toMatchObject({ table: "announcements" });
  });
});

describe("addLiveClass", () => {
  it("saves the class in Eastern time and its link separately", async () => {
    const f = setup("teacher");
    expect(
      await addLiveClass({
        title: "Sunday flow",
        startsAt: "2026-12-20T18:00",
        durationMinutes: "60",
        access: "free",
        joinUrl: "https://zoom.us/j/123",
        description: "",
      }),
    ).toEqual({ ok: true });
    const [cls] = f.calls.insert.find((c) => c.table === "live_classes")!.row as unknown as Record<string, unknown>[];
    expect(cls).toMatchObject({ title: "Sunday flow", starts_at: "2026-12-20T23:00:00.000Z", duration_minutes: 60, access: "free", created_by: "me", series_id: null });
    const [link] = f.calls.insert.find((c) => c.table === "live_class_links")!.row as unknown as Record<string, unknown>[];
    expect(link).toEqual({ class_id: cls.id, join_url: "https://zoom.us/j/123" });
  });

  it("saves a paid workshop that's also in person", async () => {
    const f = setup("teacher");
    expect(
      await addLiveClass({
        title: "Backbends",
        startsAt: "2026-12-20T18:00",
        durationMinutes: "120",
        access: "members",
        joinUrl: "https://zoom.us/j/9",
        kind: "workshop",
        priceDollars: "$40",
        inPerson: "on",
        location: "St. Albans Yoga Fitness",
      }),
    ).toEqual({ ok: true });
    const [cls] = f.calls.insert.find((c) => c.table === "live_classes")!.row as unknown as Record<string, unknown>[];
    expect(cls).toMatchObject({ kind: "workshop", price_cents: 4000, in_person: true, location: "St. Albans Yoga Fitness" });
  });

  it("uses the default price and live stream only unless set", async () => {
    const f = setup("teacher");
    await addLiveClass({ title: "Flow", startsAt: "2026-12-20T18:00", durationMinutes: "60", access: "members", joinUrl: "https://zoom.us/j/1" });
    const [cls] = f.calls.insert.find((c) => c.table === "live_classes")!.row as unknown as Record<string, unknown>[];
    expect(cls).toMatchObject({ kind: "class", price_cents: null, in_person: false, location: null });
  });

  it('needs a time: "Pick a day and time."', async () => {
    setup("teacher");
    expect(await addLiveClass({ title: "x", startsAt: "", durationMinutes: "60", access: "members", joinUrl: "https://zoom.us/j/1" })).toEqual({
      ok: false,
      error: "Pick a day and time.",
    });
  });
});

describe("addRecording", () => {
  it("puts the recording in the library for members, with the class's title, and links it", async () => {
    const f = setup("teacher");
    expect(await addRecording(CLASS, "https://youtu.be/dQw4w9WgXcQ")).toEqual({ ok: true });
    const lib = f.calls.insert.find((c) => c.table === "library_classes")!;
    expect(lib.row).toMatchObject({ title: "Sunday flow", url: "https://youtu.be/dQw4w9WgXcQ", access: "members", created_by: "me" });
    expect(f.calls.update[0]).toMatchObject({ table: "live_classes", values: { recording_class_id: lib.row.id } });
  });

  it("only takes YouTube links", async () => {
    setup("teacher");
    expect(await addRecording(CLASS, "https://vimeo.com/1")).toEqual({ ok: false, error: "That doesn't look like a YouTube link." });
  });
});

describe("recurring live classes", () => {
  it("creates a series and one class per date, each with its link", async () => {
    const f = setup("teacher");
    expect(
      await addLiveClass({
        title: "Sunday flow",
        startsAt: "2026-12-20T18:00",
        durationMinutes: "60",
        access: "members",
        joinUrl: "https://zoom.us/j/9",
        repeat: "weekly",
        every: "2",
        weekdays: ["0"],
        until: "2027-01-31",
      }),
    ).toEqual({ ok: true });
    const series = f.calls.insert.find((c) => c.table === "live_class_series")!;
    expect(series.row).toMatchObject({ freq: "weekly", every: 2, weekdays: [0], until: "2027-01-31" });
    const classes = f.calls.insert.find((c) => c.table === "live_classes")!.row as unknown as Record<string, unknown>[];
    expect(classes.map((c) => c.starts_at)).toEqual([
      "2026-12-20T23:00:00.000Z",
      "2027-01-03T23:00:00.000Z",
      "2027-01-17T23:00:00.000Z",
      "2027-01-31T23:00:00.000Z",
    ]);
    expect(classes.every((c) => c.series_id === series.row.id)).toBe(true);
    const links = f.calls.insert.find((c) => c.table === "live_class_links")!.row as unknown as Record<string, unknown>[];
    expect(links).toHaveLength(4);
  });

  it('needs an end date: "Pick the last day it repeats."', async () => {
    setup("teacher");
    expect(
      await addLiveClass({ title: "x", startsAt: "2026-12-20T18:00", durationMinutes: "60", access: "free", joinUrl: "https://zoom.us/j/1", repeat: "daily", until: "" }),
    ).toEqual({ ok: false, error: "Pick the last day it repeats." });
  });
});

describe("editing live classes", () => {
  function withSeries() {
    return useFake({
      user: { id: "me" },
      tables: {
        profiles: [{ id: "me", role: "teacher" }],
        live_classes: [
          { id: "c1", series_id: "s1", starts_at: "2026-12-20T23:00:00.000Z", title: "Flow" },
          { id: "c2", series_id: "s1", starts_at: "2026-12-27T23:00:00.000Z", title: "Flow" },
          { id: "c3", series_id: "s1", starts_at: "2027-01-03T23:00:00.000Z", title: "Flow" },
        ],
        live_class_links: [{ class_id: "c1" }, { class_id: "c2" }, { class_id: "c3" }],
      },
    });
  }
  const input = { title: "Slow flow", startsAt: "2026-12-27T18:30", durationMinutes: "75", access: "free", joinUrl: "https://zoom.us/j/2", description: "" };

  it("just this class", async () => {
    const f = withSeries();
    expect(await updateLiveClass("c2", input, "one")).toEqual({ ok: true });
    expect(f.tables.live_classes.map((c) => c.title)).toEqual(["Flow", "Slow flow", "Flow"]);
    expect(f.tables.live_classes[1].starts_at).toBe("2026-12-27T23:30:00.000Z");
  });

  it("this and all later classes keep their own dates and move by the same amount", async () => {
    const f = withSeries();
    expect(await updateLiveClass("c2", input, "later")).toEqual({ ok: true });
    expect(f.tables.live_classes.map((c) => c.title)).toEqual(["Flow", "Slow flow", "Slow flow"]);
    expect(f.tables.live_classes.map((c) => c.starts_at)).toEqual([
      "2026-12-20T23:00:00.000Z",
      "2026-12-27T23:30:00.000Z",
      "2027-01-03T23:30:00.000Z",
    ]);
    expect(f.tables.live_class_links.filter((l) => l.join_url === "https://zoom.us/j/2")).toHaveLength(2);
  });

  it("deletes this and all later classes", async () => {
    const f = withSeries();
    expect(await deleteLiveClass("c2", "later")).toEqual({ ok: true });
    expect(f.tables.live_classes.map((c) => c.id)).toEqual(["c1"]);
  });
});

describe("updateAnnouncement", () => {
  it("edits the title, message, link and audience", async () => {
    const f = setup("teacher");
    expect(await updateAnnouncement("a1", { title: "New time", body: "Now at 11", audience: "everyone", linkUrl: "" })).toEqual({ ok: true });
    expect(f.calls.update[0]).toMatchObject({ table: "announcements", values: { title: "New time", body: "Now at 11", audience: "everyone", link_url: null } });
  });
});
