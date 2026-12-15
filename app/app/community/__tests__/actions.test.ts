vi.mock("@/lib/supabase/server", async () => (await import("@/test/mockServer")).serverMock());
vi.mock("next/cache", async () => (await import("@/test/mockServer")).cacheMock());
import { useFake } from "@/test/mockServer";
import { createPost, createReply, deletePost, setPinned } from "@/app/app/community/actions";

const POST = "66666666-6666-4666-8666-666666666666";

function setup(level: string, role = "student") {
  return useFake({
    user: { id: "me" },
    tables: { profiles: [{ id: "me", role, level }], forum_posts: [{ id: POST, author_id: "someone" }] },
  });
}

describe("createPost", () => {
  it("posts a question as yourself and returns its id", async () => {
    const f = setup("trainee");
    const r = await createPost({ title: "Sutra 1.2", body: "What does citta mean?", space: "school", private: "on" });
    expect(r.ok).toBe(true);
    const row = f.calls.insert[0];
    expect(row.table).toBe("forum_posts");
    expect(row.row).toMatchObject({ author_id: "me", space: "school", title: "Sutra 1.2", private: true });
    expect(r.ok && r.id).toBe(row.row.id);
  });

  it("keeps free accounts out of the school space", async () => {
    setup("free");
    expect(await createPost({ title: "x", body: "y", space: "school" })).toEqual({
      ok: false,
      error: "The School space is for students and alumni.",
    });
  });

  it('needs a question: "Write your question."', async () => {
    setup("member");
    expect(await createPost({ title: "Hi", body: "  ", space: "everyone" })).toEqual({ ok: false, error: "Write your question." });
  });
});

describe("createReply", () => {
  it("replies as yourself", async () => {
    const f = setup("free");
    expect(await createReply(POST, "Bolsters, always.")).toEqual({ ok: true });
    expect(f.calls.insert[0]).toMatchObject({ table: "forum_replies", row: { post_id: POST, author_id: "me", body: "Bolsters, always." } });
  });
});

describe("moderation", () => {
  it("teachers pin; students cannot", async () => {
    const f = setup("free", "teacher");
    expect(await setPinned(POST, true)).toEqual({ ok: true });
    expect(f.calls.update[0]).toMatchObject({ table: "forum_posts", values: { pinned: true } });
    setup("trainee");
    expect(await setPinned(POST, true)).toEqual({ ok: false, error: "Only teachers can do that." });
  });

  it("deletes a post (the database decides whose)", async () => {
    const f = setup("trainee");
    expect(await deletePost(POST)).toEqual({ ok: true });
    expect(f.calls.delete[0]).toMatchObject({ table: "forum_posts" });
  });
});
