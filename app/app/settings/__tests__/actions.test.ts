import { vi } from "vitest";
vi.mock("@/lib/supabase/server", async () => (await import("@/test/mockServer")).serverMock());
vi.mock("next/cache", async () => (await import("@/test/mockServer")).cacheMock());
import { useFake } from "@/test/mockServer";
import { changeEmail, saveMenu, saveName, saveNotificationSettings, setPassword } from "@/app/app/settings/actions";

const ME = { id: "me", email: "ana@example.com" };

describe("saveNotificationSettings", () => {
  it("saves which tabs show numbers and how email arrives", async () => {
    const f = useFake({ user: ME });
    expect(await saveNotificationSettings({ training: true, library: false, community: true, emailMode: "instant" })).toEqual({ ok: true });
    expect(f.calls.upsert[0]).toMatchObject({
      table: "notification_settings",
      row: { user_id: "me", training: true, library: false, community: true, email_mode: "instant" },
    });
  });

  it("rejects an unknown email choice", async () => {
    useFake({ user: ME });
    expect(await saveNotificationSettings({ training: true, library: true, community: true, emailMode: "hourly" })).toEqual({
      ok: false,
      error: "Please choose how you'd like emails.",
    });
  });

  it("asks you to sign in first", async () => {
    useFake({ user: null });
    expect(await saveNotificationSettings({ training: true, library: true, community: true, emailMode: "off" })).toEqual({
      ok: false,
      error: "Please sign in again.",
    });
  });
});

describe("changeEmail", () => {
  it("sends a confirmation to the new address", async () => {
    const f = useFake({ user: ME });
    expect(await changeEmail(" New@Example.com ")).toEqual({ ok: true });
    expect(f.calls.auth[0]).toEqual({ fn: "updateUser", args: { email: "new@example.com" } });
  });

  it('says "That\'s already your email." for the same address', async () => {
    useFake({ user: ME });
    expect(await changeEmail("ana@example.com")).toEqual({ ok: false, error: "That's already your email." });
  });

  it("explains when another account already uses the address", async () => {
    useFake({ user: ME, auth: { updateUser: () => ({ message: "A user with this email address has already been registered", code: "email_exists" }) } });
    expect(await changeEmail("ben@example.com")).toEqual({ ok: false, error: "Another account already uses that email." });
  });
});

describe("setPassword", () => {
  it("sets a password of 8 or more characters", async () => {
    const f = useFake({ user: ME });
    expect(await setPassword("lotus-pose-9", "lotus-pose-9")).toEqual({ ok: true });
    expect(f.calls.auth[0]).toEqual({ fn: "updateUser", args: { password: "lotus-pose-9" } });
  });

  it("asks for at least 8 characters", async () => {
    useFake({ user: ME });
    expect(await setPassword("short", "short")).toEqual({ ok: false, error: "Please use at least 8 characters." });
  });

  it("checks the two entries match", async () => {
    useFake({ user: ME });
    expect(await setPassword("lotus-pose-9", "lotus-pose-8")).toEqual({ ok: false, error: "The two passwords don't match." });
  });

  it("passes on Supabase's reason when the password is refused", async () => {
    useFake({ user: ME, auth: { updateUser: () => ({ message: "New password should be different from the old password.", code: "same_password" }) } });
    expect(await setPassword("lotus-pose-9", "lotus-pose-9")).toEqual({ ok: false, error: "That's your current password. Please choose a new one." });
  });
});

describe("saveName", () => {
  it("saves your name", async () => {
    const f = useFake({ user: ME, tables: { profiles: [{ id: "me", full_name: "A" }] } });
    expect(await saveName(" Ana Ray ")).toEqual({ ok: true });
    expect(f.calls.update[0]).toMatchObject({ table: "profiles", values: { full_name: "Ana Ray" } });
  });
  it("asks for a name", async () => {
    useFake({ user: ME });
    expect(await saveName("  ")).toEqual({ ok: false, error: "Please add your name." });
  });
});

describe("saveMenu", () => {
  it("saves the places in order, without repeats or unknown places", async () => {
    const f = useFake({ user: ME });
    expect(await saveMenu("app", ["coach", "hours", "coach", "nope"])).toEqual({ ok: true });
    expect(f.calls.update[0]).toMatchObject({ table: "profiles", values: { menu_tabs: ["coach", "hours"] }, filters: [["id", "me"]] });
  });
  it("saves the teaching menu separately, and null brings back the usual menu", async () => {
    const f = useFake({ user: ME });
    expect(await saveMenu("teach", ["people", "review"])).toEqual({ ok: true });
    expect(await saveMenu("app", null)).toEqual({ ok: true });
    expect(f.calls.update[0].values).toEqual({ teach_menu_tabs: ["people", "review"] });
    expect(f.calls.update[1].values).toEqual({ menu_tabs: null });
  });
  it("keeps the menu to four places after Home", async () => {
    useFake({ user: ME });
    expect(await saveMenu("app", ["training", "hours", "coach", "classes", "library"])).toEqual({
      ok: false,
      error: "Your menu holds up to four places after Home.",
    });
  });
  it("asks you to sign in first", async () => {
    useFake({ user: null });
    expect(await saveMenu("app", ["coach"])).toEqual({ ok: false, error: "Please sign in again." });
  });
});
