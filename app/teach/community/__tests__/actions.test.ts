vi.mock("@/lib/supabase/server", async () => (await import("@/test/mockServer")).serverMock());
vi.mock("next/cache", async () => (await import("@/test/mockServer")).cacheMock());
import { useFake } from "@/test/mockServer";
import {
  addLiveClass,
  addRecording,
  deleteAnnouncement,
  postAnnouncement,
  setAnnouncementPublished,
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
    const cls = f.calls.insert.find((c) => c.table === "live_classes")!;
    expect(cls.row).toMatchObject({ title: "Sunday flow", starts_at: "2026-12-20T23:00:00.000Z", duration_minutes: 60, access: "free", created_by: "me" });
    const link = f.calls.insert.find((c) => c.table === "live_class_links")!;
    expect(link.row).toEqual({ class_id: cls.row.id, join_url: "https://zoom.us/j/123" });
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
  it("puts the recording in the library with the class's title and access, and links it", async () => {
    const f = setup("teacher");
    expect(await addRecording(CLASS, "https://youtu.be/dQw4w9WgXcQ")).toEqual({ ok: true });
    const lib = f.calls.insert.find((c) => c.table === "library_classes")!;
    expect(lib.row).toMatchObject({ title: "Sunday flow", url: "https://youtu.be/dQw4w9WgXcQ", access: "free", created_by: "me" });
    expect(f.calls.update[0]).toMatchObject({ table: "live_classes", values: { recording_class_id: lib.row.id } });
  });

  it("only takes YouTube links", async () => {
    setup("teacher");
    expect(await addRecording(CLASS, "https://vimeo.com/1")).toEqual({ ok: false, error: "That doesn't look like a YouTube link." });
  });
});
