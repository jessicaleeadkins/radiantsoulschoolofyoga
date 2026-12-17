import { mainButton } from "@/components/ui";

const PROBLEM: Record<string, string> = {
  setup: "View as needs one setting first: add your Supabase secret key in Vercel as SUPABASE_SECRET_KEY (Settings → Environment Variables), then redeploy.",
  "not-allowed": "You can't view as this person.",
  failed: "We couldn't open their view. Please try again.",
};

/** Step into this person's account to see and demo exactly what they see. */
export function ViewAsButton({
  targetId,
  name,
  returnTo,
  isDemo = false,
  problem,
}: {
  targetId: string;
  name: string;
  returnTo: string;
  isDemo?: boolean;
  /** From ?viewas= after a try that didn't work. */
  problem?: string;
}) {
  const first = name.split(" ")[0];
  return (
    <div className="flex flex-col gap-2">
      <form action="/view-as/start" method="post">
        <input type="hidden" name="targetId" value={targetId} />
        <input type="hidden" name="returnTo" value={returnTo} />
        <button type="submit" className={mainButton}>
          View as {first}
        </button>
      </form>
      <p className="text-sm text-ink/70">
        {isDemo
          ? "A demo account: everything works and saves, so you can show a whole flow."
          : `See the app exactly as ${first} does. Nothing you do is saved to their account. Tap ✕ at the top to come back.`}
      </p>
      {problem && PROBLEM[problem] && (
        <p role="alert" className="text-sm text-red-800">
          {PROBLEM[problem]}
        </p>
      )}
    </div>
  );
}
