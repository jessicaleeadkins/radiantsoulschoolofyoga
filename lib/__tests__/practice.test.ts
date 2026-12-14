import { describe, it, expect, vi } from "vitest";
import { parsePracticeLog, savePracticeLog, todayInSchoolTz } from "../practice";

const RID = "7f1c2a9e-1b2c-4d3e-8f90-123456789abc";
const now = new Date("2026-12-14T17:00:00Z");
const valid = { kind: "class", minutes: 60, loggedOn: "2026-12-14", note: "Vinyasa", requestId: RID };

describe("parsePracticeLog", () => {
  it('rejects 0 minutes and 601 minutes with "Minutes must be between 1 and 600."', () => {
    expect(parsePracticeLog({ ...valid, minutes: 0 }, now)).toEqual({ ok: false, error: "Minutes must be between 1 and 600." });
    expect(parsePracticeLog({ ...valid, minutes: 601 }, now)).toEqual({ ok: false, error: "Minutes must be between 1 and 600." });
    expect(parsePracticeLog({ ...valid, minutes: 1.5 }, now)).toEqual({ ok: false, error: "Minutes must be between 1 and 600." });
  });

  it("rejects a date after today with \"That date hasn't happened yet.\"", () => {
    expect(parsePracticeLog({ ...valid, loggedOn: "2026-12-15" }, now)).toEqual({ ok: false, error: "That date hasn't happened yet." });
  });

  it("accepts today in America/New_York at 11:30pm", () => {
    const lateEvening = new Date("2026-12-15T04:30:00Z"); // 11:30pm Dec 14 in New York, already Dec 15 in UTC
    const r = parsePracticeLog({ ...valid, loggedOn: "2026-12-14" }, lateEvening);
    expect(r.ok).toBe(true);
    expect(todayInSchoolTz(lateEvening)).toBe("2026-12-14");
  });

  it("accepts numeric strings from a form and trims the note", () => {
    const r = parsePracticeLog({ ...valid, minutes: "45", note: "  " }, now);
    expect(r).toEqual({ ok: true, value: { kind: "class", minutes: 45, loggedOn: "2026-12-14", note: undefined, requestId: RID } });
  });

  it("rejects an unknown kind, a bad date and a missing requestId", () => {
    expect(parsePracticeLog({ ...valid, kind: "nap" }, now).ok).toBe(false);
    expect(parsePracticeLog({ ...valid, loggedOn: "2026-02-30" }, now).ok).toBe(false);
    expect(parsePracticeLog({ ...valid, requestId: "x" }, now).ok).toBe(false);
  });
});

function mockClient() {
  const rows: Record<string, unknown>[] = [];
  const insert = vi.fn(async (row: Record<string, unknown>) => {
    if (rows.some((r) => r.request_id === row.request_id)) return { error: { code: "23505" } };
    rows.push(row);
    return { error: null };
  });
  const client = {
    from: () => ({
      select: () => ({
        eq: (_col: string, value: string) => ({
          maybeSingle: async () => ({ data: rows.find((r) => r.request_id === value) ?? null, error: null }),
        }),
      }),
      insert,
    }),
  };
  return { client, insert, rows };
}

describe("savePracticeLog", () => {
  it("ignores a duplicate submit with the same requestId", async () => {
    const { client, insert, rows } = mockClient();
    const profile = { id: "u1", program: "200HR" as const };
    const first = await savePracticeLog(client as never, profile, valid, now);
    const second = await savePracticeLog(client as never, profile, valid, now);
    expect(first).toEqual({ ok: true });
    expect(second).toEqual({ ok: true });
    expect(insert).toHaveBeenCalledTimes(1);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ user_id: "u1", program: "200HR", status: "pending", contact: false, minutes: 60 });
  });

  it("treats a unique-violation race on request_id as success", async () => {
    const insert = vi.fn(async () => ({ error: { code: "23505" } }));
    const client = { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }), insert }) };
    expect(await savePracticeLog(client as never, { id: "u1", program: "200HR" }, valid, now)).toEqual({ ok: true });
  });

  it("refuses when the student has no program", async () => {
    const { client, insert } = mockClient();
    const r = await savePracticeLog(client as never, { id: "u1", program: null }, valid, now);
    expect(r.ok).toBe(false);
    expect(insert).toHaveBeenCalledTimes(0);
  });
});
