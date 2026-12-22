import Link from "next/link";
import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { LoginForm } from "@/app/login/LoginForm";
import { Wordmark } from "@/components/Wordmark";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (await getProfile()) redirect("/app");
  const { error } = await searchParams;
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-5">
      <div className="flex justify-center">
        <Wordmark size="lg" />
      </div>
      <h1 className="text-2xl font-medium text-brand">Log in</h1>
      <p>We&rsquo;ll email you a link. No password needed.</p>
      <LoginForm linkError={error === "link"} />
      <p className="rounded-xl bg-sand-light p-4 text-lg">
        New here?{" "}
        <Link href="/register" className="font-medium text-brand underline underline-offset-4">
          Register for a free account
        </Link>
      </p>
    </main>
  );
}
