vi.mock("@/lib/supabase/server", async () => (await import("@/test/mockServer")).serverMock());
vi.mock("next/cache", async () => (await import("@/test/mockServer")).cacheMock());
import { useFake } from "@/test/mockServer";
import { replyMessage, startMessage } from "@/app/app/messages/actions";

const SAM = "11111111-1111-4111-8111-111111111111";
const MO = "22222222-2222-4222-8222-222222222222";
const TIA = "33333333-3333-4333-8333-333333333333";
const GROUP = "44444444-4444-4444-8444-444444444444";
const RAE = "55555555-5555-4555-8555-555555555555";

function setup(role: string) {
  return useFake({
    user: { id: "me", email: "me@example.com" },
    tables: {
      profiles: [
        { id: "me", role, level: "free", disabled_at: null },
        { id: SAM, role: "student", level: "trainee", disabled_at: null },
        { id: RAE, role: "student", level: "trainee", disabled_at: null },
        { id: MO, role: "member", level: "member", disabled_at: null },
        // A teacher who is also in the training doesn't get group messages.
        { id: TIA, role: "teacher", level: "trainee", disabled_at: null },
      ],
      training_enrolments: [
        { user_id: SAM, training_code: "200HR", status: "active", cohort_id: GROUP },
        { user_id: RAE, training_code: "200HR", status: "active", cohort_id: GROUP },
        { user_id: TIA, training_code: "200HR", status: "active", cohort_id: GROUP },
        { user_id: MO, training_code: "200HR", status: "graduated", cohort_id: null },
      ],
    },
    rpc: { start_message: (args) => (args.p_to as string[]).map((_, i) => `t${i}`) },
  });
}

describe("private messages", () => {
  it("staff send to a whole group, each in their own conversation", async () => {
    const f = setup("teacher");
    expect(await startMessage({ to: `cohort:${GROUP}`, subject: "Module 3", body: "Readings are up." })).toEqual({ ok: true, id: null, count: 2 });
    expect(f.calls.rpc[0]).toEqual({ fn: "start_message", args: { p_to: [SAM, RAE], p_subject: "Module 3", p_body: "Readings are up." } });
  });

  it("staff send to graduates, members, or one person", async () => {
    const f = setup("admin");
    await startMessage({ to: "graduates:200HR", subject: "Hi", body: "Hello" });
    expect(f.calls.rpc[0].args.p_to).toEqual([MO]);
    await startMessage({ to: "members", subject: "Hi", body: "Hello" });
    expect(f.calls.rpc[1].args.p_to).toEqual([MO]);
    expect(await startMessage({ to: `person:${SAM}`, subject: "Hi", body: "Hello" })).toEqual({ ok: true, id: "t0", count: 1 });
  });

  it("students write to one person only", async () => {
    setup("student");
    expect(await startMessage({ to: "members", subject: "Hi", body: "Hello" })).toEqual({ ok: false, error: "Please choose who the message is for." });
  });

  it("checks what was written", async () => {
    setup("teacher");
    expect(await startMessage({ to: `person:${SAM}`, subject: " ", body: "Hello" })).toEqual({ ok: false, error: "Please add a subject." });
    expect(await replyMessage("t0", "  ")).toEqual({ ok: false, error: "Please write a message." });
  });

  it("replies", async () => {
    const f = setup("member");
    expect(await replyMessage("t0", "Thank you")).toEqual({ ok: true });
    expect(f.calls.rpc[0]).toEqual({ fn: "reply_message", args: { p_thread: "t0", p_body: "Thank you" } });
  });
});
