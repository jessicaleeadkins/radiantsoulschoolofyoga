import { vi } from "vitest";
vi.mock("@/lib/supabase/server", async () => (await import("@/test/mockServer")).serverMock());
import { useFake } from "@/test/mockServer";
import { answerCard } from "@/app/app/coach/sanskrit/actions";

describe("answerCard", () => {
  it("moves a card up a box when they know it", async () => {
    const f = useFake({ user: { id: "me" }, tables: { sanskrit_progress: [{ user_id: "me", term: "Prana", box: 2, due_on: "2027-01-01", reviews: 3 }] } });
    expect(await answerCard("Prana", true)).toEqual({ ok: true });
    expect(f.calls.upsert[0].row).toMatchObject({ user_id: "me", term: "Prana", box: 3, reviews: 4 });
  });
  it("starts a new card in the first box", async () => {
    const f = useFake({ user: { id: "me" }, tables: { sanskrit_progress: [] } });
    await answerCard("Ahimsa", false);
    expect(f.calls.upsert[0].row).toMatchObject({ term: "Ahimsa", box: 1, reviews: 1 });
  });
  it("only knows the deck's cards", async () => {
    useFake({ user: { id: "me" }, tables: {} });
    expect(await answerCard("Made up", true)).toEqual({ ok: false, error: "We don't know that card." });
  });
});
