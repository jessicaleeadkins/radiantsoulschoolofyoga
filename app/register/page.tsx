import Link from "next/link";
import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { RegisterForm } from "@/app/register/RegisterForm";
import { Wordmark } from "@/components/Wordmark";
import { CUE_COACH_NAME } from "@/lib/cue-coach";
import { COACH_TRIAL } from "@/lib/coach";

export const metadata = { title: "Register" };

/** Anyone can make a free account here. From the Cue Coach page, it's made for the Coach. */
export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ for?: string }> }) {
  const coach = (await searchParams).for === "cue-coach";
  if (await getProfile()) redirect(coach ? "/app/coach" : "/app");
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-5 py-10">
      <div className="flex justify-center">
        <Wordmark size="lg" />
      </div>
      {coach ? (
        <>
          <h1 className="text-2xl font-medium text-brand">Start {CUE_COACH_NAME}</h1>
          <p>
            Make your free account and get {COACH_TRIAL} free practices. You&rsquo;re in the Coach as soon as you press Create account.
          </p>
        </>
      ) : (
        <>
          <h1 className="text-2xl font-medium text-brand">Register for a free account</h1>
          <p>
            See the class schedule, drop in to live classes, buy class videos and join Community. You&rsquo;re signed in as soon as you
            press Create account.
          </p>
        </>
      )}
      <RegisterForm next={coach ? "/app/coach" : undefined} />
      <p className="text-sm text-ink/70">
        By registering you agree to the{" "}
        <Link href="/terms" className="text-brand underline underline-offset-4">
          Terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="text-brand underline underline-offset-4">
          Privacy Policy
        </Link>
        .
      </p>
      <p>
        Already have an account?{" "}
        <Link href={coach ? "/login?for=cue-coach" : "/login"} className="font-medium text-brand underline underline-offset-4">
          Log in
        </Link>
      </p>
    </main>
  );
}
