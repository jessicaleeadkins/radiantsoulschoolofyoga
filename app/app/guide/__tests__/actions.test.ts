import { vi } from "vitest";
vi.mock("@/lib/supabase/server", async () => (await import("@/test/mockServer")).serverMock());
vi.mock("next/cache", async () => (await import("@/test/mockServer")).cacheMock());
import { useFake } from "@/test/mockServer";
import { finishTour, markGuideItem, replayTour, setGuideHidden } from "@/app/app/guide/actions";
import { WHATS_NEW } from "@/lib/guide";

const ME = { id: "me", email: "ana@example.com" };

describe("markGuideItem", () => {
  it("ticks an item by hand, and unticks it", async () => {
    const f = useFake({ user: ME, tables: { profiles: [{ id: "me", guide_done: ["menu"] }] } });
    expect(await markGuideItem("library", true)).toEqual({ ok: true });
    expect(f.calls.update[0]).toMatchObject({ table: "profiles", values: { guide_done: ["menu", "library"] }, filters: [["id", "me"]] });
    expect(await markGuideItem("menu", false)).toEqual({ ok: true });
    expect(f.calls.update[1].values).toEqual({ guide_done: ["library"] });
  });
  it("refuses anything that isn't an item name", async () => {
    useFake({ user: ME, tables: { profiles: [{ id: "me", guide_done: [] }] } });
    expect(await markGuideItem("<script>", true)).toEqual({ ok: false, error: "That item isn't in your guide." });
  });
  it("asks you to sign in first", async () => {
    useFake({ user: null });
    expect(await markGuideItem("menu", true)).toEqual({ ok: false, error: "Please sign in again." });
  });
});

describe("tour and card", () => {
  it("records the welcome tour, and skips What's new for someone just welcomed", async () => {
    const f = useFake({ user: ME });
    expect(await finishTour("welcome")).toEqual({ ok: true });
    expect(f.calls.update[0].values).toMatchObject({ whats_new_seen: WHATS_NEW });
    expect(typeof f.calls.update[0].values.welcome_seen_at).toBe("string");
  });
  it("records What's new on its own", async () => {
    const f = useFake({ user: ME });
    expect(await finishTour("whats_new")).toEqual({ ok: true });
    expect(f.calls.update[0].values).toEqual({ whats_new_seen: WHATS_NEW });
  });
  it("replays the tour, and hides or shows the Home card", async () => {
    const f = useFake({ user: ME });
    expect(await replayTour()).toEqual({ ok: true });
    expect(await setGuideHidden(true)).toEqual({ ok: true });
    expect(f.calls.update[0].values).toEqual({ welcome_seen_at: null });
    expect(f.calls.update[1].values).toEqual({ guide_hidden: true });
  });
});
