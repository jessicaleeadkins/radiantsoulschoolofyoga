// Shared class names so every screen looks the same. Flat and light: soft borders, no shadows.
export const mainButton =
  "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-brand px-7 py-3 text-base font-medium text-white hover:bg-brand-dark disabled:opacity-50 sm:w-auto";
export const secondaryButton =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-sand bg-white px-5 py-2 text-base font-medium text-brand hover:border-brand disabled:opacity-50";
// Bottom padding clears the phone tab bar (and the iPhone home indicator) so nothing hides behind it.
export const page = "mx-auto w-full max-w-3xl px-5 pt-6 pb-[calc(9rem+env(safe-area-inset-bottom))] sm:pb-12";
export const card = "rounded-2xl bg-white p-5 ring-1 ring-sand-light";
export const field = "min-h-12 rounded-xl border border-sand bg-white px-4 text-base focus:border-brand";
export const pageTitle = "text-2xl font-medium text-brand";
export const sectionTitle = "text-lg font-medium text-ink";
export const eyebrow = "text-xs font-medium uppercase tracking-wider text-accent";
export const muted = "text-sm text-ink/60";
export const cardFlush = "rounded-2xl bg-white ring-1 ring-sand-light";
