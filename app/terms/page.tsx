import { LegalPage } from "@/components/LegalPage";
import { COACH_DAILY, CUE_COACH_NAME, PUBLISHER } from "@/lib/cue-coach";
import { COACH_TRIAL } from "@/lib/coach";

export const metadata = { title: "Terms" };

const CONTACT = "radiantsoulschoolofyoga@gmail.com";

export default function TermsPage() {
  return (
    <LegalPage title="Terms" updated="December 27, 2026">
      <p>
        These terms cover app.radiantsoulschoolofyoga.com, including Radiant Soul School of Yoga&rsquo;s training platform and {CUE_COACH_NAME},
        provided by {PUBLISHER} (&ldquo;we&rdquo;). By making an account, you agree to them.
      </p>

      <h2>Your account</h2>
      <ul>
        <li>You must be 18 or older and live in the United States.</li>
        <li>Keep your sign-in private; you&rsquo;re responsible for what happens on your account.</li>
        <li>Be kind in Community and messages. We may remove content or turn off an account that harms others or misuses the service.</li>
      </ul>

      <h2>{CUE_COACH_NAME}</h2>
      <ul>
        <li>
          Every account starts with {COACH_TRIAL} free practices. A Cue Coach plan gives up to {COACH_DAILY} practices a day, at the price shown when
          you join, billed monthly or yearly.
        </li>
        <li>Your plan renews automatically until you cancel. Cancel any time in Settings; it stays active until the end of the time you paid for.</li>
        <li>We don&rsquo;t refund partial months or years, except where the law requires it.</li>
        <li>If we change the price, we&rsquo;ll tell you before your next renewal.</li>
      </ul>

      <h2>About the feedback</h2>
      <p>
        Cue Coach feedback is written by AI. It&rsquo;s a practice tool for teaching skills, and it can be wrong. It isn&rsquo;t medical advice and
        doesn&rsquo;t replace a qualified teacher, your training, or your own judgment about your students&rsquo; safety. A Cue Coach plan isn&rsquo;t
        a yoga teacher certification.
      </p>

      <h2>Memberships, classes and training</h2>
      <p>
        Memberships, class purchases and tuition follow the prices and policies shown when you buy. Teacher training enrollment is confirmed by the
        school.
      </p>

      <h2>Our content</h2>
      <p>
        Classes, videos, lectures, readings and Coach materials belong to us or the people who made them. You may use them for your own learning and
        teaching, but not copy, resell or share your access.
      </p>

      <h2>The service</h2>
      <p>
        We work to keep the service running well, but we provide it as is and can&rsquo;t promise it will always be available or error-free. To the
        extent the law allows, our responsibility for any claim is limited to what you paid us in the 12 months before it.
      </p>

      <h2>Changes and contact</h2>
      <p>
        If we change these terms, we&rsquo;ll update the date above and tell you when it matters. Questions: email{" "}
        <a href={`mailto:${CONTACT}`} className="text-brand underline underline-offset-4">
          {CONTACT}
        </a>
        .
      </p>
    </LegalPage>
  );
}
