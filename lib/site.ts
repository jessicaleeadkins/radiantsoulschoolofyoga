// The address email sign-in links send people back to.
export function siteUrl(): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return "http://localhost:3000";
}

// Public pages on the school's website that the app points people to.
export const RADIANCE_URL = "https://radiantsoulschoolofyoga.com/1230-2/";
export const INFO_FORM_URL = "https://forms.gle/4n37EeNhHa5b3Tiu7";

// The live app. Stripe's updates always go here, even when setup is run from a preview.
export const PRODUCTION_URL = "https://app.radiantsoulschoolofyoga.com";
