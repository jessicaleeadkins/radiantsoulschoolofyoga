import Link from "next/link";
import type { Metadata } from "next";
import { getProfile } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { COACH_TRIAL, STYLES } from "@/lib/coach";
import { COACH_DAILY, CUE_COACH_NAME, PUBLISHER, coachPriceLine } from "@/lib/cue-coach";
import { Icon, type IconName } from "@/components/Icon";
import { Wordmark } from "@/components/Wordmark";
import { card, eyebrow, mainButton, muted, secondaryButton } from "@/components/ui";

export const metadata: Metadata = {
  title: CUE_COACH_NAME,
  description: "Practice your yoga cues out loud and get a scorecard on clarity, breath, alignment and trauma-informed language, with a model cue to try.",
  manifest: "/cue-coach.webmanifest",
  appleWebApp: { title: "Cue Coach", capable: true },
};

const STEPS: { icon: IconName; title: string; text: string }[] = [
  { icon: "leaf", title: "Pick a pose and style", text: `Choose from ${STYLES.length} styles, from Hatha and Vinyasa to Yin, Chair and Yoga Nidra, and the class level.` },
  { icon: "mic", title: "Say your cue out loud", text: "Speak it the way you would in class. Your phone or computer writes it down as you go." },
  { icon: "check", title: "Get your scorecard", text: "A score out of 100, what worked, what to try next, and a model cue for the same pose." },
];

const PRACTICES: { icon: IconName; title: string; text: string }[] = [
  { icon: "mic", title: "Cue a pose", text: "Alignment, breath, body and sensation, clarity, and trauma-informed language." },
  { icon: "users", title: "Teach a class", text: "Teach a stretch of class; it times your pacing and the space you leave for breath." },
  { icon: "quote", title: "Dharma talk", text: "Practice the theme you open or close with: one clear message, inclusive and in your voice." },
  { icon: "flow", title: "Review a sequence", text: "Warm-up, peak and cool-down, counterposes, transitions and fit for the level." },
  { icon: "sparkle", title: "Creative transitions", text: "Fresh ways to move from one pose to the next." },
  { icon: "chat", title: "Ask a question", text: "Anything about cueing, with no score." },
];

/** The public page for Cue Coach by Radiant Soul: what it does, the price, and a free start. */
export default async function CueCoachPage() {
  const profile = await getProfile();
  const supabase = await createServerClient();
  const { data } = await supabase.rpc("cue_coach_prices");
  const prices = Array.isArray(data) ? data[0] : null;
  const price = coachPriceLine(prices?.monthly_cents ?? 1499, prices?.yearly_cents ?? 11900);
  const start = profile ? "/app/coach" : "/register?for=cue-coach";

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-12 px-5 py-10">
      <header className="flex items-center justify-between gap-3">
        <Wordmark />
        <Link href={profile ? "/app/coach" : "/login?for=cue-coach"} className="text-sm font-medium text-brand underline underline-offset-4">
          {profile ? "Open the Coach" : "Log in"}
        </Link>
      </header>

      <section className="flex flex-col gap-5" aria-labelledby="hero-title">
        <p className={eyebrow}>{CUE_COACH_NAME}</p>
        <h1 id="hero-title" className="text-3xl font-medium leading-tight text-brand sm:text-4xl">
          Practice your cues out loud. Get feedback before you teach.
        </h1>
        <p className="text-lg text-ink/80">
          For yoga teachers and teachers in training. Speak a cue, a class or a dharma talk, and Cue Coach scores it for clarity, breath, alignment and
          trauma-informed language, then gives you a model cue to try.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href={start} className={mainButton}>
            {profile ? "Open the Coach" : `Start free: ${COACH_TRIAL} practices`}
          </Link>
          <a href="#price" className={secondaryButton}>
            See the price
          </a>
        </div>
        <p className={muted}>No card needed to start. Works in Safari and Chrome on your phone or computer.</p>
      </section>

      <section className="flex flex-col gap-4" aria-labelledby="how-title">
        <h2 id="how-title" className="text-xl font-medium text-ink">
          How it works
        </h2>
        <ol className="grid gap-3 sm:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className={`${card} flex flex-col gap-2`}>
              <span className="flex items-center gap-2 text-brand">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand text-sm font-medium text-white">{i + 1}</span>
                <Icon name={s.icon} className="h-5 w-5" />
              </span>
              <span className="font-medium text-ink">{s.title}</span>
              <span className="text-sm text-ink/70">{s.text}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="flex flex-col gap-4" aria-labelledby="practice-title">
        <h2 id="practice-title" className="text-xl font-medium text-ink">
          What you can practice
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {PRACTICES.map((p) => (
            <li key={p.title} className={`${card} flex gap-3`}>
              <Icon name={p.icon} className="mt-0.5 h-6 w-6 shrink-0 text-brand" />
              <span>
                <span className="block font-medium text-ink">{p.title}</span>
                <span className="text-sm text-ink/70">{p.text}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className={muted}>Plus Sanskrit flashcards, free.</p>
      </section>

      <section id="price" className="flex scroll-mt-6 flex-col gap-4 rounded-2xl bg-brand p-6 text-white" aria-labelledby="price-title">
        <h2 id="price-title" className="text-xl font-medium">
          Price
        </h2>
        <p className="text-2xl font-medium">{price}</p>
        <ul className="flex flex-col gap-2">
          {[
            `${COACH_TRIAL} free practices to start, no card needed`,
            `Up to ${COACH_DAILY} practices a day`,
            "Every kind of practice, every style and level",
            "Cancel any time from Settings",
          ].map((t) => (
            <li key={t} className="flex items-start gap-2">
              <Icon name="check" className="mt-1 h-4 w-4 shrink-0" />
              <span>{t}</span>
            </li>
          ))}
        </ul>
        <Link href={start} className="inline-flex min-h-12 items-center justify-center self-start rounded-full bg-white px-6 font-medium text-brand">
          {profile ? "Open the Coach" : "Start free"}
        </Link>
        <p className="text-sm text-white/80">
          In Radiant Soul teacher training? The Coach is included, and your practices count toward your hours.
        </p>
      </section>

      <footer className="flex flex-col gap-2 border-t border-sand-light pt-6 text-sm text-ink/70">
        <p>
          {CUE_COACH_NAME} is published by {PUBLISHER}. Available in the United States.
        </p>
        <p className="flex flex-wrap gap-4">
          <Link href="/privacy" className="text-brand underline underline-offset-4">
            Privacy Policy
          </Link>
          <Link href="/terms" className="text-brand underline underline-offset-4">
            Terms
          </Link>
          <a href="mailto:radiantsoulschoolofyoga@gmail.com" className="text-brand underline underline-offset-4">
            Contact
          </a>
        </p>
      </footer>
    </main>
  );
}
