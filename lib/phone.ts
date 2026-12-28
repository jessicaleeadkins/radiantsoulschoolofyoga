/** Phone numbers: US numbers as people type them, or any number written with its +country code. */

export const INVALID_PHONE = "Please enter a full phone number, like (502) 555-0123.";

/** A phone as typed, to "+15025550123". Blank is fine (the phone is optional). */
export function normalizePhone(raw: unknown): { ok: true; value: string | null } | { ok: false; error: string } {
  const typed = String(raw ?? "").trim();
  if (!typed) return { ok: true, value: null };
  if (!/^\+?[\d\s().\-]+$/.test(typed)) return { ok: false, error: INVALID_PHONE };
  const digits = typed.replace(/\D/g, "");
  if (typed.startsWith("+")) {
    return digits.length >= 8 && digits.length <= 15 ? { ok: true, value: `+${digits}` } : { ok: false, error: INVALID_PHONE };
  }
  if (digits.length === 10) return { ok: true, value: `+1${digits}` };
  if (digits.length === 11 && digits.startsWith("1")) return { ok: true, value: `+${digits}` };
  return { ok: false, error: INVALID_PHONE };
}

/** "+15025550123" to "(502) 555-0123"; other countries stay as saved. */
export function formatPhone(phone: string | null | undefined): string {
  if (!phone) return "";
  const us = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(phone);
  return us ? `(${us[1]}) ${us[2]}-${us[3]}` : phone;
}
