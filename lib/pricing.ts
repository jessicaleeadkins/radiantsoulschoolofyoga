// Prices with today's offers: the early bird, a special and the pay-in-full discount.
// The database works out a student's tuition the same way when they ask to join (price_enrolment).

export type PricingSettings = {
  ytt200_full_cents: number | null;
  ytt200_deposit_cents: number | null;
  ytt200_plan_months: number | null;
  ytt300_full_cents: number | null;
  ytt300_deposit_cents: number | null;
  ytt300_plan_months: number | null;
  ytt200_pif_off_cents: number | null;
  ytt300_pif_off_cents: number | null;
  ytt200_early_on: boolean;
  ytt200_early_off_cents: number | null;
  ytt200_early_until: string | null;
  ytt300_early_on: boolean;
  ytt300_early_off_cents: number | null;
  ytt300_early_until: string | null;
  special_on: boolean;
  special_name: string | null;
  special_percent: number | null;
  special_until: string | null;
  special_tuition: boolean;
  special_classes: boolean;
  /** Members' tuition discount, in percent, or null when off. */
  member_ytt_percent?: number | null;
};

export type Discount = { label: string; cents: number; until: string | null };

/** Today in the studio's time zone, as YYYY-MM-DD. */
export function easternToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** The special running today, if any. */
export function activeSpecial(s: PricingSettings, today: string): { name: string; percent: number; until: string | null } | null {
  if (!s.special_on || !s.special_percent) return null;
  if (s.special_until && today > s.special_until) return null;
  return { name: s.special_name?.trim() || "Special", percent: s.special_percent, until: s.special_until };
}

/** A class or library video's price today: the special's percent off when it covers classes. */
export function classSale(list: number, s: PricingSettings | null, today: string): { price: number; was: number | null; name: string | null } {
  const sp = s && s.special_classes ? activeSpecial(s, today) : null;
  if (!sp || list <= 0) return { price: list, was: null, name: null };
  return { price: Math.round((list * (100 - sp.percent)) / 100), was: list, name: sp.name };
}

/** What a training costs for one way of paying, with today's discounts. Null while enrolment is closed. */
export function tuitionQuote(s: PricingSettings, program: string, plan: string, today: string, member = false) {
  const p = program === "300HR" ? "300" : "200";
  const full = s[`ytt${p}_full_cents`];
  if (!full) return null;
  const earlyOn = s[`ytt${p}_early_on`] && (!s[`ytt${p}_early_until`] || today <= (s[`ytt${p}_early_until`] as string));
  const early = earlyOn ? (s[`ytt${p}_early_off_cents`] ?? 0) : 0;
  const sp = s.special_tuition ? activeSpecial(s, today) : null;
  const special = sp ? Math.round((full * sp.percent) / 100) : 0;
  const pif = plan === "full" ? (s[`ytt${p}_pif_off_cents`] ?? 0) : 0;
  const forMembers = member && s.member_ytt_percent ? Math.round((full * s.member_ytt_percent) / 100) : 0;

  // Early bird, a special and the members' discount don't add up: the biggest applies.
  const discounts: Discount[] = [];
  if (early > 0 && early >= special && early >= forMembers) discounts.push({ label: "Early bird", cents: early, until: s[`ytt${p}_early_until`] });
  else if (special > 0 && sp && special >= forMembers) discounts.push({ label: sp.name, cents: special, until: sp.until });
  else if (forMembers > 0) discounts.push({ label: "Members' discount", cents: forMembers, until: null });
  if (pif > 0) discounts.push({ label: "Paying in full", cents: pif, until: null });

  const total = Math.max(full - discounts.reduce((sum, d) => sum + d.cents, 0), 0);
  const depositSet = s[`ytt${p}_deposit_cents`];
  const deposit = depositSet && depositSet < total ? depositSet : null;
  const months = s[`ytt${p}_plan_months`] ?? null;
  return {
    full,
    total,
    discounts,
    deposit,
    balance: deposit ? total - deposit : null,
    months,
    monthly: months ? Math.ceil(total / months) : null,
  };
}

/** Scholarship gifts offered on top of a one-time tuition payment, in cents. */
export const TUITION_GIFTS = [0, 2500, 5000, 10000];
