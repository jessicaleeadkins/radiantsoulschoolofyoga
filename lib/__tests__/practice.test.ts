import { vi } from "vitest";
import { parsePracticeLog, todayInSchoolTz } from "@/lib/practice";
import { fakeSupabase } from "@/test/fakeSupabase";

const fake = vi.hoisted(() => ({ current: null as null | { client: unknown } }));
vi.mock("@/lib/supabase/server", () => ({ createServerClient: async () => fake.current!.client }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { logPractice } from "@/app/app/log/actions";

const now = new Date("2026-12-14T17:00:00Z");
const valid = () => ({ kind: "self_practice", minutes: 45, loggedOn: "2026-12-14", requestId: crypto.randomUUID() });

describe("parsePracticeLog", () => {
  it('rejects 0 minutes and 601 minutes with "Minutes must be between 1 and 600."', () => {
    for (const minutes of [0, 601]) {
      expect(parsePracticeLog({ ...valid(), minutes }, now)).toEqual({
        ok: false,
        error: "Minutes must be between 1 and 600.",
      });
    }
  });

  it("accepts minutes typed into a form as text", () => {
    const r = parsePracticeLog({ ...valid(), minutes: "30" }, now);
    expect(r.ok && r.value.minutes).toBe(30);
  });

  it("rejects a date after today with \"That date hasn't happened yet.\"", () => {
    expect(parsePracticeLog({ ...valid(), loggedOn: "2026-12-15" }, now)).toEqual({
      ok: false,
      error: "That date hasn't happened yet.",
    });
  });

  it("accepts today in America/New_York at 11:30pm", () => {
    const lateEvening = new Date("2026-12-15T04:30:00Z"); // Dec 14, 11:30pm Eastern
    expect(todayInSchoolTz(lateEvening)).toBe("2026-12-14");
    const r = parsePracticeLog({ ...valid(), loggedOn: "2026-12-14" }, lateEvening);
    expect(r.ok).toBe(true);
    expect(parsePracticeLog({ ...valid(), loggedOn: "2026-12-15" }, lateEvening).ok).toBe(false);
  });

  it("rejects an unknown kind and a missing requestId", () => {
    expect(parsePracticeLog({ ...valid(), kind: "nap" }, now).ok).toBe(false);
    expect(parsePracticeLog({ ...valid(), requestId: "" }, now).ok).toBe(false);
  });

  it("drops an empty note", () => {
    const r = parsePracticeLog({ ...valid(), note: "   " }, now);
    expect(r.ok && r.value.note).toBe(undefined);
  });
});

describe("logPractice", () => {
  const student = { id: "u1" };
  beforeEach(() => {
    fake.current = fakeSupabase({
      user: student,
      tables: { profiles: [{ id: "u1", program: "200HR", role: "student" }] },
    });
  });

  it("saves a pending log in the student's program", async () => {
    const input = valid();
    expect(await logPractice(input)).toEqual({ ok: true });
    const { calls } = fake.current as ReturnType<typeof fakeSupabase>;
    expect(calls.insert).toHaveLength(1);
    expect(calls.insert[0].row).toMatchObject({
      user_id: "u1",
      program: "200HR",
      status: "pending",
      contact: false,
      minutes: 45,
      logged_on: "2026-12-14",
      request_id: input.requestId,
    });
  });

  it("ignores a duplicate submit with the same requestId", async () => {
    const input = valid();
    expect(await logPractice(input)).toEqual({ ok: true });
    expect(await logPractice(input)).toEqual({ ok: true });
    const { calls, tables } = fake.current as ReturnType<typeof fakeSupabase>;
    expect(calls.insert).toHaveLength(1);
    expect(tables.practice_logs).toHaveLength(1);
  });

  it("tells a student with no program to ask a teacher", async () => {
    fake.current = fakeSupabase({ user: student, tables: { profiles: [{ id: "u1", program: null }] } });
    const r = await logPractice(valid());
    expect(r).toEqual({ ok: false, error: "You're not in a training program yet. Ask a teacher to add you." });
  });
});
