import { vi } from "vitest";
vi.mock("@/lib/supabase/server", async () => (await import("@/test/mockServer")).serverMock());
import { useFake } from "@/test/mockServer";
import { bellCount, clearAll, dismiss, loadNotifications, markAllRead, markRead } from "@/app/app/_actions/notifications";

function setup() {
  return useFake({
    user: { id: "me" },
    tables: {
      notifications: [
        { id: "n1", user_id: "me", kind: "announcement", title: "New announcement", body: "Graduation", href: "/app", read_at: null, dismissed_at: null, created_at: "2027-01-02T00:00:00Z" },
        { id: "n2", user_id: "me", kind: "forum_reply", title: "Ana replied", body: null, href: "/app/community/p", read_at: "2027-01-01T00:00:00Z", dismissed_at: null, created_at: "2027-01-01T00:00:00Z" },
      ],
    },
    rpc: { sync_my_notifications: () => 1 },
  });
}

describe("the bell", () => {
  it("counts unread after catching up on opened modules and classes", async () => {
    const f = setup();
    expect(await bellCount()).toBe(1);
    expect(f.calls.rpc[0]).toMatchObject({ fn: "sync_my_notifications" });
  });
  it("lists notifications that haven't been removed, newest first", async () => {
    setup();
    expect((await loadNotifications()).map((n) => n.id)).toEqual(["n1", "n2"]);
  });
  it("marks one or all read", async () => {
    const f = setup();
    expect(await markRead("n1")).toEqual({ ok: true });
    expect(f.calls.update[0]).toMatchObject({ table: "notifications", filters: expect.arrayContaining([["id", "n1"]]) });
    expect(f.calls.update[0].values.read_at).toEqual(expect.any(String));
    expect(await markAllRead()).toEqual({ ok: true });
  });
  it("removes one, or clears the list", async () => {
    const f = setup();
    expect(await dismiss("n2")).toEqual({ ok: true });
    expect(f.calls.update[0].values.dismissed_at).toEqual(expect.any(String));
    expect(await clearAll()).toEqual({ ok: true });
    expect(f.calls.update).toHaveLength(2);
  });
});
