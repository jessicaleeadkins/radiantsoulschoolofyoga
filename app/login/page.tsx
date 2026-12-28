import Link from "next/link";
import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { LoginForm } from "@/app/login/LoginForm";
import { Wordmark } from "@/components/Wordmark";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; for?: string }>;
}) {
  const { error, for: wantsCoach } = await searchParams;
  // From the Cue Coach page: sign in straight to the Coach.
  const next = wantsCoach === "cue-coach" ? "/app/coach" : undefined;
  if (await getProfile()) redirect(next ?? "/app");
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-5">
      <div className="flex justify-center">
        <Wordmark size="lg" />
      </div>
      <h1 className="text-2xl font-medium text-brand">Log in</h1>
      <p>Sign in with your email and password, or get a sign-in link by email.</p>
      <LoginForm linkError={error === "link"} next={next} />
      <p className="rounded-xl bg-sand-light p-4 text-lg">
        New here?{" "}
        <Link href={next ? "/register?for=cue-coach" : "/register"} className="font-medium text-brand underline underline-offset-4">
          Register for a free account
        </Link>
      </p>
    </main>
  );
}
