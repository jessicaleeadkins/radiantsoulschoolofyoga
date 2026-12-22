import Link from "next/link";
import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { RegisterForm } from "@/app/register/RegisterForm";
import { Wordmark } from "@/components/Wordmark";

export const metadata = { title: "Register" };

/** Anyone can make a free account here. */
export default async function RegisterPage() {
  if (await getProfile()) redirect("/app");
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-5">
      <div className="flex justify-center">
        <Wordmark size="lg" />
      </div>
      <h1 className="text-2xl font-medium text-brand">Register for a free account</h1>
      <p>See the class schedule, drop in to live classes, buy class videos and join Community. We&rsquo;ll email you a link to sign in. No password needed.</p>
      <RegisterForm />
      <p>
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-brand underline underline-offset-4">
          Log in
        </Link>
      </p>
    </main>
  );
}
