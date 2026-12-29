import { LegalPage } from "@/components/LegalPage";
import { CUE_COACH_NAME, PUBLISHER } from "@/lib/cue-coach";

export const metadata = { title: "Privacy Policy" };

const CONTACT = "radiantsoulschoolofyoga@gmail.com";

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="December 27, 2026">
      <p>
        This policy covers app.radiantsoulschoolofyoga.com, including Radiant Soul School of Yoga&rsquo;s training platform and {CUE_COACH_NAME}. They
        are run by {PUBLISHER} (&ldquo;we&rdquo;). We collect only what we need to run your account, your classes and your practice, and we never
        sell your information.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>Your account: your name, email address, and the plan, trainings and settings on your account.</li>
        <li>
          What you do here: classes you join or buy, practice hours, assignments and essays, posts and replies in Community, and private messages.
        </li>
        <li>
          Cue Coach practices: the text of what you said or typed, the pose, style and level you chose, and the scorecard you got back. We don&rsquo;t
          keep recordings of your voice.
        </li>
        <li>
          Payments: Stripe handles your card. We see that a payment happened, the amount and the plan, never your full card number.
        </li>
      </ul>

      <h2>How the Cue Coach uses AI</h2>
      <p>
        When you practice, your browser turns your speech into text. In Safari, Apple&rsquo;s speech service does this; in Chrome, Google&rsquo;s. We
        then send that text, with the pose, style and level, to an AI model made by Anthropic, through Vercel&rsquo;s AI Gateway, to write your
        scorecard. We don&rsquo;t send your name or email with it, only a random account number used to track usage. Please don&rsquo;t include
        personal details in a practice.
      </p>

      <h2>Who else helps us run the service</h2>
      <ul>
        <li>Supabase, which stores your account and data and sends sign-in emails.</li>
        <li>Vercel, which hosts the site and connects to the AI model.</li>
        <li>Anthropic, which provides the AI model for Cue Coach feedback.</li>
        <li>Stripe, which processes payments.</li>
        <li>YouTube, which plays class videos shown on the site.</li>
      </ul>
      <p>They use your information only to provide their part of the service to us.</p>

      <h2>Who can see your information</h2>
      <p>
        The school&rsquo;s teachers and admins can see your account. If you&rsquo;re in one of our trainings, or graduated from one, they can also see
        your Cue Coach practices, so they can support you and review hours. If you use Cue Coach without a training, only admins can see your practices,
        to help when something goes wrong. Admins can read private messages, for everyone&rsquo;s safety. Other students and members see only what you post in Community.
      </p>

      <h2>How long we keep it</h2>
      <p>
        We keep your information while your account is open. Students keep their accounts after training so they can look back on their work. Ask us
        to delete your account and we&rsquo;ll delete it, except records we must keep by law, such as payment records.
      </p>

      <h2>Your choices</h2>
      <ul>
        <li>Change your name, email, password and notifications in Settings.</li>
        <li>Cancel a paid plan any time from Settings.</li>
        <li>Ask us for a copy of your information, to correct it, or to delete your account.</li>
      </ul>

      <h2>Children</h2>
      <p>This service is for adults. Please don&rsquo;t make an account if you&rsquo;re under 18.</p>

      <h2>Changes and contact</h2>
      <p>
        If we change this policy, we&rsquo;ll update the date above and tell you here when it matters. Questions or requests: email{" "}
        <a href={`mailto:${CONTACT}`} className="text-brand underline underline-offset-4">
          {CONTACT}
        </a>
        .
      </p>
    </LegalPage>
  );
}
